import { NextRequest, NextResponse } from 'next/server';
import { BOT_API, safeFetchJson } from '@/lib/api';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const result = await safeFetchJson(`${BOT_API}/debts?${searchParams.toString()}`, {
    cache: 'no-store',
  });
  return NextResponse.json(result.data, { status: result.status });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const result = await safeFetchJson(`${BOT_API}/debts`, {
      method: 'POST',
      body: JSON.stringify(body),
    });
    return NextResponse.json(result.data, { status: result.status });
  } catch (err: any) {
    console.error('Error in POST /api/debts:', err);
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

