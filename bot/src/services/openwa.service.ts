import axios from 'axios';
import crypto from 'crypto';
import { config } from '../config.js';

const client = axios.create({
  baseURL: config.openwaApiUrl,
  headers: {
    'X-API-Key': config.openwaApiKey,
    'Content-Type': 'application/json'
  }
});

const whapiClient = axios.create({
  baseURL: config.whapiApiUrl,
  timeout: 15000,
  headers: {
    Accept: 'application/json',
    'Content-Type': 'application/json'
  }
});

const wasenderClient = axios.create({
  baseURL: config.wasenderApiUrl,
  timeout: 15000,
  headers: {
    Accept: 'application/json',
    'Content-Type': 'application/json'
  }
});

function getWasenderHeaders() {
  return {
    Authorization: `Bearer ${config.wasenderApiKey}`,
    Accept: 'application/json',
    'Content-Type': 'application/json'
  };
}

function toWasenderRecipient(chatId: string): string {
  const clean = (chatId || '').trim();
  if (clean.endsWith('@g.us') || clean.endsWith('@lid')) return clean;
  const digits = clean.split('@')[0].replace(/\D/g, '');
  return digits ? `+${digits}` : clean;
}

export const tempMediaStore = new Map<string, { buffer: Buffer; mimetype: string; filename: string; expiresAt: number }>();

function storeTempMedia(base64: string, mimetype: string, filename: string): string | null {
  if (!config.botPublicDomain) return null;
  const cleanB64 = base64.replace(/^data:[^;]+;base64,/, '');
  const buffer = Buffer.from(cleanB64, 'base64');
  const token = crypto.randomBytes(16).toString('hex');
  const expiresAt = Date.now() + 5 * 60 * 1000;
  tempMediaStore.set(token, { buffer, mimetype, filename, expiresAt });

  for (const [k, v] of tempMediaStore.entries()) {
    if (v.expiresAt < Date.now()) tempMediaStore.delete(k);
  }
  return `https://${config.botPublicDomain}/api/temp-media/${token}/${encodeURIComponent(filename)}`;
}

function getWhapiHeaders() {
  return {
    Authorization: `Bearer ${config.whapiToken}`,
    Accept: 'application/json',
    'Content-Type': 'application/json'
  };
}

function toWhapiRecipient(chatId: string): string {
  const clean = (chatId || '').trim();
  if (clean.endsWith('@c.us')) return clean.replace(/@c\.us$/, '@s.whatsapp.net');
  if (clean.includes('@')) return clean;
  return `${clean.replace(/\D/g, '')}@s.whatsapp.net`;
}

export const botSentMessages = new Set<string>();

