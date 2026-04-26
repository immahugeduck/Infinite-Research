import { NextRequest, NextResponse } from 'next/server';
import { getDb, ensureSchema } from '@/lib/db';

export async function GET(
  _request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    await ensureSchema();
    const sql = getDb();
    const rows = await sql`SELECT * FROM files WHERE id = ${params.id}`;
    if (rows.length === 0) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    return NextResponse.json(rows[0]);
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
    await ensureSchema();
    const sql = getDb();
    const rows = await sql`SELECT id FROM files WHERE id = ${params.id}`;
    if (rows.length === 0) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    await sql`DELETE FROM files WHERE id = ${params.id}`;
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('DELETE /api/files/[id] error:', error);
    return NextResponse.json({ error: 'Failed to delete file' }, { status: 500 });
  }
}
