import { NextRequest } from 'next/server';
import Anthropic from '@anthropic-ai/sdk';
import { v4 as uuid } from 'uuid';
import getDb from '@/lib/db';

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

export async function POST(request: NextRequest) {
  try {
    const { message, sessionId, fileIds = [] } = await request.json();

    if (!message?.trim()) {
      return new Response(JSON.stringify({ error: 'Message is required' }), { status: 400 });
    }

    const db = getDb();

    // Resolve or create session
    let currentSessionId = sessionId as string | undefined;
    if (!currentSessionId) {
      currentSessionId = uuid();
      db.prepare(
        'INSERT INTO chat_sessions (id, name, file_ids, created_at) VALUES (?, ?, ?, ?)'
      ).run(currentSessionId, 'Research Chat', JSON.stringify(fileIds), new Date().toISOString());
    }

    // Save user message
    db.prepare(
      'INSERT INTO chat_messages (id, session_id, role, content, created_at) VALUES (?, ?, ?, ?, ?)'
    ).run(uuid(), currentSessionId, 'user', message, new Date().toISOString());

    // Load selected file content
    const files =
      fileIds.length > 0
        ? fileIds
            .map((id: string) => db.prepare('SELECT name, content FROM files WHERE id = ?').get(id))
            .filter(Boolean)
        : [];

    // Build conversation history (all messages in this session, excluding the new user one we just saved)
    const allMessages = db
      .prepare(
        'SELECT role, content FROM chat_messages WHERE session_id = ? ORDER BY created_at ASC'
      )
      .all(currentSessionId) as { role: string; content: string }[];

    // Build Anthropic messages array
    const anthropicMessages = allMessages.map((m) => ({
      role: m.role as 'user' | 'assistant',
      content: m.content,
    }));

    // Build system prompt with prompt caching for documents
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
      const docContent = files
        .map(
          (f: { name: string; content: string }) =>
            `\n\n## Document: "${f.name}"\n\n${f.content.slice(0, 40000)}`
        )
        .join('\n\n---');

      systemBlocks.push({
        type: 'text',
        text: `# Loaded Research Documents\n${docContent}`,
        // @ts-expect-error — cache_control is a valid extension for prompt caching
        cache_control: { type: 'ephemeral' },
      });
    }

    const encoder = new TextEncoder();
    let assistantContent = '';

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
            controller.enqueue(
              encoder.encode(`data: ${JSON.stringify({ text })}\n\n`)
            );
          });

          await claudeStream.finalMessage();

          // Persist assistant reply
          db.prepare(
            'INSERT INTO chat_messages (id, session_id, role, content, created_at) VALUES (?, ?, ?, ?, ?)'
          ).run(uuid(), currentSessionId, 'assistant', assistantContent, new Date().toISOString());

          controller.enqueue(
            encoder.encode(
              `data: ${JSON.stringify({ done: true, sessionId: currentSessionId })}\n\n`
            )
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
    const db = getDb();
    db.prepare('DELETE FROM chat_messages WHERE session_id = ?').run(sessionId);
    db.prepare('DELETE FROM chat_sessions WHERE id = ?').run(sessionId);
    return new Response(JSON.stringify({ success: true }));
  } catch (error) {
    console.error('DELETE /api/chat error:', error);
    return new Response('Internal server error', { status: 500 });
  }
}
