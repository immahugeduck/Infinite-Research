import { NextRequest, NextResponse } from 'next/server';
import { v4 as uuid } from 'uuid';
import getDb from '@/lib/db';
import type { NoteColor } from '@/types';

export async function GET() {
  try {
    const db = getDb();
    const rows = db.prepare('SELECT * FROM notes ORDER BY created_at ASC').all() as {
      source_file_ids: string;
      [key: string]: unknown;
    }[];
    const notes = rows.map((r) => ({
      ...r,
      source_file_ids: JSON.parse(r.source_file_ids || '[]'),
    }));
    return NextResponse.json(notes);
  } catch (error) {
    console.error('GET /api/notes error:', error);
    return NextResponse.json({ error: 'Failed to fetch notes' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      title = 'New Note',
      content = '',
      color = 'blue' as NoteColor,
      pos_x = 120,
      pos_y = 120,
      width = 300,
      height = 220,
      source_file_ids = [],
      source_text,
    } = body;

    const id = uuid();
    const now = new Date().toISOString();
    const db = getDb();

    db.prepare(
      `INSERT INTO notes
        (id, title, content, color, pos_x, pos_y, width, height, source_file_ids, source_text, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id, title, content, color,
      pos_x, pos_y, width, height,
      JSON.stringify(source_file_ids), source_text ?? null,
      now, now
    );

    return NextResponse.json({
      id, title, content, color,
      pos_x, pos_y, width, height,
      source_file_ids, source_text,
      created_at: now, updated_at: now,
    });
  } catch (error) {
    console.error('POST /api/notes error:', error);
    return NextResponse.json({ error: 'Failed to create note' }, { status: 500 });
  }
}
