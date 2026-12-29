import crypto from 'node:crypto';
import {
  appendActivity,
  getOrCreateGuildConfig,
  getOrCreateRuntime,
  saveStore,
} from './store.ts';
import type {
  EconomyAccount,
  GuildConfig,
  ModCase,
  SandboxResult,
} from './types.ts';

export interface CommandContext {
  guildId: string;
  guildName: string;
  memberCount: number;
  channelId: string;
  channelName: string;
  userId: string;
  username: string;
  isModerator: boolean;
  isBooster: boolean;
  memberRoleIds?: string[];
}

export function getOrCreateBalance(
  guildId: string,
  userId: string,
  username: string,
  config: GuildConfig
): EconomyAccount {
  const runtime = getOrCreateRuntime(guildId);
  if (!runtime.balances[userId]) {
    runtime.balances[userId] = {
      userId,
      username,
      wallet: config.economy.startBalance,
      bank: 0,
      lastDaily: 0,
      lastWork: 0,
      inventory: [],
    };
    saveStore();
  } else if (username && runtime.balances[userId].username !== username) {
    runtime.balances[userId].username = username;
  }
  return runtime.balances[userId];
}

export function interpolateVariables(
  template: string,
  ctx: CommandContext,
  config: GuildConfig,
  account?: EconomyAccount
): string {
  const bal = account ? account.wallet : config.economy.startBalance;
  const currency = `${config.economy.currencySymbol} ${config.economy.currencyName}`;
  return template
    .replace(/\{user\.mention\}/gi, `<@${ctx.userId}>`)
    .replace(/\{user\.name\}/gi, ctx.username)
    .replace(/\{user\}/gi, ctx.username)
    .replace(/\{server\}/gi, ctx.guildName)
    .replace(/\{membercount\}/gi, String(ctx.memberCount))
    .replace(/\{balance\}/gi, bal.toLocaleString('en-US'))
    .replace(/\{currency\}/gi, currency);
}

export function checkAutoModContent(
  content: string,
  config: GuildConfig
): { violated: boolean; reason: string } {
  if (config.automod.antiInvite) {
    const invitePattern = /(discord\.gg\/|discord\.com\/invite\/|discordapp\.com\/invite\/)[a-z0-9-]+/i;
    if (invitePattern.test(content)) {
      return { violated: true, reason: 'Unauthorized Discord invite link (AutoMod)' };
    }
  }
  const lower = content.toLowerCase();
  for (const word of config.automod.bannedWords) {
    const cleaned = word.trim().toLowerCase();
    if (cleaned && lower.includes(cleaned)) {
      return { violated: true, reason: `Blocked phrase detected (${cleaned})` };
    }
  }
  return { violated: false, reason: '' };
}

export function sanitizeHttpUrl(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    return undefined;
  }
  return undefined;
}

export function matchAutoresponder(
  content: string,
  ctx: CommandContext,
  config: GuildConfig
): SandboxResult | null {
  const lower = content.trim().toLowerCase();
  if (!lower) return null;

  for (const ar of config.autoresponders) {
    if (!ar.enabled || !ar.trigger.trim()) continue;
    const trig = ar.trigger.trim().toLowerCase();
    let matched = false;
    if (ar.matchType === 'exact') matched = lower === trig;
    else if (ar.matchType === 'startsWith') matched = lower.startsWith(trig);
    else matched = lower.includes(trig);

    if (matched) {
      const account = getOrCreateBalance(ctx.guildId, ctx.userId, ctx.username, config);
      if (ar.embedEnabled) {
        return {
          replyText: ar.response ? interpolateVariables(ar.response, ctx, config, account) : undefined,
          embed: {
            authorName: ar.embedAuthorName ? interpolateVariables(ar.embedAuthorName, ctx, config, account) : undefined,
            authorIconUrl: sanitizeHttpUrl(ar.embedAuthorIconUrl),
            title: interpolateVariables(ar.embedTitle, ctx, config, account),
            titleUrl: sanitizeHttpUrl(ar.embedTitleUrl),
            description: interpolateVariables(ar.embedDescription, ctx, config, account),
            color: ar.embedColor || config.embedTheme?.primaryColor || '#6366f1',
            thumbnailUrl: sanitizeHttpUrl(ar.embedThumbnailUrl),
            imageUrl: sanitizeHttpUrl(ar.embedImageUrl),
            footer: ar.embedFooter ? interpolateVariables(ar.embedFooter, ctx, config, account) : undefined,
            footerIconUrl: sanitizeHttpUrl(ar.embedFooterIconUrl),
            timestamp: Boolean(ar.embedTimestamp),
          },
        };
      }
      return {
        replyText: interpolateVariables(ar.response || 'Autoresponder triggered.', ctx, config, account),
      };
    }
  }
  return null;
}

