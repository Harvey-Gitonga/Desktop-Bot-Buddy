import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'path';
import fs from 'fs';
import JSZip from 'jszip';
import { GoogleGenAI } from '@google/genai';
import { generateDesktopBundleFiles } from './src/lib/desktopBundle.ts';
import type { DesktopConfig, InboxMessage, ReminderItem, RoutineItem } from './src/types.ts';

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const app = express();
app.use(express.json({ limit: '2mb' }));

// In-memory store for real inbound webhook messages received from WhatsApp Cloud API
const liveInboundQueue: InboxMessage[] = [];

function getHealthStatus() {
  return {
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'),
    whatsappConfigured: Boolean(process.env.WHATSAPP_ACCESS_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID),
    emailBridgeConfigured: Boolean(process.env.EMAIL_BRIDGE_WEBHOOK_URL),
    timestamp: new Date().toISOString(),
  };
}

app.get('/api/health', (_req: Request, res: Response) => {
  res.json(getHealthStatus());
});

app.get('/api/messages/inbound', (_req: Request, res: Response) => {
  const items = liveInboundQueue.splice(0, liveInboundQueue.length);
  res.json({ messages: items });
});

app.post('/api/chat', async (req: Request, res: Response) => {
  try {
    const {
      message,
      history = [],
      routines = [],
      reminders = [],
      botName = 'Kino',
      personality = 'Warm, witty, concise, and genuinely helpful desktop companion.',
      customCommands = [],
    } = req.body as {
      message?: string;
      history?: Array<{ role: string; text: string }>;
      routines?: RoutineItem[];
      reminders?: ReminderItem[];
      botName?: string;
      personality?: string;
      customCommands?: Array<{ trigger: string; label: string; action: string; response: string; enabled: boolean }>;
    };

    if (!message || typeof message !== 'string' || !message.trim()) {
      res.status(400).json({ error: 'Message text is required.' });
      return;
    }

    if (!getHealthStatus().geminiConfigured) {
      res.status(503).json({
        error: 'Gemini API key is not configured. Add it in Settings > Secrets to chat with your buddy.',
      });
      return;
    }

    const now = new Date();
    const localTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

    const recentHistory = history
      .slice(-8)
      .map((h) => `${h.role === 'user' ? 'User' : botName}: ${h.text}`)
      .join('\n');

    const prompt = [
      `Current local time: ${localTime}`,
      `Learned daily routines: ${JSON.stringify(routines.map((r) => ({ title: r.title, time: r.time, category: r.category, days: r.days })))}`,
      `Active reminders: ${JSON.stringify(reminders.filter((r) => !r.completed).map((r) => ({ title: r.title, dueTime: r.dueTime, repeat: r.repeat })))}`,
      customCommands.filter((c) => c.enabled).length
        ? `User custom trigger phrases: ${JSON.stringify(customCommands.filter((c) => c.enabled).map((c) => ({ trigger: c.trigger, action: c.action, response: c.response })))}`
        : '',
      recentHistory ? `Recent conversation:\n${recentHistory}` : '',
      `Latest user message: ${message.trim()}`,
    ]
      .filter(Boolean)
      .join('\n\n');

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: [
        `You are ${botName}, a 3D animated desktop buddy living on the user's Windows and Linux screen.`,
        `Personality style: ${personality}`,
        `Keep replies concise (1 to 3 crisp sentences), natural, and helpful.`,
        `If the user mentions a recurring daily habit or schedule pattern, extract it in extractedRoutine. Otherwise set hasRoutine to false.`,
        `If the user asks for a reminder, extract it in extractedReminder using HH:MM 24-hour time. Otherwise set hasReminder to false.`,
        `If the user gives a direct action command (wave, celebrate, spin, think, sleep/nap, alert, patrol screen, follow cursor, stay in corner, dock back, or switch character to one of: kino, sora, neko, kuro, clank7, orbit, sunny, spark, talu, aero) or uses a custom trigger phrase, set botCommand.type accordingly (and botCommand.targetCharacterId when switching character). Otherwise set botCommand.type to "none".`,
        `Choose a fitting mood for your 3D character animation from: idle, happy, thinking, talking, wave, alert, sleepy, celebrate.`,
      ].join(' '),
      input: prompt,
      store: false,
      generation_config: { thinking_level: 'low' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            reply: { type: 'string' },
            mood: {
              type: 'string',
              enum: ['idle', 'happy', 'thinking', 'talking', 'wave', 'alert', 'sleepy', 'celebrate'],
            },
            botCommand: {
              type: 'object',
              properties: {
                type: {
                  type: 'string',
                  enum: [
                    'none',
                    'wave',
                    'happy',
                    'thinking',
                    'celebrate',
                    'sleepy',
                    'alert',
                    'roam_patrol',
                    'roam_follow',
                    'roam_corner',
                    'dock',
                    'switch_character',
                  ],
                },
                label: { type: 'string' },
                targetCharacterId: {
                  type: 'string',
                  enum: ['', 'kino', 'sora', 'neko', 'kuro', 'clank7', 'orbit', 'sunny', 'spark', 'talu', 'aero'],
                },
              },
              required: ['type', 'label'],
            },
            extractedRoutine: {
              type: 'object',
              properties: {
                hasRoutine: { type: 'boolean' },
                title: { type: 'string' },
                time: { type: 'string' },
                durationMinutes: { type: 'integer' },
                category: {
                  type: 'string',
                  enum: ['Focus', 'Break', 'Meetings', 'Personal', 'Health'],
                },
                notes: { type: 'string' },
              },
              required: ['hasRoutine', 'title', 'time', 'durationMinutes', 'category'],
            },
            extractedReminder: {
              type: 'object',
              properties: {
                hasReminder: { type: 'boolean' },
                title: { type: 'string' },
                dueTime: { type: 'string' },
                repeat: {
                  type: 'string',
                  enum: ['Once', 'Daily', 'Weekdays'],
                },
              },
              required: ['hasReminder', 'title', 'dueTime', 'repeat'],
            },
          },
          required: ['reply', 'mood', 'botCommand', 'extractedRoutine', 'extractedReminder'],
        },
      },
    });

    const raw = interaction.output_text?.trim() || '{}';
    const parsed = JSON.parse(raw);
    res.json(parsed);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to reach Gemini API.';
    console.error('[/api/chat] error:', err);
    res.status(502).json({ error: message });
  }
});

