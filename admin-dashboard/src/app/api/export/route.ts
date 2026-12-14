import { NextRequest, NextResponse } from 'next/server';
import { BOT_API, getBotApiHeaders } from '@/lib/api';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const res = await fetch(`${BOT_API}/export/csv?${searchParams.toString()}`, {
      cache: 'no-store',
      headers: getBotApiHeaders(),
    });
    if (!res.ok) {
      return NextResponse.json({ success: false, error: `Export failed (HTTP ${res.status})` }, { status: res.status });
    }
    const blob = await res.blob();
    return new NextResponse(blob, {
      headers: {
        'Content-Type': 'text/csv',
        'Content-Disposition': res.headers.get('Content-Disposition') || 'attachment; filename="transactions.csv"',
      },
    });
  } catch (err: any) {
    console.error('Error in /api/export:', err);
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