export function recordModCase(
  guildId: string,
  type: ModCase['type'],
  userId: string,
  username: string,
  moderatorId: string,
  moderatorName: string,
  reason: string
): ModCase {
  const runtime = getOrCreateRuntime(guildId);
  const nextNumber = runtime.cases.length > 0 ? runtime.cases[0].caseNumber + 1 : 1;
  const entry: ModCase = {
    id: crypto.randomUUID(),
    caseNumber: nextNumber,
    type,
    userId,
    username,
    moderatorId,
    moderatorName,
    reason,
    timestamp: Date.now(),
    active: true,
  };
  runtime.cases.unshift(entry);
  if (runtime.cases.length > 200) {
    runtime.cases.length = 200;
  }
  saveStore();
  return entry;
}

function randomInt(min: number, max: number): number {
  const lo = Math.min(min, max);
  const hi = Math.max(min, max);
  return Math.floor(Math.random() * (hi - lo + 1)) + lo;
}

export function simulateOrRunTextCommand(
  rawInput: string,
  ctx: CommandContext
): SandboxResult {
  const config = getOrCreateGuildConfig(ctx.guildId, ctx.guildName);
  const runtime = getOrCreateRuntime(ctx.guildId);
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { error: 'Enter a command or message to test.' };
  }

  // 1. AutoMod check
  const autoModCheck = checkAutoModContent(trimmed, config);
  if (autoModCheck.violated && !ctx.isModerator) {
    appendActivity(ctx.guildId, 'bleed', 'AutoMod Blocked Message', `${ctx.username}: ${autoModCheck.reason}`);
    return {
      embed: {
        title: 'AutoMod Action',
        description: `Message from **${ctx.username}** removed.\nReason: ${autoModCheck.reason}`,
        color: '#dc2626',
      },
    };
  }

  const prefix = config.prefix || '.';
  const matchedPrefix = trimmed.startsWith('/') ? '/' : trimmed.startsWith(prefix) ? prefix : null;
  if (!matchedPrefix) {
    // Try autoresponder match
    const arMatch = matchAutoresponder(trimmed, ctx, config);
    if (arMatch) {
      appendActivity(ctx.guildId, 'mimu', 'Autoresponder Fired', `Matched "${trimmed.slice(0, 32)}" for ${ctx.username}`);
      return arMatch;
    }
    return {
      replyText: `No slash command or autoresponder matched. Try \`/help\`, \`/daily\`, \`/shop\`, or \`boost perks\`.`,
    };
  }

  const body = trimmed.slice(matchedPrefix.length).trim();
  const parts = body.split(/\s+/);
  const cmd = (parts[0] ?? '').toLowerCase();
  const args = parts.slice(1);
  const sym = config.economy.currencySymbol;
  const cname = config.economy.currencyName;

  // --- Quick Role Triggers (Custom Role Adder) ---
  const quickTrigger = config.roleAdder.quickTriggers.find(
    (qt) => qt.enabled && qt.command.toLowerCase() === cmd
  );
  if (quickTrigger) {
    const targetName = args[0] ? args[0].replace(/[<@!>]/g, '') : ctx.username;
    appendActivity(
      ctx.guildId,
      'roles',
      'Quick Role Trigger',
      `${ctx.username} ran /${cmd} (${quickTrigger.mode} @${quickTrigger.roleName}) on ${targetName}`
    );
    return {
      embed: {
        title: 'Custom Role Adder',
        description: `Applied **${quickTrigger.mode}** on role **${quickTrigger.roleName}** for **${targetName}**.`,
        color: '#6366f1',
      },
      assignedRoles: [quickTrigger.roleName],
    };
  }

  // --- Help ---
  if (cmd === 'help' || cmd === 'cmds') {
    return {
      embed: {
        title: `${config.guildName} · Slash Commands`,
        description: 'All economy, autoresponder, moderation, protection, role, and embed features are available as `/` slash commands.',
        color: '#6366f1',
        fields: [
          {
            name: 'Chat, Economy & Autoresponders',
            value: '`/chat`, `/chat-reset`, `/bal`, `/daily`, `/work`, `/shop`, `/buy`, `/inv`, `/pay`, `/slots`, `/rich`, `/autoresponder create`, `/autoresponder list`, `/autoresponder delete`, `/autoresponder run`',
          },
          {
            name: 'Moderation & Utility',
            value: '`/warn`, `/warnings`, `/clearwarns`, `/kick`, `/ban`, `/mute`, `/unmute`, `/purge`, `/snipe`, `/afk`, `/userinfo`, `/serverinfo`',
          },
          {
            name: 'Server Protection',
            value: '`/antinuke`, `/whitelist`, Starboard & Audit-Log Antinuke',
          },
          {
            name: 'Roles & Embeds',
            value: '`/rolepanel`, `/roleadd`, `/roleremove`, `/quickrole`, `/customrole`, `/customrole-delete`, `/customrole-access`, `/embed`',
          },
        ],
      },
    };
  }

  // --- Mimu Economy ---
  if (cmd === 'bal' || cmd === 'balance') {
    const acc = getOrCreateBalance(ctx.guildId, ctx.userId, ctx.username, config);
    return {
      embed: {
        title: `${acc.username}'s Balance`,
        description: `**Wallet:** ${sym} ${acc.wallet.toLocaleString('en-US')} ${cname}\n**Bank:** ${sym} ${acc.bank.toLocaleString('en-US')} ${cname}`,
        color: '#818cf8',
      },
    };
  }

  if (cmd === 'daily') {
    if (!config.economy.enabled) return { error: 'Economy module is disabled.' };
    const acc = getOrCreateBalance(ctx.guildId, ctx.userId, ctx.username, config);
    const now = Date.now();
    const cooldownMs = 24 * 60 * 60 * 1000;
    if (now - acc.lastDaily < cooldownMs) {
      const hrs = Math.ceil((cooldownMs - (now - acc.lastDaily)) / 3600000);
      return { replyText: `You already claimed your daily ${cname}. Come back in **${hrs}h**.` };
    }
    const reward = randomInt(config.economy.dailyMin, config.economy.dailyMax);
    acc.wallet += reward;
    acc.lastDaily = now;
    saveStore();
    appendActivity(ctx.guildId, 'mimu', 'Daily Claimed', `${ctx.username} claimed ${sym} ${reward}`);
    return {
      embed: {
        title: 'Daily Reward Claimed',
        description: `You received **${sym} ${reward.toLocaleString('en-US')} ${cname}**.\nNew balance: **${sym} ${acc.wallet.toLocaleString('en-US')}**`,
        color: '#16a34a',
      },
    };
  }

  if (cmd === 'work') {
    if (!config.economy.enabled) return { error: 'Economy module is disabled.' };
    const acc = getOrCreateBalance(ctx.guildId, ctx.userId, ctx.username, config);
    const now = Date.now();
    const cooldownMs = config.economy.workCooldownSec * 1000;
    if (now - acc.lastWork < cooldownMs) {
      const mins = Math.ceil((cooldownMs - (now - acc.lastWork)) / 60000);
      return { replyText: `Take a short break — you can work again in **${mins}m**.` };
    }
    const jobs = [
      'curated a server aesthetic layout',
      'moderated late-night voice chat',
      'designed custom role icons',
      'organized the community starboard',
    ];
    const job = jobs[randomInt(0, jobs.length - 1)];
    const reward = randomInt(config.economy.workMin, config.economy.workMax);
    acc.wallet += reward;
    acc.lastWork = now;
    saveStore();
    appendActivity(ctx.guildId, 'mimu', 'Work Shift', `${ctx.username} earned ${sym} ${reward}`);
    return {
      embed: {
        title: 'Shift Complete',
        description: `You ${job} and earned **${sym} ${reward.toLocaleString('en-US')} ${cname}**!`,
        color: '#6366f1',
      },
    };
  }

  if (cmd === 'shop') {
    if (config.shopItems.length === 0) {
      return { replyText: 'The shop has no items configured yet.' };
    }
    return {
      embed: {
        title: `${config.guildName} Shop`,
        description: `Use \`${prefix}buy <item name>\` to purchase with ${sym} ${cname}.`,
        color: '#818cf8',
        fields: config.shopItems.map((item) => ({
          name: `${item.emoji} ${item.name} — ${sym} ${item.price.toLocaleString('en-US')}`,
          value: `${item.description}${item.roleName ? ` (Grants role: **${item.roleName}**)` : ''}`,
        })),
      },
    };
  }

  if (cmd === 'buy') {
    const query = args.join(' ').toLowerCase();
    if (!query) return { error: `Specify an item name: \`${prefix}buy <item>\`` };
    const item = config.shopItems.find((i) => i.name.toLowerCase().includes(query));
    if (!item) return { error: `No shop item matched "${args.join(' ')}".` };
    const acc = getOrCreateBalance(ctx.guildId, ctx.userId, ctx.username, config);
    if (acc.wallet < item.price) {
      return { error: `You need ${sym} ${item.price.toLocaleString('en-US')} ${cname} (you have ${sym} ${acc.wallet.toLocaleString('en-US')}).` };
    }
    acc.wallet -= item.price;
    acc.inventory.push(item.name);
    saveStore();
    appendActivity(ctx.guildId, 'mimu', 'Shop Purchase', `${ctx.username} bought ${item.name}`);
    return {
      embed: {
        title: 'Purchase Successful',
        description: `Bought **${item.emoji} ${item.name}** for **${sym} ${item.price.toLocaleString('en-US')} ${cname}**!${item.roleName ? `\nAssigned role: **${item.roleName}**` : ''}`,
        color: '#16a34a',
      },
      assignedRoles: item.roleName ? [item.roleName] : undefined,
    };
  }

  if (cmd === 'inv' || cmd === 'inventory') {
    const acc = getOrCreateBalance(ctx.guildId, ctx.userId, ctx.username, config);
    return {
      embed: {
        title: `${acc.username}'s Inventory`,
        description: acc.inventory.length > 0 ? acc.inventory.map((i) => `• ${i}`).join('\n') : 'Your inventory is empty.',
        color: '#6366f1',
      },
    };
  }

  if (cmd === 'slots') {
    const amt = Number.parseInt(args[0] ?? '50', 10);
    if (!Number.isFinite(amt) || amt <= 0) return { error: 'Enter a valid bet amount.' };
    const acc = getOrCreateBalance(ctx.guildId, ctx.userId, ctx.username, config);
    if (acc.wallet < amt) return { error: 'Insufficient wallet balance.' };
    const reels = ['🍒', '💎', '🌙', '✦', '🔔'];
    const r1 = reels[randomInt(0, reels.length - 1)];
    const r2 = reels[randomInt(0, reels.length - 1)];
    const r3 = reels[randomInt(0, reels.length - 1)];
    let net = -amt;
    let outcome = 'Better luck next spin.';
    if (r1 === r2 && r2 === r3) {
      net = amt * 4;
      outcome = `Jackpot! Won **${sym} ${net.toLocaleString('en-US')} ${cname}**!`;
    } else if (r1 === r2 || r2 === r3 || r1 === r3) {
      net = Math.floor(amt * 0.5);
      outcome = `Two matched! Won **${sym} ${net.toLocaleString('en-US')} ${cname}**!`;
    }
    acc.wallet += net;
    saveStore();
    return {
      embed: {
        title: 'Slots',
        description: `**[ ${r1} | ${r2} | ${r3} ]**\n${outcome}\nBalance: **${sym} ${acc.wallet.toLocaleString('en-US')}**`,
        color: net >= 0 ? '#16a34a' : '#d97706',
      },
    };
  }

  if (cmd === 'rich' || cmd === 'lb' || cmd === 'leaderboard') {
    const list = Object.values(runtime.balances)
      .sort((a, b) => b.wallet + b.bank - (a.wallet + a.bank))
      .slice(0, 10);
    return {
      embed: {
        title: `${config.guildName} Richest Members`,
        description:
          list.length > 0
            ? list
                .map((u, idx) => `**${idx + 1}.** ${u.username} — ${sym} ${(u.wallet + u.bank).toLocaleString('en-US')}`)
                .join('\n')
            : 'No economy balances recorded yet.',
        color: '#818cf8',
      },
    };
  }

  // --- Greed Moderation & Snipe ---
  if (cmd === 'warn') {
    if (!ctx.isModerator) return { error: 'Moderator permissions required.' };
    const target = args[0]?.replace(/[<@!>]/g, '') || 'Member';
    const reason = args.slice(1).join(' ') || config.moderation.defaultReason;
    const modCase = recordModCase(ctx.guildId, 'warn', target, target, ctx.userId, ctx.username, reason);
    const activeWarns = runtime.cases.filter((c) => c.userId === target && c.type === 'warn' && c.active).length;
    appendActivity(ctx.guildId, 'greed', `Warn Case #${modCase.caseNumber}`, `${target} warned by ${ctx.username}: ${reason}`);
    return {
      embed: {
        title: `Case #${modCase.caseNumber} · Warning Issued`,
        description: `**Target:** ${target}\n**Reason:** ${reason}\n**Active Warnings:** ${activeWarns}/${config.moderation.maxWarnsBeforeMute}`,
        color: '#d97706',
      },
    };
  }

  if (cmd === 'warnings' || cmd === 'warns') {
    const target = args[0]?.replace(/[<@!>]/g, '') || ctx.username;
    const list = runtime.cases.filter((c) => c.userId === target && c.type === 'warn' && c.active);
    return {
      embed: {
        title: `Warnings for ${target}`,
        description:
          list.length > 0
            ? list.map((c) => `**#${c.caseNumber}** · ${c.reason} *(by ${c.moderatorName})*`).join('\n')
            : 'Clean record — zero active warnings.',
        color: '#6366f1',
      },
    };
  }

  if (cmd === 'clearwarns') {
    if (!ctx.isModerator) return { error: 'Moderator permissions required.' };
    const target = args[0]?.replace(/[<@!>]/g, '') || '';
    if (!target) return { error: 'Specify a user to clear warnings for.' };
    let cleared = 0;
    for (const c of runtime.cases) {
      if (c.userId === target && c.type === 'warn' && c.active) {
        c.active = false;
        cleared++;
      }
    }
    saveStore();
    appendActivity(ctx.guildId, 'greed', 'Warnings Cleared', `${ctx.username} cleared ${cleared} warnings for ${target}`);
    return { replyText: `Cleared **${cleared}** active warning(s) for **${target}**.` };
  }

  if (cmd === 'pay') {
    const target = args[0]?.replace(/[<@!>]/g, '');
    const amount = Number.parseInt(args[1] ?? '0', 10);
    if (!target || !Number.isFinite(amount) || amount <= 0) {
      return { error: 'Usage: `/pay <user> <amount>`' };
    }
    const sender = getOrCreateBalance(ctx.guildId, ctx.userId, ctx.username, config);
    if (sender.wallet < amount) {
      return { error: `Insufficient balance (${sym} ${sender.wallet.toLocaleString('en-US')}).` };
    }
    const receiver = getOrCreateBalance(ctx.guildId, `sim-${target.toLowerCase()}`, target, config);
    sender.wallet -= amount;
    receiver.wallet += amount;
    saveStore();
    appendActivity(ctx.guildId, 'mimu', 'Currency Transfer', `${ctx.username} sent ${sym} ${amount} to ${target}`);
    return {
      embed: {
        title: 'Payment Sent',
        description: `Sent **${sym} ${amount.toLocaleString('en-US')} ${cname}** to **${target}**.`,
        color: '#16a34a',
      },
    };
  }

  if (cmd === 'autoresponder' || cmd === 'ar') {
    const sub = (args[0] ?? '').toLowerCase();
    if (sub === 'list') {
      return {
        embed: {
          title: 'Configured Autoresponders',
          description:
            config.autoresponders.length > 0
              ? config.autoresponders
                  .map((a) => `• \`${a.trigger}\` (${a.matchType}, ${a.embedEnabled ? 'embed' : 'text'}${a.enabled ? '' : ', paused'})`)
                  .join('\n')
              : 'No autoresponders configured yet.',
          color: config.embedTheme?.primaryColor || '#6366f1',
        },
      };
    }
    if (sub === 'create') {
      if (!ctx.isModerator) return { error: 'Moderator permissions required.' };
      const rest = args.slice(1).join(' ');
      const splitIdx = rest.indexOf('|');
      const trig = (splitIdx >= 0 ? rest.slice(0, splitIdx) : args[1] ?? '').trim();
      const resp = (splitIdx >= 0 ? rest.slice(splitIdx + 1) : args.slice(2).join(' ')).trim();
      if (!trig || !resp) {
        return { error: 'Usage: `/autoresponder create <trigger> | <response>`' };
      }
      const existingIdx = config.autoresponders.findIndex((a) => a.trigger.toLowerCase() === trig.toLowerCase());
      const entry = {
        id: existingIdx >= 0 ? config.autoresponders[existingIdx].id : `ar-${Date.now()}`,
        trigger: trig,
        matchType: 'contains' as const,
        response: resp,
        embedEnabled: false,
        embedTitle: '',
        embedDescription: resp,
        embedColor: config.embedTheme?.primaryColor || '#6366f1',
        embedFooter: '',
        enabled: true,
      };
      if (existingIdx >= 0) config.autoresponders[existingIdx] = entry;
      else config.autoresponders.push(entry);
      saveStore();
      return {
        embed: {
          title: 'Autoresponder Saved',
          description: `Trigger: \`${trig}\`\nResponse: ${resp}`,
          color: config.embedTheme?.successColor || '#16a34a',
        },
      };
    }
    if (sub === 'delete') {
      if (!ctx.isModerator) return { error: 'Moderator permissions required.' };
      const trig = args.slice(1).join(' ').trim().toLowerCase();
      if (!trig) return { error: 'Specify a trigger phrase to delete.' };
      const before = config.autoresponders.length;
      config.autoresponders = config.autoresponders.filter((a) => a.trigger.toLowerCase() !== trig);
      if (config.autoresponders.length === before) {
        return { error: `No autoresponder found matching "${trig}".` };
      }
      saveStore();
      return { replyText: `Deleted autoresponder \`${trig}\`.` };
    }
    const phrase = (sub === 'run' ? args.slice(1) : args).join(' ').trim();
    if (!phrase) return { error: 'Provide a trigger phrase to run.' };
    const match = matchAutoresponder(phrase, ctx, config);
    if (!match) return { error: `No autoresponder matched "${phrase}".` };
    return match;
  }

  if (cmd === 'snipe') {
    const snipe = runtime.snipes[ctx.channelId];
    if (!snipe) {
      return { replyText: 'There is nothing to snipe in this channel.' };
    }
    return {
      embed: {
        title: `Sniped Message in #${snipe.channelName}`,
        description: snipe.content || '(attachment only)',
        color: '#818cf8',
        footer: `Author: ${snipe.authorTag} · Deleted ${new Date(snipe.deletedAt).toLocaleTimeString()}`,
      },
    };
  }

  if (cmd === 'afk') {
    const reason = args.join(' ') || 'AFK';
    runtime.afkUsers[ctx.userId] = { reason, since: Date.now() };
    saveStore();
    return {
      replyText: `**${ctx.username}**, I set your AFK: ${reason}`,
    };
  }

  if (cmd === 'userinfo') {
    return {
      embed: {
        title: `${ctx.username} · Member Info`,
        description: `**User ID:** \`${ctx.userId}\`\n**Moderator:** ${ctx.isModerator ? 'Yes' : 'No'}\n**Booster:** ${ctx.isBooster ? 'Yes' : 'No'}`,
        color: '#6366f1',
      },
    };
  }

  if (cmd === 'serverinfo') {
    return {
      embed: {
        title: `${config.guildName} · Server Info`,
        description: `**Members:** ${ctx.memberCount}\n**Currency:** ${sym} ${cname}\n**Antinuke:** ${config.antinuke.enabled ? 'Active' : 'Disabled'}`,
        color: '#6366f1',
      },
    };
  }

  // --- Bleed Antinuke ---
  if (cmd === 'antinuke' || cmd === 'an') {
    return {
      embed: {
        title: 'Antinuke Protection Status',
        description: `**Enabled:** ${config.antinuke.enabled ? 'Active' : 'Disabled'}\n**Punishment:** ${config.antinuke.punishment}\n**Limits / min:** Bans ${config.antinuke.maxBansPerMin} · Kicks ${config.antinuke.maxKicksPerMin} · Channels ${config.antinuke.maxChannelDeletesPerMin} · Roles ${config.antinuke.maxRoleDeletesPerMin}`,
        color: config.antinuke.enabled ? '#16a34a' : '#dc2626',
      },
    };
  }

  // --- Custom Embeds (/embed) ---
  if (cmd === 'embed') {
    const query = args.join(' ').trim().toLowerCase();
    const list = config.customEmbeds ?? [];
    const found = query
      ? list.find((e) => e.name.toLowerCase() === query || e.name.toLowerCase().includes(query))
      : list[0];
    if (!found) {
      return { error: `No saved embed matched "${args.join(' ')}". Create one in the Embed Studio tab.` };
    }
    const account = getOrCreateBalance(ctx.guildId, ctx.userId, ctx.username, config);
    return {
      replyText: found.content ? interpolateVariables(found.content, ctx, config, account) : undefined,
      embed: {
        authorName: found.authorName ? interpolateVariables(found.authorName, ctx, config, account) : undefined,
        authorIconUrl: sanitizeHttpUrl(found.authorIconUrl),
        title: found.title ? interpolateVariables(found.title, ctx, config, account) : undefined,
        titleUrl: sanitizeHttpUrl(found.titleUrl),
        description: found.description ? interpolateVariables(found.description, ctx, config, account) : undefined,
        color: found.color || config.embedTheme?.primaryColor || '#6366f1',
        thumbnailUrl: sanitizeHttpUrl(found.thumbnailUrl),
        imageUrl: sanitizeHttpUrl(found.imageUrl),
        footer: found.footerText ? interpolateVariables(found.footerText, ctx, config, account) : undefined,
        footerIconUrl: sanitizeHttpUrl(found.footerIconUrl),
        timestamp: Boolean(found.timestamp),
        fields: found.fields.map((f) => ({
          name: interpolateVariables(f.name, ctx, config, account),
          value: interpolateVariables(f.value, ctx, config, account),
          inline: f.inline,
        })),
      },
    };
  }

  // --- Custom Role Adder ---
  if (cmd === 'rolepanel' || cmd === 'rp') {
    const panelQuery = args.join(' ').toLowerCase();
    const panel =
      config.roleAdder.panels.find((p) => p.name.toLowerCase().includes(panelQuery)) ??
      config.roleAdder.panels[0];
    if (!panel) return { error: 'No role panels configured yet.' };
    return {
      embed: {
        authorName: panel.authorName || undefined,
        authorIconUrl: sanitizeHttpUrl(panel.authorIconUrl),
        title: panel.title,
        titleUrl: sanitizeHttpUrl(panel.titleUrl),
        description: panel.description,
        color: panel.color || config.embedTheme?.primaryColor || '#6366f1',
        thumbnailUrl: sanitizeHttpUrl(panel.thumbnailUrl),
        imageUrl: sanitizeHttpUrl(panel.imageUrl),
        footer: panel.footerText || undefined,
        footerIconUrl: sanitizeHttpUrl(panel.footerIconUrl),
        timestamp: Boolean(panel.timestamp),
        fields: panel.fields?.map((f) => ({ name: f.name, value: f.value, inline: f.inline })),
      },
      buttons: panel.entries.map((e) => ({
        id: e.id,
        label: e.label,
        emoji: e.emoji,
        style: e.style,
      })),
    };
  }

  if (cmd === 'roleadd' || cmd === 'roleremove') {
    if (!ctx.isModerator) return { error: 'Manage Roles permission required.' };
    const target = args[0]?.replace(/[<@!>]/g, '') || 'Member';
    const roleName = args.slice(1).join(' ') || 'Role';
    const actionLabel = cmd === 'roleadd' ? 'Added' : 'Removed';
    appendActivity(ctx.guildId, 'roles', `Role ${actionLabel}`, `${ctx.username} ${actionLabel.toLowerCase()} @${roleName} on ${target}`);
    return {
      embed: {
        title: 'Custom Role Adder',
        description: `${actionLabel} role **${roleName}** ${cmd === 'roleadd' ? 'to' : 'from'} **${target}**.`,
        color: '#6366f1',
      },
    };
  }

  if (cmd === 'customrole-delete') {
    const rawTarget = args[0]?.trim();
    const targetMentionMatch = rawTarget?.match(/^<@!?(\d+)>$/);
    const targetId = targetMentionMatch ? targetMentionMatch[1] : rawTarget && ctx.isModerator ? rawTarget : ctx.userId;
    if (targetId !== ctx.userId && !ctx.isModerator) {
      return { error: 'Manage Roles or Moderator permissions required to delete someone else’s custom role.' };
    }
    delete runtime.customBoosterRoles[targetId];
    saveStore();
    appendActivity(ctx.guildId, 'roles', 'Custom Role Deleted', `${ctx.username} removed custom role for ${targetId === ctx.userId ? ctx.username : targetId}`);
    return {
      replyText:
        targetId === ctx.userId
          ? 'Removed your custom personal role.'
          : `Removed custom personal role for <@${targetId}>.`,
    };
  }

  if (cmd === 'cr' || cmd === 'customrole') {
    const customCmd = config.roleAdder.customRoleCommand;
    if (!customCmd.enabled) {
      return { error: 'Custom personal roles are disabled in this server.' };
    }

    let workingArgs = [...args];
    let targetUserId = ctx.userId;
    let targetUsername = ctx.username;
    const firstArg = workingArgs[0] ?? '';
    const mentionMatch = firstArg.match(/^<@!?(\d+)>$/);
    if (mentionMatch) {
      targetUserId = mentionMatch[1];
      targetUsername = mentionMatch[1];
      workingArgs = workingArgs.slice(1);
    }

    const forSomeoneElse = targetUserId !== ctx.userId;
    if (forSomeoneElse) {
      if (!ctx.isModerator) {
        return { error: 'Manage Roles or Moderator permissions required to create a custom role for someone else.' };
      }
    } else {
      const allowedRoleIds = customCmd.allowedRoleIds ?? [];
      if (allowedRoleIds.length > 0 && ctx.memberRoleIds) {
        const hasAllowed = ctx.memberRoleIds.some((id) => allowedRoleIds.includes(id));
        if (!hasAllowed) {
          return { error: 'Only members with an authorized role can create a custom personal role.' };
        }
      }
      if (customCmd.boosterOnly && !ctx.isBooster) {
        return { error: 'Custom personal roles are restricted to Server Boosters.' };
      }
    }

    const sub = (workingArgs[0] ?? '').toLowerCase();
    if (sub === 'delete') {
      delete runtime.customBoosterRoles[targetUserId];
      saveStore();
      appendActivity(ctx.guildId, 'roles', 'Custom Role Deleted', `${ctx.username} removed custom role for ${targetUsername}`);
      return {
        replyText: forSomeoneElse
          ? `Removed custom personal role for **${targetUsername}**.`
          : 'Removed your custom personal role.',
      };
    }

    const lastArg = workingArgs[workingArgs.length - 1] ?? '';
    const hasHex = /^#?[0-9a-f]{6}$/i.test(lastArg);
    const hexColor = hasHex
      ? (lastArg.startsWith('#') ? lastArg : `#${lastArg}`)
      : config.roleAdder.customRoleCommand.defaultColor;
    const roleName = (hasHex ? workingArgs.slice(0, -1) : workingArgs).join(' ').trim();
    if (!roleName) {
      return { error: 'Usage: `/customrole name:<role name> color:<#hex> [user:@member]`' };
    }

    runtime.customBoosterRoles[targetUserId] = {
      roleId: runtime.customBoosterRoles[targetUserId]?.roleId || `sim-${crypto.randomBytes(3).toString('hex')}`,
      name: roleName,
      color: hexColor,
      ownerId: targetUserId,
      ownerTag: targetUsername,
    };
    saveStore();
    appendActivity(
      ctx.guildId,
      'roles',
      'Custom Personal Role',
      `${ctx.username} created "${roleName}" (${hexColor}) for ${targetUsername}`
    );
    return {
      embed: {
        title: 'Custom Role Updated',
        description: forSomeoneElse
          ? `Created & gave custom role **${roleName}** (\`${hexColor}\`) to **${targetUsername}**.`
          : `Created & equipped personal role **${roleName}** with color \`${hexColor}\`.`,
        color: hexColor,
      },
      assignedRoles: [roleName],
    };
  }

  return {
    error: `Unknown command \`/${cmd}\`. Run \`/help\` to see available slash commands.`,
  };
}
