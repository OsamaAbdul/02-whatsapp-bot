import { NextRequest, NextResponse } from 'next/server';
import { BOT_API, getBotApiHeaders } from '@/lib/api';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const range = searchParams.get('range') || 'ALL';
    const res = await fetch(`${BOT_API}/export/pdf?range=${encodeURIComponent(range)}`, {
      cache: 'no-store',
      headers: getBotApiHeaders(),
    });

    if (!res.ok) {
      const err = await res.text();
      return NextResponse.json({ success: false, error: err }, { status: res.status });
    }

    const pdfBuffer = await res.arrayBuffer();
    return new NextResponse(pdfBuffer, {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': res.headers.get('Content-Disposition') || `attachment; filename="statement-${range.toLowerCase()}.pdf"`,
      },
    });
  } catch (err: any) {
    console.error('Error in /api/export/pdf:', err);
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