app.post('/api/messages/draft', async (req: Request, res: Response) => {
  try {
    const {
      channel,
      sender,
      subject,
      body,
      tone = 'Friendly',
      routines = [],
      botName = 'Kino',
    } = req.body as {
      channel?: 'email' | 'whatsapp';
      sender?: string;
      subject?: string;
      body?: string;
      tone?: string;
      routines?: RoutineItem[];
      botName?: string;
    };

    if (!body || typeof body !== 'string') {
      res.status(400).json({ error: 'Incoming message body is required.' });
      return;
    }

    if (!getHealthStatus().geminiConfigured) {
      res.status(503).json({
        error: 'Gemini API key is not configured. Add it in Settings > Secrets to generate AI replies.',
      });
      return;
    }

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: [
        `You are ${botName}, drafting a reply on the user's behalf for ${channel === 'whatsapp' ? 'WhatsApp' : 'Email'}.`,
        `Match the requested tone: ${tone}.`,
        channel === 'whatsapp'
          ? 'Keep WhatsApp replies natural, crisp, and 1 to 2 short sentences without email signatures.'
          : 'Keep Email replies polite, clear, and well-structured with a natural closing.',
        `Consider the user's daily routines when proposing times or saying they are busy. Never invent private facts or commitments the user did not confirm.`,
      ].join(' '),
      input: JSON.stringify({
        channel,
        sender,
        subject: subject || '',
        incomingMessage: body,
        userRoutines: routines.map((r) => ({ title: r.title, time: r.time, durationMinutes: r.durationMinutes })),
      }),
      store: false,
      generation_config: { thinking_level: 'low' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            reply: { type: 'string' },
            urgency: { type: 'string', enum: ['low', 'normal', 'urgent'] },
            autoSendRecommended: { type: 'boolean' },
            autoSendReason: { type: 'string' },
          },
          required: ['reply', 'urgency', 'autoSendRecommended', 'autoSendReason'],
        },
      },
    });

    const parsed = JSON.parse(interaction.output_text?.trim() || '{}');
    res.json(parsed);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to draft reply.';
    console.error('[/api/messages/draft] error:', err);
    res.status(502).json({ error: message });
  }
});

// Meta WhatsApp Business Cloud API webhook verification
app.get('/api/messages/webhook/whatsapp', (req: Request, res: Response) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];
  const expected = process.env.WHATSAPP_VERIFY_TOKEN || 'kino-verify-token';

  if (mode === 'subscribe' && token === expected && typeof challenge === 'string') {
    res.status(200).send(challenge);
    return;
  }
  res.sendStatus(403);
});

