import { NextRequest, NextResponse } from 'next/server';
import getDb from '@/lib/db';

export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const db = getDb();
    const existing = db.prepare('SELECT id FROM notes WHERE id = ?').get(params.id);
    if (!existing) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    const body = await request.json();
    const now = new Date().toISOString();

    const allowed = ['title', 'content', 'color', 'pos_x', 'pos_y', 'width', 'height', 'source_text'];
    const sets: string[] = ['updated_at = ?'];
    const values: unknown[] = [now];

    for (const key of allowed) {
      if (key in body) {
        sets.push(`${key} = ?`);
        values.push(body[key]);
      }
    }
    if ('source_file_ids' in body) {
      sets.push('source_file_ids = ?');
      values.push(JSON.stringify(body.source_file_ids));
    }

    values.push(params.id);
    db.prepare(`UPDATE notes SET ${sets.join(', ')} WHERE id = ?`).run(...values);

    const updated = db.prepare('SELECT * FROM notes WHERE id = ?').get(params.id) as {
      source_file_ids: string;
      [key: string]: unknown;
    };
    return NextResponse.json({
      ...updated,
      source_file_ids: JSON.parse(updated.source_file_ids || '[]'),
    });
  } catch (error) {
    console.error('PUT /api/notes/[id] error:', error);
    return NextResponse.json({ error: 'Failed to update note' }, { status: 500 });
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const db = getDb();
    const existing = db.prepare('SELECT id FROM notes WHERE id = ?').get(params.id);
    if (!existing) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    db.prepare('DELETE FROM notes WHERE id = ?').run(params.id);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('DELETE /api/notes/[id] error:', error);
    return NextResponse.json({ error: 'Failed to delete note' }, { status: 500 });
  }
}