export const OpenWAService = {
  async sendText(chatId: string, text: string) {
    try {
      botSentMessages.add(text.trim());
      if (config.whatsappProvider === 'wasender') {
        const res = await wasenderClient.post(
          '/send-message',
          { to: toWasenderRecipient(chatId), text },
          { headers: getWasenderHeaders() }
        );
        return res.data;
      }
      if (config.whatsappProvider === 'whapi') {
        const res = await whapiClient.post(
          '/messages/text',
          { to: toWhapiRecipient(chatId), body: text },
          { headers: getWhapiHeaders() }
        );
        return res.data;
      }
      const res = await client.post(`/sessions/${config.openwaSessionId}/messages/send-text`, {
        chatId,
        text
      });
      return res.data;
    } catch (err: any) {
      console.error(`Error sending text via ${config.whatsappProvider}:`, err.response?.data || err.message);
      throw err;
    }
  },

  async sendDocument(chatId: string, base64: string, filename: string, caption?: string, mimetype: string = 'application/pdf') {
    try {
      if (caption) botSentMessages.add(caption.trim());
      if (config.whatsappProvider === 'wasender') {
        const documentUrl = storeTempMedia(base64, mimetype, filename);
        if (!documentUrl) {
          console.warn('BOT_PUBLIC_DOMAIN / RAILWAY_PUBLIC_DOMAIN not set; skipping Wasender document send.');
          return;
        }
        const res = await wasenderClient.post(
          '/send-message',
          { to: toWasenderRecipient(chatId), documentUrl, fileName: filename, ...(caption ? { text: caption } : {}) },
          { headers: getWasenderHeaders() }
        );
        return res.data;
      }
      if (config.whatsappProvider === 'whapi') {
        const mediaUri = base64.startsWith('data:') ? base64 : `data:${mimetype};base64,${base64}`;
        const res = await whapiClient.post(
          '/messages/document',
          { to: toWhapiRecipient(chatId), media: mediaUri, filename, caption },
          { headers: getWhapiHeaders() }
        );
        return res.data;
      }
      const res = await client.post(`/sessions/${config.openwaSessionId}/messages/send-document`, {
        chatId,
        base64,
        filename,
        mimetype,
        caption
      });
      return res.data;
    } catch (err: any) {
      console.error(`Error sending document via ${config.whatsappProvider}:`, err.response?.data || err.message);
      throw err;
    }
  },

  async sendButtons(chatId: string, text: string, buttons: Array<{ id: string; text: string }>, title?: string, footer?: string) {
    try {
      botSentMessages.add(text.trim());
      if (config.whatsappProvider === 'wasender') {
        const res = await wasenderClient.post(
          '/send-message',
          {
            to: toWasenderRecipient(chatId),
            poll: {
              question: title ? `${title}\n${text}` : text,
              options: buttons.map(b => b.text),
              multiSelect: false
            }
          },
          { headers: getWasenderHeaders() }
        );
        return res.data;
      }
      if (config.whatsappProvider === 'whapi') {
        const res = await whapiClient.post(
          '/messages/interactive',
          {
            to: toWhapiRecipient(chatId),
            type: 'button',
            ...(title ? { header: { text: title.slice(0, 60) } } : {}),
            body: { text },
            ...(footer ? { footer: { text: footer.slice(0, 60) } } : {}),
            action: {
              buttons: buttons.slice(0, 3).map(b => ({
                type: 'quick_reply',
                id: b.id,
                title: b.text.slice(0, 25)
              }))
            }
          },
          { headers: getWhapiHeaders() }
        );
        return res.data;
      }
      const res = await client.post(`/sessions/${config.openwaSessionId}/messages/send-buttons`, {
        chatId,
        text,
        buttons,
        title,
        footer
      });
      return res.data;
    } catch (err: any) {
      console.error(`Error sending buttons via ${config.whatsappProvider}:`, err.response?.data || err.message);
      throw err;
    }
  },

  async sendPoll(chatId: string, question: string, options: string[]) {
    try {
      botSentMessages.add(question.trim());
      if (config.whatsappProvider === 'wasender') {
        const res = await wasenderClient.post(
          '/send-message',
          {
            to: toWasenderRecipient(chatId),
            poll: {
              question,
              options: options.slice(0, 12),
              multiSelect: false
            }
          },
          { headers: getWasenderHeaders() }
        );
        return { messageId: res.data?.data?.id || res.data?.id, ...res.data };
      }
      if (config.whatsappProvider === 'whapi') {
        const to = toWhapiRecipient(chatId);
        if (options.length <= 3) {
          const res = await whapiClient.post(
            '/messages/interactive',
            {
              to,
              type: 'button',
              body: { text: question },
              action: {
                buttons: options.map((opt, idx) => ({
                  type: 'quick_reply',
                  id: `opt_${idx + 1}`,
                  title: opt.slice(0, 25)
                }))
              }
            },
            { headers: getWhapiHeaders() }
          );
          return { messageId: res.data?.message?.id || res.data?.id, ...res.data };
        }
        const res = await whapiClient.post(
          '/messages/interactive',
          {
            to,
            type: 'list',
            body: { text: question },
            action: {
              button: 'Choose Option',
              sections: [
                {
                  title: 'Quick Actions',
                  rows: options.slice(0, 10).map((opt, idx) => ({
                    id: `opt_${idx + 1}`,
                    title: opt.slice(0, 24)
                  }))
                }
              ]
            }
          },
          { headers: getWhapiHeaders() }
        );
        return { messageId: res.data?.message?.id || res.data?.id, ...res.data };
      }
      const res = await client.post(`/sessions/${config.openwaSessionId}/messages/send-poll`, {
        chatId,
        name: question,
        options: options,
        allowMultipleAnswers: false
      });
      return res.data;
    } catch (err: any) {
      console.error(`Error sending poll/interactive via ${config.whatsappProvider}:`, err.response?.data || err.message);
      throw err;
    }
  },

  async sendImage(chatId: string, base64: string, caption?: string, mimetype: string = 'image/jpeg') {
    try {
      if (caption) botSentMessages.add(caption.trim());
      if (config.whatsappProvider === 'wasender') {
        const ext = mimetype.includes('png') ? 'png' : 'jpg';
        const imageUrl = storeTempMedia(base64, mimetype, `image.${ext}`);
        if (!imageUrl) {
          console.warn('BOT_PUBLIC_DOMAIN / RAILWAY_PUBLIC_DOMAIN not set; skipping Wasender image send.');
          return;
        }
        const res = await wasenderClient.post(
          '/send-message',
          { to: toWasenderRecipient(chatId), imageUrl, ...(caption ? { text: caption } : {}) },
          { headers: getWasenderHeaders() }
        );
        return res.data;
      }
      if (config.whatsappProvider === 'whapi') {
        const mediaUri = base64.startsWith('data:') ? base64 : `data:${mimetype};base64,${base64}`;
        const res = await whapiClient.post(
          '/messages/image',
          { to: toWhapiRecipient(chatId), media: mediaUri, caption },
          { headers: getWhapiHeaders() }
        );
        return res.data;
      }
      const res = await client.post(`/sessions/${config.openwaSessionId}/messages/send-image`, {
        chatId,
        base64,
        mimetype,
        caption
      });
      return res.data;
    } catch (err: any) {
      console.error(`Error sending image via ${config.whatsappProvider}:`, err.response?.data || err.message);
      throw err;
    }
  },

  async downloadMediaAsBase64(url: string): Promise<string> {
    const res = await axios.get(url, {
      responseType: 'arraybuffer',
      timeout: 15000,
      headers: config.whatsappProvider === 'whapi' && config.whapiToken
        ? { Authorization: `Bearer ${config.whapiToken}` }
        : undefined
    });
    return Buffer.from(res.data).toString('base64');
  },

  async registerWebhook(webhookUrl: string) {
    if (config.whatsappProvider === 'wasender') {
      console.log('✅ Running with WasenderAPI provider (configure webhook URL in Wasender Dashboard).');
      return;
    }
    if (config.whatsappProvider === 'whapi') {
      console.log('✅ Running with Whapi.Cloud provider (configure webhook URL in Whapi Dashboard).');
      return;
    }
    try {
      // 1. Fetch existing webhooks and clean up any old ones for this session
      try {
        const existing = await client.get(`/sessions/${config.openwaSessionId}/webhooks`);
        const list = Array.isArray(existing.data) ? existing.data : (existing.data?.value || []);
        for (const wh of list) {
          try {
            await client.delete(`/sessions/${config.openwaSessionId}/webhooks/${wh.id}`);
          } catch (_) {}
        }
      } catch (_) {}

      // 2. Register webhook with message.sent and poll.vote included so self-chat / phone sends and poll votes trigger
      const res = await client.post(`/sessions/${config.openwaSessionId}/webhooks`, {
        url: webhookUrl,
        events: ['message.received', 'message.sent', 'message.ack', 'session.status', 'poll.vote'],
        secret: config.openwaWebhookSecret
      });
      console.log('OpenWA Webhook registered successfully:', res.data);
      return res.data;
    } catch (err: any) {
      console.error('Error registering webhook in OpenWA:', err.response?.data || err.message);
    }
  },

  async ensureSessionAlive() {
    if (config.whatsappProvider === 'wasender' || config.whatsappProvider === 'whapi' || !config.openwaSessionId) return;
    try {
      const res = await client.get(`/sessions/${config.openwaSessionId}`, { timeout: 8000 });
      const status = String(res.data?.status || res.data?.state || '').toUpperCase();
      if (['STOPPED', 'FAILED', 'DISCONNECTED'].includes(status)) {
        console.warn(`⚠️ OpenWA session ${config.openwaSessionId} is ${status}. Auto-restarting...`);
        await client.post(`/sessions/${config.openwaSessionId}/start`, {}, { timeout: 15000 });
        console.log(`✅ OpenWA session ${config.openwaSessionId} start triggered.`);
      }
    } catch (err: any) {
      console.warn('OpenWA session watchdog check note:', err.response?.data?.message || err.message);
    }
  }
};
