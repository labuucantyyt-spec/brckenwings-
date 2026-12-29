import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { simulateOrRunTextCommand } from './src/server/botEngine.ts';
import { clearChannelChatHistory, generateBotChatReply } from './src/server/geminiChat.ts';
import {
  createOrUpdateCustomRoleForMember,
  deleteCustomRoleForMember,
  getBotStatusSnapshot,
  publishCustomEmbedToChannel,
  publishRolePanelToChannel,
  restartDiscordBot,
  startDiscordBot,
} from './src/server/discordClient.ts';
import {
  claimAdminPasscode,
  getOrCreateGuildConfig,
  getOrCreateRuntime,
  getStore,
  hasEnvAdminPasscode,
  issueSessionToken,
  needsAdminClaim,
  saveStore,
  updateGuildConfig,
  verifyAdminPasscode,
  verifySessionToken,
} from './src/server/store.ts';
import type { GuildConfig, ServerSummary } from './src/server/types.ts';

const PORT = Number(process.env.PORT) || 3000;
const app = express();

app.use(express.json({ limit: '1mb' }));

function extractBearerToken(req: Request): string | undefined {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith('Bearer ')) return undefined;
  return auth.slice(7).trim();
}

function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (!verifySessionToken(token)) {
    res.status(401).json({ error: 'Console authentication required.' });
    return;
  }
  next();
}

// --- Health & Auth Routes ---
app.get('/api/health', (_req: Request, res: Response) => {
  const status = getBotStatusSnapshot();
  if (!status.connected && !status.connecting && status.hasToken) {
    void startDiscordBot();
  }
  res.json({
    ok: true,
    botConnected: status.connected,
    botConnecting: status.connecting,
  });
});

app.get('/api/auth/status', (req: Request, res: Response) => {
  const token = extractBearerToken(req);
  res.json({
    authenticated: verifySessionToken(token),
    needsClaim: needsAdminClaim(),
    hasEnvPasscode: hasEnvAdminPasscode(),
  });
});

app.post('/api/auth/claim', (req: Request, res: Response) => {
  const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
  if (passcode.length < 4) {
    res.status(400).json({ error: 'Passcode must be at least 4 characters.' });
    return;
  }
  if (!claimAdminPasscode(passcode)) {
    res.status(409).json({ error: 'Admin passcode is already configured.' });
    return;
  }
  res.json({ token: issueSessionToken() });
});

app.post('/api/auth/login', (req: Request, res: Response) => {
  const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
  if (!passcode || !verifyAdminPasscode(passcode)) {
    res.status(401).json({ error: 'Invalid console passcode.' });
    return;
  }
  res.json({ token: issueSessionToken() });
});