// Meta WhatsApp Business Cloud API inbound message handler
app.post('/api/messages/webhook/whatsapp', (req: Request, res: Response) => {
  try {
    const value = req.body?.entry?.[0]?.changes?.[0]?.value;
    const msg = value?.messages?.[0];
    const contact = value?.contacts?.[0];

    if (msg && msg.text?.body) {
      const now = new Date();
      const receivedAt = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      liveInboundQueue.push({
        id: `wa-${msg.id || Date.now()}`,
        channel: 'whatsapp',
        sender: contact?.profile?.name || 'WhatsApp Contact',
        handle: msg.from || 'unknown',
        preview: String(msg.text.body).slice(0, 90),
        body: String(msg.text.body),
        receivedAt,
        unread: true,
        urgency: 'normal',
        status: 'needs_reply',
      });
    }
    res.sendStatus(200);
  } catch (err) {
    console.error('[webhook/whatsapp] error:', err);
    res.sendStatus(500);
  }
});

app.post('/api/messages/send', async (req: Request, res: Response) => {
  try {
    const { channel, handle, subject, replyText } = req.body as {
      channel?: 'email' | 'whatsapp';
      handle?: string;
      subject?: string;
      replyText?: string;
    };

    if (!channel || !handle || !replyText?.trim()) {
      res.status(400).json({ error: 'Channel, recipient handle, and reply text are required.' });
      return;
    }

    if (channel === 'whatsapp' && process.env.WHATSAPP_ACCESS_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID) {
      const recipient = handle.replace(/[^\d]/g, '');
      const resp = await fetch(
        `https://graph.facebook.com/v21.0/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${process.env.WHATSAPP_ACCESS_TOKEN}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            messaging_product: 'whatsapp',
            to: recipient,
            text: { body: replyText.trim() },
          }),
        },
      );

      if (!resp.ok) {
        const detail = await resp.text();
        res.status(502).json({ error: `WhatsApp API returned ${resp.status}: ${detail}` });
        return;
      }
      res.json({ status: 'replied_live', sentAt: new Date().toISOString() });
      return;
    }

    if (channel === 'email' && process.env.EMAIL_BRIDGE_WEBHOOK_URL) {
      const resp = await fetch(process.env.EMAIL_BRIDGE_WEBHOOK_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: handle,
          from: process.env.EMAIL_SENDER_ADDRESS || undefined,
          subject: subject ? `Re: ${subject}` : 'Reply from Kino',
          body: replyText.trim(),
        }),
      });
      if (!resp.ok) {
        res.status(502).json({ error: `Email bridge returned ${resp.status}` });
        return;
      }
      res.json({ status: 'replied_live', sentAt: new Date().toISOString() });
      return;
    }

    // Honest local queue when live external credentials are not yet connected
    res.json({
      status: 'queued_local',
      sentAt: new Date().toISOString(),
      note:
        channel === 'whatsapp'
          ? 'Saved to local outbox. Add WhatsApp Cloud API credentials in your environment or desktop bundle to send live.'
          : 'Saved to local outbox. Configure SMTP / Email Bridge in your desktop bundle to send live.',
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to send reply.';
    console.error('[/api/messages/send] error:', err);
    res.status(500).json({ error: message });
  }
});

app.post('/api/desktop-bundle', async (req: Request, res: Response) => {
  try {
    const { config, routines = [], reminders = [] } = req.body as {
      config?: DesktopConfig;
      routines?: RoutineItem[];
      reminders?: ReminderItem[];
    };

    if (!config) {
      res.status(400).json({ error: 'Desktop config is required.' });
      return;
    }

    const files = generateDesktopBundleFiles(config, routines, reminders);
    const zip = new JSZip();
    const folderName = `${(config.botName || 'kino').toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'kino'}-desktop-buddy`;
    const root = zip.folder(folderName);

    for (const file of files) {
      root?.file(file.path, file.content);
    }

    const buffer = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="${folderName}.zip"`);
    res.send(buffer);
  } catch (err) {
    console.error('[/api/desktop-bundle] error:', err);
    res.status(500).json({ error: 'Failed to build desktop bundle archive.' });
  }
});

async function startServer() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    const indexHtml = path.join(distDir, 'index.html');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output missing. Run npm run build.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Kino server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Server boot error:', err);
  process.exit(1);
});
