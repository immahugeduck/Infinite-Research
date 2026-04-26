import { NextResponse } from 'next/server';
import { ensureSchema } from '@/lib/db';

// Visit /api/setup once after first deployment to create database tables.
export async function GET() {
  try {
    await ensureSchema();
    return NextResponse.json({ success: true, message: 'Database tables created (or already exist).' });
  } catch (error) {
    console.error('Setup error:', error);
    return NextResponse.json(
      { error: String(error), hint: 'Make sure DATABASE_URL is set in your Vercel environment variables.' },
      { status: 500 }
    );
  }
}
