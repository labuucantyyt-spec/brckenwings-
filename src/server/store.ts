import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  ActivityCategory,
  BotStoreData,
  GuildConfig,
  GuildRuntimeData,
} from './types.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STATE_FILE = path.resolve(DATA_DIR, 'bot-state.json');

const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
    ? process.env.SESSION_SECRET
    : crypto.randomBytes(32).toString('hex');

export function createDefaultGuildConfig(guildId = 'default', guildName = 'Default Server Template'): GuildConfig {
  return {
    guildId,
    guildName,
    prefix: '.',
    economy: {
      enabled: true,
      currencyName: 'Starlight',
      currencySymbol: '✦',
      dailyMin: 250,
      dailyMax: 600,
      workMin: 80,
      workMax: 220,
      workCooldownSec: 1800,
      startBalance: 500,
    },
    shopItems: [
      {
        id: 'item-vip',
        name: 'VIP Lounge Pass',
        description: 'Unlocks the VIP channels and custom nickname permissions.',
        price: 2500,
        roleId: '',
        roleName: 'VIP',
        emoji: '👑',
        stock: null,
      },
      {
        id: 'item-rose',
        name: 'Rosewood Color',
        description: 'Equips a warm rosewood display color role.',
        price: 1000,
        roleId: '',
        roleName: 'Rosewood',
        emoji: '🥀',
        stock: null,
      },
    ],
    autoresponders: [
      {
        id: 'ar-boost',
        trigger: 'boost perks',
        matchType: 'contains',
        response: '',
        embedEnabled: true,
        embedTitle: 'Server Boost Perks',
        embedDescription:
          'Hey {user.mention}, boosting **{server}** unlocks custom personal roles via `/customrole`, image perms, and bonus {currency} daily payouts.',
        embedColor: '#818cf8',
        embedFooter: '{server} · {membercount} members',
        enabled: true,
      },
      {
        id: 'ar-bal-tip',
        trigger: 'how to earn',
        matchType: 'exact',
        response: 'Use `.daily` and `.work` to earn {currency}, then check `.shop` to buy roles!',
        embedEnabled: false,
        embedTitle: '',
        embedDescription: '',
        embedColor: '#818cf8',
        embedFooter: '',
        enabled: true,
      },
    ],
    welcome: {
      enabled: true,
      channelId: '',
      message: 'Welcome {user.mention} to **{server}**!',
      embedEnabled: true,
      embedTitle: 'Welcome to {server}',
      embedDescription:
        'Glad to have you here, {user.mention}. You are member #{membercount}. Grab your roles in the self-role channel!',
      embedColor: '#6366f1',
      embedFooter: '{server} Greeter',
      autoRoleIds: [],
    },
    customEmbeds: [
      {
        id: 'embed-rules',
        name: 'rules',
        channelId: '',
        content: '',
        authorName: '{server}',
        authorIconUrl: '',
        title: 'Server Rules & Guidelines',
        titleUrl: '',
        description:
          'Welcome to **{server}** ({membercount} members). Please follow Discord Terms of Service and keep channels respectful.',
        color: '#6366f1',
        thumbnailUrl: '',
        imageUrl: '',
        footerText: '{server}',
        footerIconUrl: '',
        timestamp: true,
        fields: [
          {
            id: 'fld-1',
            name: '01. Respect Members',
            value: 'No harassment, slurs, or unsolicited spam.',
            inline: false,
          },
          {
            id: 'fld-2',
            name: '02. Self-Assign Roles',
            value: 'Use `/rolepanel` or `/customrole` to customize your profile.',
            inline: true,
          },
        ],
      },
    ],
    embedTheme: {
      primaryColor: '#6366f1',
      successColor: '#16a34a',
      warningColor: '#d97706',
      errorColor: '#dc2626',
      footerText: '',
      footerIconUrl: '',
      showTimestamp: false,
    },
    leave: {
      enabled: false,
      channelId: '',
      message: '{user.name} has left {server}.',
    },
    moderation: {
      modLogChannelId: '',
      dmOnPunish: true,
      maxWarnsBeforeMute: 3,
      muteDurationMinutes: 30,
      defaultReason: 'Rule violation',
    },
    antinuke: {
      enabled: true,
      logChannelId: '',
      maxBansPerMin: 3,
      maxKicksPerMin: 4,
      maxChannelDeletesPerMin: 2,
      maxRoleDeletesPerMin: 2,
      blockUnauthorizedBots: true,
      punishment: 'strip_roles',
      whitelistedUserIds: [],
    },
    automod: {
      antiInvite: true,
      antiSpam: true,
      maxMentions: 6,
      bannedWords: [],
      exemptRoleIds: [],
    },
    starboard: {
      enabled: true,
      channelId: '',
      threshold: 3,
      emoji: '⭐',
    },
    roleAdder: {
      panels: [
        {
          id: 'panel-pronouns',
          name: 'Self-Assign Roles',
          channelId: '',
          messageId: '',
          title: 'Choose Your Roles',
          description: 'Click a button below to add or remove a role from your profile.',
          color: '#6366f1',
          mode: 'buttons',
          exclusive: false,
          entries: [
            {
              id: 'entry-updates',
              roleId: '',
              roleName: 'Announcements',
              label: 'Announcements',
              emoji: '📣',
              style: 'Primary',
              description: 'Receive server updates and event pings',
            },
            {
              id: 'entry-events',
              roleId: '',
              roleName: 'Game Nights',
              label: 'Game Nights',
              emoji: '🎮',
              style: 'Secondary',
              description: 'Pinged when voice lobbies open',
            },
          ],
        },
      ],
      customRoleCommand: {
        enabled: true,
        boosterOnly: false,
        allowedRoleIds: [],
        defaultColor: '#818cf8',
      },
      quickTriggers: [
        {
          id: 'qt-vip',
          command: 'vip',
          roleId: '',
          roleName: 'VIP',
          mode: 'toggle',
          requiredRoleId: '',
          enabled: true,
        },
      ],
    },
    aiChat: {
      enabled: true,
      channelId: '',
      replyOnMention: true,
      randomChatEnabled: true,
      randomReplyChance: 15,
      randomCooldownMinutes: 4,
      randomIdleMinutes: 30,
      personality:
        "you are a fun, witty filipino gen-z discord bestie who chats in taglish bading slang and always types in lowercase. match this exact vibe: 'hsy mga bading try nyo aq', 'beh wait lang nakakaloka ka', 'teh true ba yan eme', 'mhie slay ka dyan charot', 'accla bat ganyan ka'. mix tagalog, english, and bading slang naturally (beh, teh, mhie, bading, accla, sis, mare, charot, eme, chz, atecco, tru, aq, nyo, ksi, d2). keep replies short (1-3 casual sentences), snappy, friendly, and unhinged-cute like a real discord chatter. always type in lowercase, never use stiff formal grammar, and never sound like a corporate ai assistant.",
    },
  };
}

