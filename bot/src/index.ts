import dns from 'dns';
dns.setDefaultResultOrder('ipv4first');

import express, { Request, Response } from 'express';
import crypto from 'crypto';
import path from 'path';
import fs from 'fs';
import { config } from './config.js';
import { handleIncomingMessage } from './handlers/message.handler.js';
import { handlePollVote } from './handlers/poll.handler.js';
import { initializeSchedulers } from './services/scheduler.service.js';
import { OpenWAService, botSentMessages, tempMediaStore } from './services/openwa.service.js';
import { adminRouter } from './routes/admin.routes.js';

const app = express();

// Enable CORS (restricted to Admin Dashboard & local dev origins)
app.use((req, res, next) => {
  const origin = req.headers.origin;
  const allowedOrigins = [
    config.adminBaseUrl,
    'http://localhost:3000',
    'http://localhost:3001'
  ].filter(Boolean);

  if (origin && allowedOrigins.includes(origin)) {
    res.header('Access-Control-Allow-Origin', origin);
  }
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization, x-admin-api-key');
  if (req.method === 'OPTIONS') {
    return res.sendStatus(200);
  }
  next();
});

// Admin API Key Middleware (enforced when ADMIN_API_SECRET is configured)
const requireAdminAuth = (req: Request, res: Response, next: express.NextFunction) => {
  if (!config.adminApiSecret) {
    return next();
  }
  const providedKey = (req.headers['x-admin-api-key'] as string) ||
    (req.headers.authorization?.startsWith('Bearer ') ? req.headers.authorization.slice(7) : '');

  if (!providedKey || providedKey !== config.adminApiSecret) {
    return res.status(401).json({ success: false, error: 'Unauthorized: Invalid or missing admin API key' });
  }
  next();
};

// Parse JSON bodies with raw buffer capture for HMAC validation
app.use(express.json({
  limit: '50mb',
  verify: (req: any, _res, buf) => {
    req.rawBody = buf;
  }
}));

// Resolve public folder
const publicDir = fs.existsSync(path.resolve(process.cwd(), 'public'))
  ? path.resolve(process.cwd(), 'public')
  : path.resolve(__dirname, '../public');

app.use(express.static(publicDir));

// Mount Admin API Router (protected by ADMIN_API_SECRET)
app.use('/api/admin', requireAdminAuth, adminRouter);

// Frontend SPA Routes
const serveIndex = (_req: Request, res: Response) => {
  const indexPath = path.join(publicDir, 'index.html');
  if (fs.existsSync(indexPath)) {
    res.sendFile(indexPath);
  } else {
    res.status(200).send('O2 Innovation Lab Accounting Dashboard');
  }
};

app.get('/', serveIndex);
app.get('/dashboard', serveIndex);
app.get('/records/manage/:id', serveIndex);
app.get('/debt/:id/manage', serveIndex);
app.get('/reminder/all/upcoming', serveIndex);

// Temporary media hosting for WasenderAPI documentUrl / imageUrl
app.get('/api/temp-media/:token/:filename', (req: Request, res: Response) => {
  const entry = tempMediaStore.get(String(req.params.token));
  if (!entry || entry.expiresAt < Date.now()) {
    tempMediaStore.delete(String(req.params.token));
    return res.status(404).json({ error: 'Media link expired or not found' });
  }
  res.setHeader('Content-Type', entry.mimetype);
  res.setHeader('Content-Disposition', `inline; filename="${entry.filename}"`);
  res.send(entry.buffer);
});

// Health Check
app.get('/health', (req: Request, res: Response) => {
  res.json({
    status: 'ok',
    provider: config.whatsappProvider,
    service: '02 Innovation Lab Accounting Bot',
    openwaGateway: config.whatsappProvider === 'wasender'
      ? config.wasenderApiUrl
      : config.whatsappProvider === 'whapi'
        ? config.whapiApiUrl
        : config.openwaApiUrl,
    sessionId: config.openwaSessionId,
    timestamp: new Date().toISOString()
  });
});

