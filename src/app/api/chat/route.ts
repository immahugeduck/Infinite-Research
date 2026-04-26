import { NextRequest } from 'next/server';
import Anthropic from '@anthropic-ai/sdk';
import { v4 as uuid } from 'uuid';
import { getDb, ensureSchema } from '@/lib/db';

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

export async function POST(request: NextRequest) {
  try {
    await ensureSchema();
    const { message, sessionId, fileIds = [] } = await request.json();

    if (!message?.trim()) {
      return new Response(JSON.stringify({ error: 'Message is required' }), { status: 400 });
    }

    const sql = getDb();

    // Resolve or create session
    let currentSessionId: string = sessionId ?? '';
    if (!currentSessionId) {
      currentSessionId = uuid();
      await sql`
        INSERT INTO chat_sessions (id, name, file_ids, created_at)
        VALUES (${currentSessionId}, 'Research Chat', ${JSON.stringify(fileIds)}, ${new Date().toISOString()})
      `;
    }

    // Save user message
    await sql`
      INSERT INTO chat_messages (id, session_id, role, content, created_at)
      VALUES (${uuid()}, ${currentSessionId}, 'user', ${message}, ${new Date().toISOString()})
    `;

    // Load selected file content
    const files =
      fileIds.length > 0
        ? await sql`SELECT name, content FROM files WHERE id = ANY(${fileIds})`
        : [];

    // Full conversation history (includes the user message we just saved)
    const history = await sql`
      SELECT role, content FROM chat_messages
      WHERE session_id = ${currentSessionId}
      ORDER BY created_at ASC
    `;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const anthropicMessages = history.map((m: any) => ({
      role: m.role as 'user' | 'assistant',
      content: m.content as string,
    }));

    // System prompt with prompt caching for documents
    const systemBlocks: Anthropic.Messages.TextBlockParam[] = [
      {
        type: 'text',
        text: `You are Infinite Research, an expert AI research assistant. Your job is to help users deeply understand their research documents.

Guidelines:
- Cite specific sections or quotes from the provided documents when answering
- When referencing a document, mention its name
- Be analytical and insightful, not just descriptive
- If a question can't be answered from the documents, say so clearly and offer general knowledge
- Format responses with markdown for readability`,
      },
    ];

    if (files.length > 0) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const docContent = files
        .map((f: any) => `\n\n## Document: "${f.name as string}"\n\n${(f.content as string).slice(0, 40000)}`)
        .join('\n\n---');

      systemBlocks.push({
        type: 'text',
        text: `# Loaded Research Documents\n${docContent}`,
        // @ts-expect-error — cache_control is valid for prompt caching
        cache_control: { type: 'ephemeral' },
      });
    }

    const encoder = new TextEncoder();
    let assistantContent = '';
    const sid = currentSessionId;

    const stream = new ReadableStream({
      async start(controller) {
        try {
          const claudeStream = anthropic.messages.stream({
            model: 'claude-sonnet-4-6',
            max_tokens: 4096,
            system: systemBlocks,
            messages: anthropicMessages,
          });

          claudeStream.on('text', (text) => {
            assistantContent += text;
            controller.enqueue(encoder.encode(`data: ${JSON.stringify({ text })}\n\n`));
          });

          await claudeStream.finalMessage();

          // Persist assistant reply
          await sql`
            INSERT INTO chat_messages (id, session_id, role, content, created_at)
            VALUES (${uuid()}, ${sid}, 'assistant', ${assistantContent}, ${new Date().toISOString()})
          `;

          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify({ done: true, sessionId: sid })}\n\n`)
          );
          controller.close();
        } catch (err) {
          console.error('Streaming error:', err);
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify({ error: 'Streaming failed' })}\n\n`)
          );
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive',
      },
    });
  } catch (error) {
    console.error('POST /api/chat error:', error);
    return new Response(JSON.stringify({ error: 'Internal server error' }), { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const { sessionId } = await request.json();
    if (!sessionId) return new Response('Bad request', { status: 400 });
    const sql = getDb();
    await sql`DELETE FROM chat_messages WHERE session_id = ${sessionId}`;
    await sql`DELETE FROM chat_sessions WHERE id = ${sessionId}`;
    return new Response(JSON.stringify({ success: true }));
  } catch (error) {
    console.error('DELETE /api/chat error:', error);
    return new Response('Internal server error', { status: 500 });
  }
}
