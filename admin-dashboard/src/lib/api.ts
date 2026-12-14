function resolveBotApi(): string {
  const envUrl = process.env.BOT_API_URL || 'http://localhost:3000/api/admin';
  const clean = envUrl.trim().replace(/\/+$/, '');
  return clean.endsWith('/api/admin') ? clean : `${clean}/api/admin`;
}

export const BOT_API = resolveBotApi();

export function getBotApiHeaders(extraHeaders: Record<string, string> = {}) {
  const adminSecret = process.env.ADMIN_API_SECRET;
  return {
    'Bypass-Tunnel-Reminder': 'true',
    'User-Agent': 'O2-Admin-Dashboard/1.0',
    ...(adminSecret ? { 'x-admin-api-key': adminSecret } : {}),
    ...extraHeaders
  };
}

export async function safeFetchJson(url: string, init?: RequestInit): Promise<{ ok: boolean; status: number; data: any }> {
  try {
    const extraHeaders = (init?.headers as Record<string, string>) || {};
    if (init?.body && !extraHeaders['Content-Type'] && !extraHeaders['content-type']) {
      extraHeaders['Content-Type'] = 'application/json';
    }
    const res = await fetch(url, {
      ...init,
      headers: getBotApiHeaders(extraHeaders),
    });

    const text = await res.text();
    try {
      const data = JSON.parse(text);
      return { ok: res.ok, status: res.status, data };
    } catch {
      return {
        ok: false,
        status: res.status >= 400 ? res.status : 502,
        data: {
          success: false,
          error: `Backend (${url}) returned non-JSON response (HTTP ${res.status}): ${text.slice(0, 200).replace(/\s+/g, ' ')}`
        }
      };
    }
  } catch (err: any) {
    return {
      ok: false,
      status: 500,
      data: {
        success: false,
        error: `Failed to connect to backend at ${url}: ${err.message}`
      }
    };
  }
}