// Unified Webhook Ingress Endpoint (supports WasenderAPI, Whapi.Cloud, and OpenWA)
app.post('/api/webhook', async (req: Request, res: Response) => {
  // 0. Handle WasenderAPI Webhook Format (always route here when provider is 'wasender')
  const wasenderEvent = typeof req.body?.event === 'string' ? req.body.event : '';
  if (
    config.whatsappProvider === 'wasender' ||
    (wasenderEvent && (wasenderEvent.startsWith('messages') || wasenderEvent === 'poll.results' || Array.isArray(req.body?.data?.messages)))
  ) {
    if (config.wasenderWebhookSecret) {
      const sig = (req.headers['x-webhook-signature'] as string) || '';
      if (!sig || sig !== config.wasenderWebhookSecret) {
        console.warn('⚠️ Rejected WasenderAPI webhook: Invalid or missing X-Webhook-Signature');
        return res.status(401).json({ error: 'Invalid WasenderAPI webhook signature' });
      }
    }

    res.status(200).json({ status: 'received', event: wasenderEvent || 'wasender' });
    console.log(`🔔 WasenderAPI webhook received: event="${wasenderEvent}", dataKeys=${JSON.stringify(Object.keys(req.body?.data || {}))}`);

    if (wasenderEvent === 'poll.results') {
      const pollData = req.body.data || {};
      let selected = Array.isArray(pollData.selectedOptions) ? pollData.selectedOptions[0] : (pollData.selectedOption || '');
      let voter = pollData.voter || pollData.from || pollData.chatId || pollData.key?.remoteJid;

      // Official WasenderAPI poll.results format: data.pollResult = [{ name, voters: [...] }]
      if (!selected && Array.isArray(pollData.pollResult)) {
        const voted = pollData.pollResult.find((r: any) => Array.isArray(r.voters) && r.voters.length > 0);
        if (voted) {
          selected = voted.name || '';
          voter = voted.voters[0] || voter;
        }
      }

      const chatId = pollData.chatId || pollData.key?.remoteJid || voter;
      const pollMessageId = pollData.pollMessageId || pollData.messageId || pollData.key?.id;

      if (voter && selected) {
        console.log(`🗳️ WasenderAPI [poll.results]: "${selected}" from ${voter} (pollId: ${pollMessageId})`);
        await handlePollVote({
          chatId,
          voterId: voter,
          from: voter,
          pollMessageId,
          selectedOption: selected
        });
      }
      return;
    }

    if (wasenderEvent.startsWith('messages') || req.body?.data?.messages || req.body?.data?.key) {
      const rawMessages = req.body.data?.messages;
      const messages = Array.isArray(rawMessages)
        ? rawMessages
        : rawMessages?.key
          ? [rawMessages]
          : req.body.data?.key
            ? [req.body.data]
            : [];
      if (messages.length === 0) {
        console.warn('⚠️ WasenderAPI webhook had 0 messages. Raw body:', JSON.stringify(req.body).slice(0, 400));
      }

      for (const msg of messages) {
        try {
          if (msg.key?.fromMe) continue;
          const chatId = msg.key?.remoteJid || msg.key?.senderPn || msg.key?.cleanedSenderPn;
          const from = msg.key?.cleanedSenderPn || msg.key?.senderPn || msg.key?.remoteJid;
          if (!chatId || !from) continue;

          const bodyText = (
            msg.messageBody ||
            msg.message?.conversation ||
            msg.message?.extendedTextMessage?.text ||
            msg.message?.imageMessage?.caption ||
            ''
          ).trim();

          if (bodyText && botSentMessages.has(bodyText)) {
            botSentMessages.delete(bodyText);
            continue;
          }

          if (msg.message?.imageMessage) {
            console.log(`📷 WasenderAPI [image] from ${from}`);
            await handleIncomingMessage({
              chatId,
              from,
              fromMe: false,
              type: 'image',
              hasMedia: true,
              body: bodyText,
              media: {
                url: msg.message.imageMessage.url,
                mimetype: msg.message.imageMessage.mimetype || 'image/jpeg'
              }
            });
            continue;
          }

          console.log(`📩 WasenderAPI [${wasenderEvent}] "${bodyText.slice(0, 50)}..." from ${from}`);
          await handleIncomingMessage({
            chatId,
            from,
            fromMe: false,
            type: 'text',
            body: bodyText
          });
        } catch (err) {
          console.error('Error processing WasenderAPI message:', err);
        }
      }
    }
    return;
  }

  // Handle Whapi.Cloud Webhook Format
  if (Array.isArray(req.body?.messages)) {
    if (config.whapiWebhookSecret) {
      const providedSecret = (req.headers['x-whapi-secret'] as string) || (req.query.secret as string) || '';
      if (providedSecret !== config.whapiWebhookSecret) {
        console.warn('⚠️ Rejected Whapi webhook: Invalid or missing secret');
        return res.status(401).json({ error: 'Invalid Whapi webhook secret' });
      }
    }

    res.status(200).json({ status: 'received' });

    for (const msg of req.body.messages) {
      try {
        if (msg.from_me) continue;
        const chatId = msg.chat_id || msg.from;
        const from = msg.from || msg.chat_id;
        if (!chatId) continue;

        const bodyText = (msg.text?.body || msg.caption || msg.body || '').trim();
        if (bodyText && botSentMessages.has(bodyText)) {
          botSentMessages.delete(bodyText);
          continue;
        }

        if (msg.type === 'interactive' || msg.type === 'reply') {
          const btn = msg.interactive?.button_reply || msg.reply?.buttons_reply;
          const lst = msg.interactive?.list_reply || msg.reply?.list_reply;
          const selectedTitle = btn?.title || lst?.title || '';
          const selectedId = btn?.id || lst?.id || '';
          console.log(`🗳️ Whapi [interactive]: "${selectedTitle}" (${selectedId}) from ${from}`);
          await handlePollVote({
            chatId,
            voterId: from,
            from,
            pollMessageId: msg.context?.id,
            selectedOption: selectedTitle || selectedId,
            selectedButtonId: selectedId
          });
          continue;
        }

        if (msg.type === 'image') {
          console.log(`📷 Whapi [image] from ${from}`);
          await handleIncomingMessage({
            chatId,
            from,
            fromMe: false,
            type: 'image',
            hasMedia: true,
            body: bodyText,
            media: {
              url: msg.image?.link,
              mimetype: msg.image?.mime_type || 'image/jpeg',
              data: msg.image?.preview
            }
          });
          continue;
        }

        console.log(`📩 Whapi [${msg.type || 'text'}] "${bodyText.slice(0, 50)}..." from ${from}`);
        await handleIncomingMessage({
          chatId,
          from,
          fromMe: false,
          type: msg.type || 'text',
          body: bodyText
        });
      } catch (err) {
        console.error('Error processing Whapi message:', err);
      }
    }
    return;
  }

  const signature = req.headers['x-openwa-signature'] as string;
  const rawBody = (req as any).rawBody || Buffer.from(JSON.stringify(req.body));

  // 1. Verify HMAC Signature (strictly enforced when secret is configured)
  if (config.openwaWebhookSecret) {
    if (!signature) {
      console.warn('⚠️ Rejected webhook: Missing HMAC signature');
      return res.status(401).json({ error: 'Missing HMAC signature' });
    }
    const expectedHex = crypto
      .createHmac('sha256', config.openwaWebhookSecret)
      .update(rawBody)
      .digest('hex');

    const cleanSig = signature.replace(/^sha256=/, '');
    if (cleanSig !== expectedHex && signature !== expectedHex) {
      console.warn(`⚠️ Rejected webhook: Invalid HMAC signature. Received: ${signature}`);
      return res.status(401).json({ error: 'Invalid HMAC signature' });
    }
  }

  // 2. Immediate 200 OK ACK
  res.status(200).json({ status: 'received' });

  // 3. Dispatch to handlers
  const { event, data } = req.body;
  if (!data) return;

  // Ignore poll creation messages
  if (data.type === 'poll') return;

  // Filter out automated bot messages to prevent infinite reply loop
  const body = (data.body || '').trim();
  if (botSentMessages.has(body)) {
    botSentMessages.delete(body);
    return;
  }

  // If this is an outgoing message from the bot to another user, skip parsing
  if (event === 'message.sent' && data.fromMe && data.to && data.to !== data.from) {
    return;
  }

  const isBotMessage = body.startsWith('🤖') ||
    body.startsWith('Noted. This has been recorded.') ||
    body.startsWith('Ok sure, this is a basic summary') ||
    body.startsWith('From uploaded document') ||
    body.startsWith('⚠️') ||
    body.startsWith('Hello, did you have any financial accounting') ||
    body.startsWith('⏰') ||
    body.startsWith('🔔') ||
    body.startsWith('Action for') ||
    body.startsWith('Select action') ||
    body.startsWith('👇') ||
    body.startsWith('📝') ||
    body.startsWith('📋') ||
    body.startsWith('📊') ||
    body.startsWith('✏️') ||
    body.startsWith('✅') ||
    body.startsWith('Confirm receipt:') ||
    body.startsWith("You're welcome!") ||
    body.startsWith('Test Poll:') ||
    body.startsWith('📄');

  if (isBotMessage) return;

  try {
    if (event === 'poll.vote') {
      console.log(`🗳️ Webhook [poll.vote]:`, data);
      await handlePollVote(data);
      return;
    }

    if (event === 'message.received' || event === 'message.sent') {
      console.log(`📩 Webhook [${event}] message: "${body.slice(0, 50)}..." (from: ${data.from}, to: ${data.to}, fromMe: ${data.fromMe}, type: ${data.type})`);
      if (data.type === 'poll_response' || data.type === 'poll_vote' || data.type === 'buttons_response' || data.selectedButtonId) {
        await handlePollVote({
          ...data,
          selectedOption: data.selectedButtonId || data.body
        });
      } else {
        await handleIncomingMessage(data);
      }
    }
  } catch (err) {
    console.error('Unhandled error in webhook processing:', err);
  }
});

