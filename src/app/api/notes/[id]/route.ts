import { NextRequest, NextResponse } from 'next/server';
import { getDb, ensureSchema } from '@/lib/db';

export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    await ensureSchema();
    const sql = getDb();
    const rows = await sql`SELECT * FROM notes WHERE id = ${params.id}`;
    if (rows.length === 0) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    const body = await request.json();
    const cur = rows[0] as Record<string, unknown>;
    const now = new Date().toISOString();

    // Merge incoming fields with current values
    const title      = body.title      !== undefined ? body.title      : cur.title;
    const content    = body.content    !== undefined ? body.content    : cur.content;
    const color      = body.color      !== undefined ? body.color      : cur.color;
    const pos_x      = body.pos_x      !== undefined ? body.pos_x      : cur.pos_x;
    const pos_y      = body.pos_y      !== undefined ? body.pos_y      : cur.pos_y;
    const width      = body.width      !== undefined ? body.width      : cur.width;
    const height     = body.height     !== undefined ? body.height     : cur.height;
    const source_text = body.source_text !== undefined ? body.source_text : cur.source_text;
    const source_file_ids = body.source_file_ids !== undefined
      ? JSON.stringify(body.source_file_ids)
      : (cur.source_file_ids as string);

    await sql`
      UPDATE notes SET
        title           = ${title},
        content         = ${content},
        color           = ${color},
        pos_x           = ${pos_x},
        pos_y           = ${pos_y},
        width           = ${width},
        height          = ${height},
        source_file_ids = ${source_file_ids},
        source_text     = ${source_text ?? null},
        updated_at      = ${now}
      WHERE id = ${params.id}
    `;

    const updated = (await sql`SELECT * FROM notes WHERE id = ${params.id}`)[0] as Record<string, unknown>;
    return NextResponse.json({
      ...updated,
      source_file_ids: JSON.parse((updated.source_file_ids as string) || '[]'),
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
    await ensureSchema();
    const sql = getDb();
    const rows = await sql`SELECT id FROM notes WHERE id = ${params.id}`;
    if (rows.length === 0) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    await sql`DELETE FROM notes WHERE id = ${params.id}`;
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('DELETE /api/notes/[id] error:', error);
    return NextResponse.json({ error: 'Failed to delete note' }, { status: 500 });
  }
}
