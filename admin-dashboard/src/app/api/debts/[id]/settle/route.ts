import { NextRequest, NextResponse } from 'next/server';
import { BOT_API, getBotApiHeaders } from '@/lib/api';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const res = await fetch(`${BOT_API}/debts/${id}/settle`, {
      method: 'POST',
      headers: getBotApiHeaders(),
    });
    const data = await res.json();
    return NextResponse.json(data, { status: res.status });
  } catch (err: any) {
    console.error('Error in POST /api/debts/[id]/settle:', err);
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
