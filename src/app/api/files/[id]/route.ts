import { NextRequest, NextResponse } from 'next/server';
import path from 'path';
import fs from 'fs';
import getDb from '@/lib/db';

export async function GET(
  _request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const db = getDb();
    const file = db.prepare('SELECT * FROM files WHERE id = ?').get(params.id);
    if (!file) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    return NextResponse.json(file);
  } catch (error) {
    console.error('GET /api/files/[id] error:', error);
    return NextResponse.json({ error: 'Failed to fetch file' }, { status: 500 });
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const db = getDb();
    const file = db.prepare('SELECT id FROM files WHERE id = ?').get(params.id);
    if (!file) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    db.prepare('DELETE FROM files WHERE id = ?').run(params.id);

    const filePath = path.join(process.cwd(), 'uploads', params.id);
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('DELETE /api/files/[id] error:', error);
    return NextResponse.json({ error: 'Failed to delete file' }, { status: 500 });
  }
}
