import { NextRequest, NextResponse } from 'next/server';
import { v4 as uuid } from 'uuid';
import path from 'path';
import fs from 'fs';
import getDb from '@/lib/db';

const UPLOADS_DIR = path.join(process.cwd(), 'uploads');

async function extractText(buffer: Buffer, mimeType: string): Promise<string> {
  if (mimeType === 'application/pdf') {
    const pdfParse = require('pdf-parse/lib/pdf-parse.js');
    const result = await pdfParse(buffer);
    return result.text;
  }
  return buffer.toString('utf-8');
}

export async function GET() {
  try {
    const db = getDb();
    const files = db
      .prepare('SELECT id, name, type, size, created_at FROM files ORDER BY created_at DESC')
      .all();
    return NextResponse.json(files);
  } catch (error) {
    console.error('GET /api/files error:', error);
    return NextResponse.json({ error: 'Failed to fetch files' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File | null;

    if (!file) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 });
    }

    const allowedTypes = [
      'application/pdf',
      'text/plain',
      'text/markdown',
      'application/octet-stream',
    ];
    const ext = file.name.split('.').pop()?.toLowerCase();
    const isPdf = file.type === 'application/pdf' || ext === 'pdf';
    const isTxt = ['txt', 'md', 'text'].includes(ext || '');

    if (!isPdf && !isTxt && !allowedTypes.includes(file.type)) {
      return NextResponse.json(
        { error: 'Only PDF and text files are supported' },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const mimeType = isPdf ? 'application/pdf' : 'text/plain';
    const content = await extractText(buffer, mimeType);

    const id = uuid();
    const db = getDb();

    db.prepare(
      'INSERT INTO files (id, name, type, content, size, created_at) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(id, file.name, mimeType, content, file.size, new Date().toISOString());

    if (!fs.existsSync(UPLOADS_DIR)) {
      fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    }
    fs.writeFileSync(path.join(UPLOADS_DIR, id), buffer);

    return NextResponse.json({
      id,
      name: file.name,
      type: mimeType,
      size: file.size,
      created_at: new Date().toISOString(),
    });
  } catch (error) {
    console.error('POST /api/files error:', error);
    return NextResponse.json({ error: 'Failed to upload file' }, { status: 500 });
  }
}
