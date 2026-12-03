import { NextRequest, NextResponse } from 'next/server';
import { BOT_API, safeFetchJson } from '@/lib/api';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const result = await safeFetchJson(`${BOT_API}/transactions/${id}`, { cache: 'no-store' });
  return NextResponse.json(result.data, { status: result.status });
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const body = await req.json();
    const result = await safeFetchJson(`${BOT_API}/transactions/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    return NextResponse.json(result.data, { status: result.status });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const result = await safeFetchJson(`${BOT_API}/transactions/${id}`, { method: 'DELETE' });
  return NextResponse.json(result.data, { status: result.status });
}