// --- Protected Bot API Routes ---
app.get('/api/bot/overview', requireAdmin, (req: Request, res: Response) => {
  const status = getBotStatusSnapshot();
  const requestedGuildId = typeof req.query.guildId === 'string' ? req.query.guildId.trim() : '';
  const activeGuildId =
    requestedGuildId ||
    (status.guilds.length > 0 ? status.guilds[0].id : 'default');
  const liveGuild = status.guilds.find((g) => g.id === activeGuildId);

  const config = getOrCreateGuildConfig(activeGuildId, liveGuild?.name);
  const runtime = getOrCreateRuntime(activeGuildId);
  const store = getStore();

  const liveById = new Map(status.guilds.map((g) => [g.id, g]));
  const allGuildIds = new Set<string>();
  for (const g of status.guilds) {
    allGuildIds.add(g.id);
    getOrCreateGuildConfig(g.id, g.name);
  }
  for (const savedId of Object.keys(store.guilds)) {
    if (savedId === 'default' && status.guilds.length > 0 && activeGuildId !== 'default') {
      continue;
    }
    allGuildIds.add(savedId);
  }

  const serverSummaries: ServerSummary[] = Array.from(allGuildIds)
    .map((gid) => {
      const live = liveById.get(gid);
      const cfg = getOrCreateGuildConfig(gid, live?.name);
      const rt = getOrCreateRuntime(gid);
      const lastLog = rt.activityLogs[0];
      return {
        guildId: gid,
        name: live?.name ?? cfg.guildName ?? gid,
        isLive: Boolean(live),
        memberCount: live ? live.memberCount : null,
        iconUrl: live?.iconUrl ?? null,
        channelCount: live?.channels.length ?? 0,
        roleCount: live?.roles.length ?? 0,
        prefix: cfg.prefix || '/',
        autoresponderCount: cfg.autoresponders.length,
        rolePanelCount: cfg.roleAdder.panels.length,
        shopItemCount: cfg.shopItems.length,
        customEmbedCount: cfg.customEmbeds?.length ?? 0,
        economyProfiles: Object.keys(rt.balances).length,
        activeWarnings: rt.cases.filter((c) => c.type === 'warn' && c.active).length,
        antinukeEnabled: cfg.antinuke.enabled,
        aiChatEnabled: cfg.aiChat?.enabled ?? true,
        randomChatEnabled: cfg.aiChat?.randomChatEnabled ?? true,
        recentEventCount: rt.activityLogs.length,
        lastActivityAt: lastLog ? lastLog.timestamp : null,
      };
    })
    .sort((a, b) => {
      if (a.isLive !== b.isLive) return a.isLive ? -1 : 1;
      const memberDiff = (b.memberCount ?? 0) - (a.memberCount ?? 0);
      if (memberDiff !== 0) return memberDiff;
      return a.name.localeCompare(b.name);
    });

  res.json({
    status,
    activeGuildId,
    config,
    runtime,
    savedGuilds: Object.values(store.guilds).map((g) => ({
      guildId: g.guildId,
      guildName: g.guildName,
    })),
    serverSummaries,
  });
});

app.put('/api/bot/config/:guildId', requireAdmin, (req: Request, res: Response) => {
  const guildId = String(req.params.guildId || 'default').replace(/[^a-zA-Z0-9_-]/g, '');
  const body = req.body as Partial<GuildConfig> | undefined;
  if (!body || typeof body !== 'object') {
    res.status(400).json({ error: 'Invalid configuration payload.' });
    return;
  }
  const existing = getOrCreateGuildConfig(guildId);
  const merged: GuildConfig = {
    ...existing,
    ...body,
    guildId,
    prefix: typeof body.prefix === 'string' && body.prefix.trim() ? body.prefix.trim().slice(0, 4) : existing.prefix,
  };
  const saved = updateGuildConfig(guildId, merged);
  res.json({ config: saved });
});

app.post('/api/bot/role-panels/:guildId/:panelId/publish', requireAdmin, async (req: Request, res: Response) => {
  const guildId = String(req.params.guildId || '');
  const panelId = String(req.params.panelId || '');
  const result = await publishRolePanelToChannel(guildId, panelId);
  if (!result.ok) {
    res.status(400).json({ error: result.error });
    return;
  }
  res.json({ ok: true, messageId: result.messageId });
});

app.post('/api/bot/embeds/:guildId/:embedId/publish', requireAdmin, async (req: Request, res: Response) => {
  const guildId = String(req.params.guildId || '');
  const embedId = String(req.params.embedId || '');
  const result = await publishCustomEmbedToChannel(guildId, embedId);
  if (!result.ok) {
    res.status(400).json({ error: result.error });
    return;
  }
  res.json({ ok: true, messageId: result.messageId });
});