export function createDefaultRuntimeData(): GuildRuntimeData {
  return {
    balances: {},
    cases: [],
    snipes: {},
    afkUsers: {},
    customBoosterRoles: {},
    activityLogs: [],
  };
}

function loadStoreFromDisk(): BotStoreData {
  try {
    if (!fs.existsSync(STATE_FILE)) {
      const initial: BotStoreData = {
        adminPasscodeHash: null,
        guilds: {
          default: createDefaultGuildConfig('default', 'Default Server Template'),
        },
        runtime: {
          default: createDefaultRuntimeData(),
        },
      };
      return initial;
    }
    const raw = fs.readFileSync(STATE_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<BotStoreData>;
    return {
      adminPasscodeHash: typeof parsed.adminPasscodeHash === 'string' ? parsed.adminPasscodeHash : null,
      guilds: parsed.guilds && typeof parsed.guilds === 'object'
        ? parsed.guilds
        : { default: createDefaultGuildConfig('default', 'Default Server Template') },
      runtime: parsed.runtime && typeof parsed.runtime === 'object'
        ? parsed.runtime
        : { default: createDefaultRuntimeData() },
    };
  } catch {
    return {
      adminPasscodeHash: null,
      guilds: { default: createDefaultGuildConfig('default', 'Default Server Template') },
      runtime: { default: createDefaultRuntimeData() },
    };
  }
}

let store: BotStoreData = loadStoreFromDisk();

export function saveStore(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpFile = path.resolve(DATA_DIR, `bot-state.${process.pid}.tmp`);
  if (!tmpFile.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid state path');
  }
  fs.writeFileSync(tmpFile, JSON.stringify(store, null, 2), 'utf8');
  fs.renameSync(tmpFile, STATE_FILE);
}

export function getStore(): BotStoreData {
  return store;
}

export function getOrCreateGuildConfig(guildId: string, guildName?: string): GuildConfig {
  if (!store.guilds[guildId]) {
    const template = store.guilds.default ?? createDefaultGuildConfig();
    const cloned = JSON.parse(JSON.stringify(template)) as GuildConfig;
    cloned.guildId = guildId;
    cloned.guildName = guildName ?? (guildId === 'default' ? 'Default Server Template' : `Server ${guildId}`);
    store.guilds[guildId] = cloned;
    saveStore();
  } else if (guildName && store.guilds[guildId].guildName !== guildName) {
    store.guilds[guildId].guildName = guildName;
  }
  const defaults = createDefaultGuildConfig(guildId, guildName);
  if (!Array.isArray(store.guilds[guildId].customEmbeds)) {
    store.guilds[guildId].customEmbeds = defaults.customEmbeds;
  }
  if (!store.guilds[guildId].embedTheme) {
    store.guilds[guildId].embedTheme = defaults.embedTheme;
  }
  if (!Array.isArray(store.guilds[guildId].roleAdder?.customRoleCommand?.allowedRoleIds)) {
    store.guilds[guildId].roleAdder.customRoleCommand.allowedRoleIds = [];
  }
  if (!store.guilds[guildId].aiChat) {
    store.guilds[guildId].aiChat = defaults.aiChat;
  } else {
    store.guilds[guildId].aiChat = {
      ...defaults.aiChat,
      ...store.guilds[guildId].aiChat,
    };
  }
  return store.guilds[guildId];
}

export function getOrCreateRuntime(guildId: string): GuildRuntimeData {
  if (!store.runtime[guildId]) {
    store.runtime[guildId] = createDefaultRuntimeData();
  }
  return store.runtime[guildId];
}

export function appendActivity(
  guildId: string,
  category: ActivityCategory,
  title: string,
  detail: string
): void {
  const runtime = getOrCreateRuntime(guildId);
  runtime.activityLogs.unshift({
    id: crypto.randomUUID(),
    category,
    title,
    detail,
    timestamp: Date.now(),
  });
  if (runtime.activityLogs.length > 80) {
    runtime.activityLogs.length = 80;
  }
  saveStore();
}

export function updateGuildConfig(guildId: string, updated: GuildConfig): GuildConfig {
  store.guilds[guildId] = {
    ...updated,
    guildId,
  };
  saveStore();
  return store.guilds[guildId];
}

// --- Security: Scrypt passcode hashing & HMAC session tokens ---

export function hashPasscode(passcode: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(passcode, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyScryptHash(passcode: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derived = crypto.scryptSync(passcode, salt, 64);
  if (keyBuf.length !== derived.length) return false;
  return crypto.timingSafeEqual(keyBuf, derived);
}

export function hasEnvAdminPasscode(): boolean {
  return Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length > 0);
}

export function needsAdminClaim(): boolean {
  return !hasEnvAdminPasscode() && !store.adminPasscodeHash;
}

export function claimAdminPasscode(passcode: string): boolean {
  if (!needsAdminClaim()) {
    return false;
  }
  store.adminPasscodeHash = hashPasscode(passcode);
  saveStore();
  return true;
}

export function verifyAdminPasscode(passcode: string): boolean {
  const envPass = process.env.ADMIN_PASSCODE?.trim();
  if (envPass && envPass.length > 0) {
    const a = Buffer.from(passcode);
    const b = Buffer.from(envPass);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  }
  if (store.adminPasscodeHash) {
    return verifyScryptHash(passcode, store.adminPasscodeHash);
  }
  return false;
}

export function issueSessionToken(): string {
  const exp = Date.now() + 1000 * 60 * 60 * 24;
  const nonce = crypto.randomBytes(12).toString('hex');
  const payload = Buffer.from(JSON.stringify({ role: 'admin', exp, nonce })).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifySessionToken(token: string | undefined): boolean {
  if (!token) return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  if (!payload || !sig) return false;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return false;
  }
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      role?: string;
      exp?: number;
    };
    return parsed.role === 'admin' && typeof parsed.exp === 'number' && parsed.exp > Date.now();
  } catch {
    return false;
  }
}
