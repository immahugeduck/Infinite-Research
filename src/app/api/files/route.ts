import { NextRequest, NextResponse } from 'next/server';
import { v4 as uuid } from 'uuid';
import { getDb, ensureSchema } from '@/lib/db';

async function extractText(buffer: Buffer, mimeType: string): Promise<string> {
  if (mimeType === 'application/pdf') {
    const pdfParse = require('pdf-parse/lib/pdf-parse.js');
    const result = await pdfParse(buffer);
    return result.text as string;
  }
  return buffer.toString('utf-8');
}

export async function GET() {
  try {
    await ensureSchema();
    const sql = getDb();
    const rows = await sql`
      SELECT id, name, type, size, created_at
      FROM files
      ORDER BY created_at DESC
    `;
    return NextResponse.json(rows);
  } catch (error) {
    console.error('GET /api/files error:', error);
    return NextResponse.json({ error: 'Failed to fetch files' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    await ensureSchema();
    const formData = await request.formData();
    const file = formData.get('file') as File | null;

    if (!file) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 });
    }

    const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
    const isPdf = file.type === 'application/pdf' || ext === 'pdf';
    const isTxt = ['txt', 'md', 'text'].includes(ext);

    if (!isPdf && !isTxt) {
      return NextResponse.json(
        { error: 'Only PDF and text files (.pdf, .txt, .md) are supported' },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const mimeType = isPdf ? 'application/pdf' : 'text/plain';
    const content = await extractText(buffer, mimeType);

    const id = uuid();
    const now = new Date().toISOString();
    const sql = getDb();

    await sql`
      INSERT INTO files (id, name, type, content, size, created_at)
      VALUES (${id}, ${file.name}, ${mimeType}, ${content}, ${file.size}, ${now})
    `;

    return NextResponse.json({ id, name: file.name, type: mimeType, size: file.size, created_at: now });
  } catch (error) {
    console.error('POST /api/files error:', error);
    return NextResponse.json({ error: 'Failed to upload file' }, { status: 500 });
  }
}