app.post('/api/bot/sandbox', requireAdmin, async (req: Request, res: Response) => {
  const guildId = typeof req.body?.guildId === 'string' ? req.body.guildId : 'default';
  const input = typeof req.body?.input === 'string' ? req.body.input : '';
  const username = typeof req.body?.username === 'string' && req.body.username.trim()
    ? req.body.username.trim().slice(0, 32)
    : 'PreviewUser';
  const isModerator = Boolean(req.body?.isModerator ?? true);
  const isBooster = Boolean(req.body?.isBooster ?? true);

  const config = getOrCreateGuildConfig(guildId);
  const trimmed = input.trim();

  if (trimmed.toLowerCase() === '/chat-reset') {
    clearChannelChatHistory(guildId, 'sandbox-general');
    res.json({
      result: { replyText: 'okie beh fresh start na memory q d2 sa sandbox~' },
      runtime: getOrCreateRuntime(guildId),
    });
    return;
  }

  if (trimmed.toLowerCase().startsWith('/chat ')) {
    const prompt = trimmed.slice(6).trim();
    if (!prompt) {
      res.json({ result: { error: 'Type a message after /chat to talk to the bot.' }, runtime: getOrCreateRuntime(guildId) });
      return;
    }
    if (!config.aiChat?.enabled) {
      res.json({ result: { error: 'AI chat is currently disabled in this server.' }, runtime: getOrCreateRuntime(guildId) });
      return;
    }
    try {
      const reply = await generateBotChatReply({
        guildId,
        guildName: config.guildName,
        channelId: 'sandbox-general',
        username,
        userMessage: prompt,
      });
      res.json({
        result: { replyText: reply },
        runtime: getOrCreateRuntime(guildId),
      });
    } catch (err) {
      res.json({
        result: { error: err instanceof Error ? err.message : 'Failed to generate AI chat reply.' },
        runtime: getOrCreateRuntime(guildId),
      });
    }
    return;
  }

  const result = simulateOrRunTextCommand(input, {
    guildId,
    guildName: config.guildName,
    memberCount: 128,
    channelId: 'sandbox-general',
    channelName: 'bot-commands',
    userId: `sandbox-${username.toLowerCase().replace(/[^a-z0-9]/g, '') || 'user'}`,
    username,
    isModerator,
    isBooster,
  });

  res.json({
    result,
    runtime: getOrCreateRuntime(guildId),
  });
});

app.post('/api/bot/cases/:guildId/:caseId/clear', requireAdmin, (req: Request, res: Response) => {
  const guildId = String(req.params.guildId || 'default');
  const caseId = String(req.params.caseId || '');
  const runtime = getOrCreateRuntime(guildId);
  const found = runtime.cases.find((c) => c.id === caseId);
  if (!found) {
    res.status(404).json({ error: 'Case not found.' });
    return;
  }
  found.active = false;
  saveStore();
  res.json({ cases: runtime.cases });
});

app.post('/api/bot/custom-roles/:guildId', requireAdmin, async (req: Request, res: Response) => {
  const guildId = String(req.params.guildId || '').replace(/[^a-zA-Z0-9_-]/g, '');
  const targetInput = typeof req.body?.targetInput === 'string' ? req.body.targetInput : '';
  const roleName = typeof req.body?.roleName === 'string' ? req.body.roleName : '';
  const color = typeof req.body?.color === 'string' ? req.body.color : '';

  const result = await createOrUpdateCustomRoleForMember(guildId, {
    targetInput,
    roleName,
    color,
  });
  if (!result.ok) {
    res.status(400).json({ error: result.error || 'Failed to create custom role.' });
    return;
  }
  res.json({ ok: true, message: result.message });
});

app.delete('/api/bot/custom-roles/:guildId/:ownerId', requireAdmin, async (req: Request, res: Response) => {
  const guildId = String(req.params.guildId || '').replace(/[^a-zA-Z0-9_-]/g, '');
  const ownerId = String(req.params.ownerId || '').replace(/[^a-zA-Z0-9_-]/g, '');
  const result = await deleteCustomRoleForMember(guildId, ownerId);
  if (!result.ok) {
    res.status(400).json({ error: result.error || 'Failed to delete custom role.' });
    return;
  }
  res.json({ ok: true });
});

app.post('/api/bot/reconnect', requireAdmin, async (_req: Request, res: Response) => {
  const status = await restartDiscordBot();
  res.json({ status });
});

async function startServer(): Promise<void> {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.resolve(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`VelvetBot server running on http://0.0.0.0:${PORT}`);
    void startDiscordBot();
  });
}

process.on('unhandledRejection', (err) => {
  console.error('Unhandled promise rejection:', err);
});

process.on('uncaughtException', (err) => {
  console.error('Uncaught exception:', err);
});

void startServer();