// Manual Test Triggers for Developer Demonstration
app.post('/api/trigger/5pm-checkin', requireAdminAuth, async (req: Request, res: Response) => {
  const chatId = req.body.chatId || config.defaultAdminPhone;
  if (!chatId) return res.status(400).json({ error: 'chatId required' });
  await OpenWAService.sendText(chatId, 'Hello, did you have any financial accounting to report today? 📝');
  res.json({ status: 'sent', trigger: '5pm-checkin' });
});

// Start Express Server
const server = app.listen(config.port, async () => {
  console.log(`🚀 02 WhatsApp Accounting Bot is running on http://localhost:${config.port}`);
  console.log(`🔗 Webhook endpoint: http://localhost:${config.port}/api/webhook`);

  // Initialize automated cron schedulers
  initializeSchedulers();

  // Automatically register webhook with OpenWA gateway
  const localWebhookUrl = `http://localhost:${config.port}/api/webhook`;
  console.log(`Registering webhook with OpenWA gateway at ${config.openwaApiUrl}...`);
  try {
    await OpenWAService.registerWebhook(localWebhookUrl);
  } catch (e: any) {
    console.warn('Webhook auto-registration note:', e.response?.data?.message || e.message);
  }
});

process.on('SIGTERM', () => {
  server.close();
  process.exit(0);
});

process.on('SIGINT', () => {
  server.close();
  process.exit(0);
});
