import axios from 'axios';
import { config } from '../config.js';

const client = axios.create({
  baseURL: config.openwaApiUrl,
  headers: {
    'X-API-Key': config.openwaApiKey,
    'Content-Type': 'application/json'
  }
});

export const botSentMessages = new Set<string>();

export const OpenWAService = {
  async sendText(chatId: string, text: string) {
    try {
      botSentMessages.add(text.trim());
      const res = await client.post(`/sessions/${config.openwaSessionId}/messages/send-text`, {
        chatId,
        text
      });
      return res.data;
    } catch (err: any) {
      console.error('Error sending text via OpenWA:', err.response?.data || err.message);
      throw err;
    }
  },

  async sendDocument(chatId: string, base64: string, filename: string, caption?: string, mimetype: string = 'application/pdf') {
    try {
      if (caption) botSentMessages.add(caption.trim());
      const res = await client.post(`/sessions/${config.openwaSessionId}/messages/send-document`, {
        chatId,
        base64,
        filename,
        mimetype,
        caption
      });
      return res.data;
    } catch (err: any) {
      console.error('Error sending document via OpenWA:', err.response?.data || err.message);
      throw err;
    }
  },

  async sendButtons(chatId: string, text: string, buttons: Array<{ id: string; text: string }>, title?: string, footer?: string) {
    try {
      botSentMessages.add(text.trim());
      const res = await client.post(`/sessions/${config.openwaSessionId}/messages/send-buttons`, {
        chatId,
        text,
        buttons,
        title,
        footer
      });
      return res.data;
    } catch (err: any) {
      console.error('Error sending buttons via OpenWA:', err.response?.data || err.message);
      throw err;
    }
  },

  async sendPoll(chatId: string, question: string, options: string[]) {
    try {
      botSentMessages.add(question.trim());
      const res = await client.post(`/sessions/${config.openwaSessionId}/messages/send-poll`, {
        chatId,
        name: question,
        options: options,
        allowMultipleAnswers: false
      });
      return res.data;
    } catch (err: any) {
      console.error('Error sending poll via OpenWA:', err.response?.data || err.message);
      throw err;
    }
  },

  async sendImage(chatId: string, base64: string, caption?: string, mimetype: string = 'image/jpeg') {
    try {
      if (caption) botSentMessages.add(caption.trim());
      const res = await client.post(`/sessions/${config.openwaSessionId}/messages/send-image`, {
        chatId,
        base64,
        mimetype,
        caption
      });
      return res.data;
    } catch (err: any) {
      console.error('Error sending image via OpenWA:', err.response?.data || err.message);
      throw err;
    }
  },

  async registerWebhook(webhookUrl: string) {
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
    if (!config.openwaSessionId) return;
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
