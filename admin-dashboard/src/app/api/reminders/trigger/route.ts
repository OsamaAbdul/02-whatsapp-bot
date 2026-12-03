import { NextRequest, NextResponse } from 'next/server';
import { BOT_API, safeFetchJson } from '@/lib/api';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    let body = {};
    try {
      body = await req.json();
    } catch {
      // Body may be empty if triggering default nearest debt
    }
    const result = await safeFetchJson(`${BOT_API}/reminders/trigger`, {
      method: 'POST',
      body: JSON.stringify(body),
    });
    return NextResponse.json(result.data, { status: result.status });
  } catch (err: any) {
    console.error('Error in POST /api/reminders/trigger:', err);
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
