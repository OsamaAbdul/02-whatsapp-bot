import { NextRequest, NextResponse } from 'next/server';
import { BOT_API, safeFetchJson } from '@/lib/api';

export const dynamic = 'force-dynamic';

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const body = await req.json();
    const result = await safeFetchJson(`${BOT_API}/authorized-users/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    return NextResponse.json(result.data, { status: result.status });
  } catch (err: any) {
    console.error('Error in PATCH /api/authorized-users/[id]:', err);
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const result = await safeFetchJson(`${BOT_API}/authorized-users/${id}`, {
      method: 'DELETE',
    });
    return NextResponse.json(result.data, { status: result.status });
  } catch (err: any) {
    console.error('Error in DELETE /api/authorized-users/[id]:', err);
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

