import {
  ActionRowBuilder,
  AuditLogEvent,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  Client,
  EmbedBuilder,
  GatewayIntentBits,
  PermissionFlagsBits,
  REST,
  Routes,
  SlashCommandBuilder,
  StringSelectMenuBuilder,
  type Guild,
  type GuildMember,
  type Interaction,
  type Message,
  type PartialMessage,
  type TextBasedChannel,
} from 'discord.js';
import {
  checkAutoModContent,
  getOrCreateBalance,
  interpolateVariables,
  matchAutoresponder,
  recordModCase,
  sanitizeHttpUrl,
  simulateOrRunTextCommand,
} from './botEngine.ts';
import {
  appendActivity,
  getOrCreateGuildConfig,
  getOrCreateRuntime,
  saveStore,
} from './store.ts';
import {
  clearChannelChatHistory,
  generateBotChatReply,
  generateSpontaneousStarter,
  recordChannelContext,
} from './geminiChat.ts';
import type {
  BotStatusSnapshot,
  ButtonVariant,
  CustomEmbed,
  EmbedTheme,
  LiveGuildInfo,
  MatchType,
  RolePanel,
  SandboxResult,
} from './types.ts';

let client: Client | null = null;
let connecting = false;
let connectStartedAt = 0;
let disconnectedSince = 0;
let lastError: string | null = null;
let messageContentEnabled = false;
let backgroundLoopsStarted = false;

// Rolling 60s antinuke action window: guildId:executorId:action -> timestamps[]
const antinukeWindow = new Map<string, number[]>();
// Track already-starboarded messages
const starboardedIds = new Set<string>();
// Spontaneous chat tracking per guild/channel
const lastActiveChannelByGuild = new Map<string, { channelId: string; lastHumanAt: number }>();
const lastRandomChatAt = new Map<string, number>();
const lastBotWasLastSpeaker = new Map<string, boolean>();
const IGNORED_RANDOM_CHANNEL_PATTERN =
  /^(rules|announcement|announcements|welcome|logs|mod-log|modlog|ticket|tickets|verify|verification|audit|staff|updates)/i;

function isEligibleRandomChannel(
  channelName: string,
  channelId: string,
  configuredChannelId: string
): boolean {
  if (configuredChannelId.trim()) {
    return channelId === configuredChannelId.trim();
  }
  return !IGNORED_RANDOM_CHANNEL_PATTERN.test(channelName.trim());
}

function mapButtonStyle(style: ButtonVariant): ButtonStyle {
  switch (style) {
    case 'Secondary':
      return ButtonStyle.Secondary;
    case 'Success':
      return ButtonStyle.Success;
    case 'Danger':
      return ButtonStyle.Danger;
    default:
      return ButtonStyle.Primary;
  }
}

function parseHexColor(hex: string): number {
  const cleaned = hex.replace('#', '').trim();
  const parsed = Number.parseInt(cleaned, 16);
  return Number.isFinite(parsed) ? parsed : 0x6366f1;
}

function isModeratorMember(member: GuildMember | null): boolean {
  if (!member) return false;
  return (
    member.permissions.has(PermissionFlagsBits.Administrator) ||
    member.permissions.has(PermissionFlagsBits.ModerateMembers) ||
    member.permissions.has(PermissionFlagsBits.ManageMessages) ||
    member.permissions.has(PermissionFlagsBits.ManageRoles)
  );
}

async function handleAntinukeAction(
  guild: Guild,
  action: 'ban' | 'kick' | 'channelDelete' | 'roleDelete',
  auditEvent: AuditLogEvent,
  limit: number
): Promise<void> {
  const config = getOrCreateGuildConfig(guild.id, guild.name);
  if (!config.antinuke.enabled) return;

  try {
    const logs = await guild.fetchAuditLogs({ limit: 1, type: auditEvent });
    const entry = logs.entries.first();
    if (!entry || !entry.executor) return;
    if (Date.now() - entry.createdTimestamp > 10_000) return;

    const executorId = entry.executor.id;
    if (executorId === client?.user?.id || executorId === guild.ownerId) return;
    if (config.antinuke.whitelistedUserIds.includes(executorId)) return;

    const key = `${guild.id}:${executorId}:${action}`;
    const now = Date.now();
    const history = (antinukeWindow.get(key) ?? []).filter((t) => now - t < 60_000);
    history.push(now);
    antinukeWindow.set(key, history);

    if (history.length >= limit) {
      const executorMember = await guild.members.fetch(executorId).catch(() => null);
      if (executorMember) {
        if (config.antinuke.punishment === 'ban' && executorMember.bannable) {
          await executorMember.ban({ reason: `Antinuke: exceeded ${action} limit` });
        } else if (config.antinuke.punishment === 'kick' && executorMember.kickable) {
          await executorMember.kick(`Antinuke: exceeded ${action} limit`);
        } else {
          const removable = executorMember.roles.cache.filter(
            (r) => r.id !== guild.id && !r.managed && r.editable
          );
          if (removable.size > 0) {
            await executorMember.roles.remove(removable, `Antinuke: exceeded ${action} limit`);
          }
        }
      }

      const reason = `Triggered antinuke (${action}: ${history.length}/${limit} in 60s) — Punishment: ${config.antinuke.punishment}`;
      recordModCase(
        guild.id,
        'antinuke',
        executorId,
        entry.executor.tag ?? executorId,
        client?.user?.id ?? 'bot',
        'Server Antinuke',
        reason
      );
      appendActivity(guild.id, 'bleed', 'Antinuke Triggered', `${entry.executor.tag}: ${reason}`);

      if (config.antinuke.logChannelId) {
        const logCh = guild.channels.cache.get(config.antinuke.logChannelId);
        if (logCh && logCh.isTextBased()) {
          await logCh.send({
            embeds: [
              new EmbedBuilder()
                .setTitle('Antinuke Alert')
                .setDescription(`**Executor:** <@${executorId}> (\`${executorId}\`)\n**Reason:** ${reason}`)
                .setColor(0xdc2626)
                .setTimestamp(),
            ],
          });
        }
      }
    }
  } catch {
    // Ignore missing audit-log permission errors gracefully
  }
}

function buildSlashCommandsJson() {
  return [
    // Economy & Autoresponders
    new SlashCommandBuilder().setName('help').setDescription('Show all server slash commands'),
    new SlashCommandBuilder()
      .setName('bal')
      .setDescription('Check your or another member currency balance')
      .addUserOption((o) => o.setName('user').setDescription('Member to check').setRequired(false)),
    new SlashCommandBuilder().setName('daily').setDescription('Claim your daily currency reward'),
    new SlashCommandBuilder().setName('work').setDescription('Work a shift to earn currency'),
    new SlashCommandBuilder().setName('shop').setDescription('View the server economy & role shop'),
    new SlashCommandBuilder()
      .setName('buy')
      .setDescription('Buy an item from the shop')
      .addStringOption((o) => o.setName('item').setDescription('Item name').setRequired(true)),
    new SlashCommandBuilder().setName('inv').setDescription('View your purchased shop inventory'),
    new SlashCommandBuilder()
      .setName('pay')
      .setDescription('Send currency to another member')
      .addUserOption((o) => o.setName('user').setDescription('Recipient').setRequired(true))
      .addIntegerOption((o) => o.setName('amount').setDescription('Amount to send').setMinValue(1).setRequired(true)),
    new SlashCommandBuilder()
      .setName('slots')
      .setDescription('Spin the slots with your currency balance')
      .addIntegerOption((o) => o.setName('amount').setDescription('Bet amount').setMinValue(1).setRequired(true)),
    new SlashCommandBuilder().setName('rich').setDescription('View the richest members leaderboard'),
    new SlashCommandBuilder()
      .setName('autoresponder')
      .setDescription('Create, list, delete, or trigger autoresponders')
      .addSubcommand((sub) =>
        sub
          .setName('create')
          .setDescription('Create or update an autoresponder (Moderators)')
          .addStringOption((o) => o.setName('trigger').setDescription('Trigger word or phrase').setRequired(true))
          .addStringOption((o) => o.setName('response').setDescription('Reply message (or embed body)').setRequired(true))
          .addStringOption((o) =>
            o
              .setName('match')
              .setDescription('How the trigger matches')
              .setRequired(false)
              .addChoices(
                { name: 'contains', value: 'contains' },
                { name: 'exact', value: 'exact' },
                { name: 'startsWith', value: 'startsWith' }
              )
          )
          .addBooleanOption((o) => o.setName('embed').setDescription('Send response inside an embed').setRequired(false))
          .addStringOption((o) => o.setName('title').setDescription('Embed title (optional)').setRequired(false))
          .addStringOption((o) => o.setName('color').setDescription('Embed hex color e.g. #818cf8').setRequired(false))
      )
      .addSubcommand((sub) =>
        sub
          .setName('delete')
          .setDescription('Delete an autoresponder by trigger phrase (Moderators)')
          .addStringOption((o) => o.setName('trigger').setDescription('Trigger phrase to remove').setRequired(true))
      )
      .addSubcommand((sub) =>
        sub.setName('list').setDescription('List all configured autoresponders')
      )
      .addSubcommand((sub) =>
        sub
          .setName('run')
          .setDescription('Trigger a configured autoresponder by phrase')
          .addStringOption((o) => o.setName('phrase').setDescription('Trigger phrase').setRequired(true))
      ),
    new SlashCommandBuilder()
      .setName('chat')
      .setDescription('Chat with the bot in this channel')
      .addStringOption((o) => o.setName('message').setDescription('What do you want to say?').setRequired(true)),
    new SlashCommandBuilder()
      .setName('chat-reset')
      .setDescription('Reset the bot conversation memory in this channel'),

    // Moderation & Utility
    new SlashCommandBuilder()
      .setName('warn')
      .setDescription('Warn a member (Moderators)')
      .addUserOption((o) => o.setName('user').setDescription('Target member').setRequired(true))
      .addStringOption((o) => o.setName('reason').setDescription('Reason').setRequired(false)),
    new SlashCommandBuilder()
      .setName('warnings')
      .setDescription('View active warnings for a member')
      .addUserOption((o) => o.setName('user').setDescription('Target member').setRequired(false)),
    new SlashCommandBuilder()
      .setName('clearwarns')
      .setDescription('Clear active warnings for a member (Moderators)')
      .addUserOption((o) => o.setName('user').setDescription('Target member').setRequired(true)),
    new SlashCommandBuilder()
      .setName('kick')
      .setDescription('Kick a member from the server (Moderators)')
      .addUserOption((o) => o.setName('user').setDescription('Target member').setRequired(true))
      .addStringOption((o) => o.setName('reason').setDescription('Reason').setRequired(false)),
    new SlashCommandBuilder()
      .setName('ban')
      .setDescription('Ban a member from the server (Moderators)')
      .addUserOption((o) => o.setName('user').setDescription('Target member').setRequired(true))
      .addStringOption((o) => o.setName('reason').setDescription('Reason').setRequired(false)),
    new SlashCommandBuilder()
      .setName('mute')
      .setDescription('Timeout a member (Moderators)')
      .addUserOption((o) => o.setName('user').setDescription('Target member').setRequired(true))
      .addIntegerOption((o) => o.setName('minutes').setDescription('Duration in minutes').setMinValue(1).setMaxValue(40320).setRequired(false))
      .addStringOption((o) => o.setName('reason').setDescription('Reason').setRequired(false)),
    new SlashCommandBuilder()
      .setName('unmute')
      .setDescription('Remove timeout from a member (Moderators)')
      .addUserOption((o) => o.setName('user').setDescription('Target member').setRequired(true)),
    new SlashCommandBuilder()
      .setName('purge')
      .setDescription('Bulk delete messages in this channel (Moderators)')
      .addIntegerOption((o) => o.setName('amount').setDescription('Number of messages (1-100)').setMinValue(1).setMaxValue(100).setRequired(true)),
    new SlashCommandBuilder().setName('snipe').setDescription('View the most recently deleted message in this channel'),
    new SlashCommandBuilder()
      .setName('afk')
      .setDescription('Set your AFK status')
      .addStringOption((o) => o.setName('reason').setDescription('AFK reason').setRequired(false)),
    new SlashCommandBuilder()
      .setName('userinfo')
      .setDescription('Inspect member details and roles')
      .addUserOption((o) => o.setName('user').setDescription('Target member').setRequired(false)),
    new SlashCommandBuilder().setName('serverinfo').setDescription('View server statistics and protection status'),

    // Antinuke & Protection
    new SlashCommandBuilder().setName('antinuke').setDescription('View antinuke protection thresholds and status'),
    new SlashCommandBuilder()
      .setName('whitelist')
      .setDescription('Manage antinuke whitelisted users (Server Owner / Admin)')
      .addStringOption((o) =>
        o
          .setName('action')
          .setDescription('Action to perform')
          .setRequired(true)
          .addChoices(
            { name: 'list', value: 'list' },
            { name: 'add', value: 'add' },
            { name: 'remove', value: 'remove' }
          )
      )
      .addUserOption((o) => o.setName('user').setDescription('User to add or remove').setRequired(false)),

    // Custom Role Adder
    new SlashCommandBuilder()
      .setName('rolepanel')
      .setDescription('Post an interactive Custom Role Adder panel in this channel')
      .addStringOption((o) => o.setName('name').setDescription('Panel name').setRequired(false)),
    new SlashCommandBuilder()
      .setName('roleadd')
      .setDescription('Add a role to a member (Manage Roles)')
      .addUserOption((o) => o.setName('user').setDescription('Target member').setRequired(true))
      .addRoleOption((o) => o.setName('role').setDescription('Role to add').setRequired(true)),
    new SlashCommandBuilder()
      .setName('roleremove')
      .setDescription('Remove a role from a member (Manage Roles)')
      .addUserOption((o) => o.setName('user').setDescription('Target member').setRequired(true))
      .addRoleOption((o) => o.setName('role').setDescription('Role to remove').setRequired(true)),
    new SlashCommandBuilder()
      .setName('quickrole')
      .setDescription('Run a configured quick role trigger on a member')
      .addStringOption((o) => o.setName('trigger').setDescription('Trigger name (e.g. vip)').setRequired(true))
      .addUserOption((o) => o.setName('user').setDescription('Target member').setRequired(false)),
    new SlashCommandBuilder()
      .setName('customrole')
      .setDescription('Create or update a personal colored role (for yourself or a member)')
      .addStringOption((o) => o.setName('name').setDescription('Role name').setRequired(true))
      .addStringOption((o) => o.setName('color').setDescription('Hex color e.g. #818cf8').setRequired(false))
      .addUserOption((o) =>
        o
          .setName('user')
          .setDescription('Member to create/give this custom role for (Mods)')
          .setRequired(false)
      ),
    new SlashCommandBuilder()
      .setName('customrole-delete')
      .setDescription('Delete your personal colored role (or another member’s if Mod)')
      .addUserOption((o) =>
        o
          .setName('user')
          .setDescription('Member whose custom role to remove (Mods)')
          .setRequired(false)
      ),
    new SlashCommandBuilder()
      .setName('customrole-access')
      .setDescription('Select which role(s) can create a personal /customrole (Admins)')
      .addStringOption((o) =>
        o
          .setName('action')
          .setDescription('Action to perform')
          .setRequired(true)
          .addChoices(
            { name: 'list', value: 'list' },
            { name: 'add', value: 'add' },
            { name: 'remove', value: 'remove' },
            { name: 'clear', value: 'clear' }
          )
      )
      .addRoleOption((o) => o.setName('role').setDescription('Discord role to allow or remove').setRequired(false)),
    new SlashCommandBuilder()
      .setName('embed')
      .setDescription('Post a saved custom embed from Embed Studio')
      .addStringOption((o) => o.setName('name').setDescription('Saved embed name').setRequired(true)),
  ].map((c) => c.toJSON());
}

async function registerSlashCommandsForGuild(botClient: Client, guildId: string): Promise<void> {
  if (!botClient.user || !process.env.DISCORD_BOT_TOKEN) return;
  try {
    const rest = new REST({ version: '10' }).setToken(process.env.DISCORD_BOT_TOKEN);
    await rest.put(Routes.applicationGuildCommands(botClient.user.id, guildId), {
      body: buildSlashCommandsJson(),
    });
  } catch (err) {
    lastError = err instanceof Error ? err.message : 'Failed to register slash commands';
  }
}

async function registerSlashCommands(botClient: Client): Promise<void> {
  if (!botClient.user || !process.env.DISCORD_BOT_TOKEN) return;
  for (const [guildId] of botClient.guilds.cache) {
    await registerSlashCommandsForGuild(botClient, guildId);
  }
}

function buildRichDiscordEmbed(
  data: NonNullable<SandboxResult['embed']>,
  theme?: EmbedTheme
): EmbedBuilder {
  const embed = new EmbedBuilder().setColor(
    parseHexColor(data.color || theme?.primaryColor || '#6366f1')
  );
  if (data.authorName) {
    const iconURL = sanitizeHttpUrl(data.authorIconUrl);
    embed.setAuthor({ name: data.authorName.slice(0, 256), iconURL });
  }
  if (data.title) {
    embed.setTitle(data.title.slice(0, 256));
  }
  const titleUrl = sanitizeHttpUrl(data.titleUrl);
  if (titleUrl) {
    embed.setURL(titleUrl);
  }
  if (data.description) {
    embed.setDescription(data.description.slice(0, 4096));
  }
  const thumb = sanitizeHttpUrl(data.thumbnailUrl);
  if (thumb) {
    embed.setThumbnail(thumb);
  }
  const img = sanitizeHttpUrl(data.imageUrl);
  if (img) {
    embed.setImage(img);
  }
  const footerText = data.footer || theme?.footerText;
  if (footerText) {
    const footerIcon = sanitizeHttpUrl(data.footerIconUrl || theme?.footerIconUrl);
    embed.setFooter({ text: footerText.slice(0, 2048), iconURL: footerIcon });
  }
  if (data.timestamp || theme?.showTimestamp) {
    embed.setTimestamp();
  }
  if (data.fields && data.fields.length > 0) {
    embed.addFields(
      data.fields.slice(0, 25).map((f) => ({
        name: (f.name || '\u200b').slice(0, 256),
        value: (f.value || '\u200b').slice(0, 1024),
        inline: Boolean(f.inline),
      }))
    );
  }
  return embed;
}

export function buildDiscordCustomEmbedPayload(custom: CustomEmbed, guildName: string, memberCount: number) {
  const sub = (txt: string) =>
    txt
      .replace(/\{server\}/gi, guildName)
      .replace(/\{membercount\}/gi, String(memberCount));

  const embed = buildRichDiscordEmbed({
    authorName: custom.authorName ? sub(custom.authorName) : undefined,
    authorIconUrl: custom.authorIconUrl,
    title: custom.title ? sub(custom.title) : undefined,
    titleUrl: custom.titleUrl,
    description: custom.description ? sub(custom.description) : undefined,
    color: custom.color,
    thumbnailUrl: custom.thumbnailUrl,
    imageUrl: custom.imageUrl,
    footer: custom.footerText ? sub(custom.footerText) : undefined,
    footerIconUrl: custom.footerIconUrl,
    timestamp: custom.timestamp,
    fields: custom.fields.map((f) => ({
      name: sub(f.name),
      value: sub(f.value),
      inline: f.inline,
    })),
  });

  return {
    content: custom.content ? sub(custom.content) : undefined,
    embeds: [embed],
  };
}

export function buildDiscordRolePanelPayload(panel: RolePanel) {
  const embed = buildRichDiscordEmbed({
    authorName: panel.authorName,
    authorIconUrl: panel.authorIconUrl,
    title: panel.title || panel.name,
    titleUrl: panel.titleUrl,
    description: panel.description || 'Select a role below.',
    color: panel.color || '#6366f1',
    thumbnailUrl: panel.thumbnailUrl,
    imageUrl: panel.imageUrl,
    footer: panel.footerText,
    footerIconUrl: panel.footerIconUrl,
    timestamp: panel.timestamp,
    fields: panel.fields?.map((f) => ({ name: f.name, value: f.value, inline: f.inline })),
  });

  if (panel.entries.length === 0) {
    return { embeds: [embed], components: [] };
  }

  if (panel.mode === 'dropdown') {
    const select = new StringSelectMenuBuilder()
      .setCustomId(`roleadder_select:${panel.id}`)
      .setPlaceholder('Choose roles to add or remove...')
      .setMinValues(0)
      .setMaxValues(panel.exclusive ? 1 : Math.min(panel.entries.length, 25))
      .addOptions(
        panel.entries.slice(0, 25).map((entry) => ({
          label: entry.label || entry.roleName,
          value: entry.id,
          description: entry.description ? entry.description.slice(0, 100) : undefined,
          emoji: entry.emoji || undefined,
        }))
      );
    const row = new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(select);
    return { embeds: [embed], components: [row] };
  }

  const rows: ActionRowBuilder<ButtonBuilder>[] = [];
  for (let i = 0; i < panel.entries.length && rows.length < 5; i += 5) {
    const chunk = panel.entries.slice(i, i + 5);
    const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
      chunk.map((entry) => {
        const btn = new ButtonBuilder()
          .setCustomId(`roleadder:${panel.id}:${entry.id}`)
          .setLabel(entry.label || entry.roleName)
          .setStyle(mapButtonStyle(entry.style));
        if (entry.emoji) {
          btn.setEmoji(entry.emoji);
        }
        return btn;
      })
    );
    rows.push(row);
  }
  return { embeds: [embed], components: rows };
}

export async function publishCustomEmbedToChannel(
  guildId: string,
  embedId: string
): Promise<{ ok: boolean; messageId?: string; error?: string }> {
  if (!client || !client.isReady()) {
    return { ok: false, error: 'Bot is not connected to Discord yet.' };
  }
  const guild = client.guilds.cache.get(guildId);
  if (!guild) return { ok: false, error: 'Guild not found in bot cache.' };

  const config = getOrCreateGuildConfig(guildId, guild.name);
  const custom = (config.customEmbeds ?? []).find((e) => e.id === embedId);
  if (!custom) return { ok: false, error: 'Custom embed not found.' };
  if (!custom.channelId) return { ok: false, error: 'Select a target Discord channel for this embed first.' };

  const channel = guild.channels.cache.get(custom.channelId);
  if (!channel || !channel.isTextBased()) {
    return { ok: false, error: 'Selected channel is not a text channel.' };
  }

  const payload = buildDiscordCustomEmbedPayload(custom, guild.name, guild.memberCount);
  const sent = await (channel as TextBasedChannel & { send: (p: unknown) => Promise<Message> }).send(payload);
  appendActivity(guildId, 'mimu', 'Custom Embed Published', `Sent "${custom.name}" to #${'name' in channel ? channel.name : custom.channelId}`);
  return { ok: true, messageId: sent.id };
}

export async function publishRolePanelToChannel(
  guildId: string,
  panelId: string
): Promise<{ ok: boolean; messageId?: string; error?: string }> {
  if (!client || !client.isReady()) {
    return { ok: false, error: 'Bot is not connected to Discord yet.' };
  }
  const guild = client.guilds.cache.get(guildId);
  if (!guild) return { ok: false, error: 'Guild not found in bot cache.' };

  const config = getOrCreateGuildConfig(guildId, guild.name);
  const panel = config.roleAdder.panels.find((p) => p.id === panelId);
  if (!panel) return { ok: false, error: 'Role panel not found.' };
  if (!panel.channelId) return { ok: false, error: 'Select a target Discord channel for this panel first.' };

  const channel = guild.channels.cache.get(panel.channelId);
  if (!channel || !channel.isTextBased()) {
    return { ok: false, error: 'Selected channel is not a text channel.' };
  }

  const payload = buildDiscordRolePanelPayload(panel);
  const sent = await (channel as TextBasedChannel & { send: (p: unknown) => Promise<Message> }).send(payload);
  panel.messageId = sent.id;
  saveStore();
  appendActivity(guildId, 'roles', 'Role Panel Published', `Published "${panel.name}" to #${'name' in channel ? channel.name : panel.channelId}`);
  return { ok: true, messageId: sent.id };
}

async function handleLiveTextMessage(message: Message): Promise<void> {
  if (message.author.bot || !message.guild) return;
  const guild = message.guild;
  const config = getOrCreateGuildConfig(guild.id, guild.name);
  const runtime = getOrCreateRuntime(guild.id);
  const member = message.member;
  const isMod = isModeratorMember(member);

  // Clear AFK if author returned
  if (runtime.afkUsers[message.author.id]) {
    delete runtime.afkUsers[message.author.id];
    saveStore();
    await message.reply(`Welcome back ${message.author.username}, I cleared your AFK status.`).catch(() => null);
  }

  // Notify if mentioning AFK user
  for (const [, user] of message.mentions.users) {
    const afk = runtime.afkUsers[user.id];
    if (afk) {
      await message.reply(`**${user.username}** is currently AFK: ${afk.reason}`).catch(() => null);
      break;
    }
  }

  // AutoMod check
  const autoMod = checkAutoModContent(message.content, config);
  if (autoMod.violated && !isMod) {
    await message.delete().catch(() => null);
    if (message.channel.isSendable()) {
      await message.channel
        .send(`${message.author}, your message was removed: ${autoMod.reason}`)
        .then((m) => setTimeout(() => m.delete().catch(() => null), 6000))
        .catch(() => null);
    }
    appendActivity(guild.id, 'bleed', 'AutoMod Removed Message', `${message.author.tag}: ${autoMod.reason}`);
    return;
  }

  const prefix = config.prefix || '.';
  const ctx = {
    guildId: guild.id,
    guildName: guild.name,
    memberCount: guild.memberCount,
    channelId: message.channel.id,
    channelName: 'name' in message.channel && message.channel.name ? message.channel.name : 'channel',
    userId: message.author.id,
    username: message.author.username,
    isModerator: isMod || message.author.id === guild.ownerId,
    isBooster: Boolean(member?.premiumSince),
    memberRoleIds: member ? Array.from(member.roles.cache.keys()) : [],
  };

  const botId = client?.user?.id;
  const cleaned = botId
    ? message.content.replace(new RegExp(`^<@!?${botId}>\\s*`), '').trim()
    : message.content.trim();

  if (cleaned) {
    const ar = matchAutoresponder(cleaned, ctx, config);
    if (ar) {
      const embed = ar.embed ? buildRichDiscordEmbed(ar.embed, config.embedTheme) : null;
      if (message.channel.isSendable()) {
        await message.channel
          .send({
            content: ar.replyText || undefined,
            embeds: embed ? [embed] : undefined,
          })
          .catch(() => null);
      } else {
        await message
          .reply({
            content: ar.replyText || undefined,
            embeds: embed ? [embed] : undefined,
          })
          .catch(() => null);
      }
      appendActivity(
        guild.id,
        'mimu',
        'Autoresponder Triggered',
        `${message.author.tag} triggered "${cleaned.slice(0, 32)}"`
      );
      return;
    }
  }

  if (!message.content.startsWith(prefix)) {
    const aiCfg = config.aiChat;
    lastBotWasLastSpeaker.set(message.channel.id, false);
    if (isEligibleRandomChannel(ctx.channelName, message.channel.id, aiCfg?.channelId ?? '')) {
      lastActiveChannelByGuild.set(guild.id, {
        channelId: message.channel.id,
        lastHumanAt: Date.now(),
      });
    }
    if (cleaned) {
      recordChannelContext(guild.id, message.channel.id, message.author.username, cleaned);
    }

    const isMentioned = Boolean(botId && message.mentions.users.has(botId));
    const isReplyToBot = Boolean(botId && message.reference?.messageId && message.mentions.repliedUser?.id === botId);
    const isDedicatedChatChannel = Boolean(aiCfg?.channelId && message.channel.id === aiCfg.channelId);
    const shouldDirectReply = Boolean(
      aiCfg?.enabled && ((aiCfg.replyOnMention && (isMentioned || isReplyToBot)) || isDedicatedChatChannel)
    );

    if (shouldDirectReply) {
      const promptText = cleaned || (isMentioned || isReplyToBot ? 'hsy beh' : '');
      if (promptText) {
        if (message.channel.isSendable()) {
          await message.channel.sendTyping().catch(() => null);
        }
        try {
          const reply = await generateBotChatReply({
            guildId: guild.id,
            guildName: guild.name,
            channelId: message.channel.id,
            username: message.author.username,
            userMessage: promptText,
          });
          lastRandomChatAt.set(message.channel.id, Date.now());
          lastBotWasLastSpeaker.set(message.channel.id, true);
          await message
            .reply({
              content: reply,
              allowedMentions: { repliedUser: false },
            })
            .catch(() => null);
          appendActivity(
            guild.id,
            'system',
            'AI Chat Reply',
            `Chatted with ${message.author.tag} in #${ctx.channelName}`
          );
        } catch (err) {
          const errMsg = err instanceof Error ? err.message : 'chat error';
          await message
            .reply({
              content: `ay mhie nag-error saglit: ${errMsg}`,
              allowedMentions: { repliedUser: false },
            })
            .catch(() => null);
        }
      }
      return;
    }

    if (
      aiCfg?.enabled &&
      aiCfg.randomChatEnabled &&
      cleaned &&
      isEligibleRandomChannel(ctx.channelName, message.channel.id, aiCfg.channelId ?? '')
    ) {
      const cooldownMs = Math.max(0, aiCfg.randomCooldownMinutes ?? 4) * 60_000;
      const lastAt = lastRandomChatAt.get(message.channel.id) ?? 0;
      const chance = Math.min(100, Math.max(0, aiCfg.randomReplyChance ?? 15));
      if (Date.now() - lastAt >= cooldownMs && Math.random() * 100 < chance) {
        lastRandomChatAt.set(message.channel.id, Date.now());
        if (message.channel.isSendable()) {
          await message.channel.sendTyping().catch(() => null);
        }
        try {
          const reply = await generateBotChatReply({
            guildId: guild.id,
            guildName: guild.name,
            channelId: message.channel.id,
            username: message.author.username,
            userMessage: cleaned,
          });
          lastBotWasLastSpeaker.set(message.channel.id, true);
          if (message.channel.isSendable()) {
            await message.channel.send(reply).catch(() => null);
          } else {
            await message
              .reply({
                content: reply,
                allowedMentions: { repliedUser: false },
              })
              .catch(() => null);
          }
          appendActivity(
            guild.id,
            'system',
            'Random Chat Reply',
            `Chiming in with ${message.author.tag} in #${ctx.channelName}`
          );
        } catch {
          // Silently skip spontaneous chime-ins if Gemini rate limits or fails transiently
        }
      }
    }
    return;
  }

  const body = message.content.slice(prefix.length).trim();
  const parts = body.split(/\s+/);
  const cmd = (parts[0] ?? '').toLowerCase();
  const args = parts.slice(1);

  // Live Discord Moderation Commands (Greed)
  if (cmd === 'purge' || cmd === 'clear') {
    if (!isMod) {
      await message.reply('Moderator permissions required.').catch(() => null);
      return;
    }
    const count = Math.min(Math.max(Number.parseInt(args[0] ?? '10', 10) || 10, 1), 100);
    if ('bulkDelete' in message.channel) {
      await message.channel.bulkDelete(count, true).catch(() => null);
      recordModCase(guild.id, 'purge', message.channel.id, `#${ctx.channelName}`, message.author.id, message.author.tag, `Purged ${count} messages`);
      appendActivity(guild.id, 'greed', 'Channel Purged', `${message.author.tag} purged ${count} messages in #${ctx.channelName}`);
    }
    return;
  }

  if (cmd === 'kick' || cmd === 'ban' || cmd === 'mute' || cmd === 'timeout') {
    if (!isMod) {
      await message.reply('Moderator permissions required.').catch(() => null);
      return;
    }
    const targetMember = message.mentions.members?.first();
    if (!targetMember) {
      await message.reply(`Mention a member: \`${prefix}${cmd} @user [reason]\``).catch(() => null);
      return;
    }
    const reason = args.slice(1).join(' ') || config.moderation.defaultReason;
    if (cmd === 'kick' && targetMember.kickable) {
      await targetMember.kick(reason);
      recordModCase(guild.id, 'kick', targetMember.id, targetMember.user.tag, message.author.id, message.author.tag, reason);
      await message.reply(`Kicked **${targetMember.user.tag}** · ${reason}`);
    } else if (cmd === 'ban' && targetMember.bannable) {
      await targetMember.ban({ reason });
      recordModCase(guild.id, 'ban', targetMember.id, targetMember.user.tag, message.author.id, message.author.tag, reason);
      await message.reply(`Banned **${targetMember.user.tag}** · ${reason}`);
    } else if ((cmd === 'mute' || cmd === 'timeout') && targetMember.moderatable) {
      await targetMember.timeout(config.moderation.muteDurationMinutes * 60_000, reason);
      recordModCase(guild.id, 'mute', targetMember.id, targetMember.user.tag, message.author.id, message.author.tag, reason);
      await message.reply(`Timed out **${targetMember.user.tag}** for ${config.moderation.muteDurationMinutes}m · ${reason}`);
    }
    return;
  }

  // Live Custom Personal Role creation in Discord
  if (cmd === 'cr' || cmd === 'customrole') {
    if (!config.roleAdder.customRoleCommand.enabled) {
      await message.reply('Custom personal roles are disabled.').catch(() => null);
      return;
    }

    const firstMentionMatch = (args[0] ?? '').match(/^<@!?(\d+)>$/);
    let targetMember: GuildMember | null = member ?? null;
    if (firstMentionMatch) {
      targetMember =
        message.mentions.members?.get(firstMentionMatch[1]) ??
        (await guild.members.fetch(firstMentionMatch[1]).catch(() => null));
      if (!targetMember) {
        await message.reply('Could not find that member in this server.').catch(() => null);
        return;
      }
    }

    const targetUserId = targetMember?.id ?? message.author.id;
    const forSomeoneElse = targetUserId !== message.author.id;
    const canManageOthers =
      isMod ||
      Boolean(member?.permissions.has(PermissionFlagsBits.ManageRoles)) ||
      message.author.id === guild.ownerId;

    if (forSomeoneElse && !canManageOthers) {
      await message
        .reply('Manage Roles or Moderator permissions required to create a custom role for someone else.')
        .catch(() => null);
      return;
    }

    if (!forSomeoneElse) {
      const allowedIds = config.roleAdder.customRoleCommand.allowedRoleIds ?? [];
      if (allowedIds.length > 0 && !ctx.memberRoleIds.some((id) => allowedIds.includes(id))) {
        await message
          .reply('Only members with an authorized role can create a custom personal role.')
          .catch(() => null);
        return;
      }
      if (config.roleAdder.customRoleCommand.boosterOnly && !ctx.isBooster) {
        await message
          .reply('Custom personal roles require Server Booster status.')
          .catch(() => null);
        return;
      }
    }

    const prevStored = runtime.customBoosterRoles[targetUserId];
    const res = simulateOrRunTextCommand(message.content, ctx);
    if (res.error) {
      await message.reply(res.error).catch(() => null);
      return;
    }

    const subArg = (firstMentionMatch ? args[1] : args[0])?.toLowerCase() ?? '';
    if (subArg === 'delete') {
      if (prevStored && !prevStored.roleId.startsWith('sim-')) {
        const existingRole = guild.roles.cache.get(prevStored.roleId);
        if (existingRole && existingRole.editable) await existingRole.delete().catch(() => null);
      }
      await message
        .reply(
          res.replyText ||
            (forSomeoneElse
              ? `Removed custom role for <@${targetUserId}>.`
              : 'Custom role deleted.')
        )
        .catch(() => null);
      return;
    }

    const storedCustom = runtime.customBoosterRoles[targetUserId];
    if (storedCustom && targetMember) {
      storedCustom.ownerTag = targetMember.user.tag;
      let role = guild.roles.cache.get(storedCustom.roleId);
      if (!role) {
        role = await guild.roles
          .create({
            name: storedCustom.name,
            color: parseHexColor(storedCustom.color),
            reason: `Custom personal role for ${targetMember.user.tag}`,
          })
          .catch(() => undefined);
        if (role) {
          storedCustom.roleId = role.id;
        }
      } else if (role.editable) {
        await role
          .edit({ name: storedCustom.name, color: parseHexColor(storedCustom.color) })
          .catch(() => null);
      }
      saveStore();
      if (role && !targetMember.roles.cache.has(role.id)) {
        await targetMember.roles.add(role).catch(() => null);
      }
    }

    if (res.embed) {
      const desc =
        forSomeoneElse && targetMember
          ? `Created & gave custom role **${storedCustom?.name ?? 'Custom Role'}** (\`${storedCustom?.color ?? '#6366f1'}\`) to <@${targetMember.id}>.`
          : res.embed.description;
      await message
        .reply({
          embeds: [
            new EmbedBuilder()
              .setTitle(res.embed.title || null)
              .setDescription(desc || null)
              .setColor(parseHexColor(res.embed.color || '#6366f1')),
          ],
        })
        .catch(() => null);
    }
    return;
  }

  // Live Quick Role Trigger (Custom Role Adder)
  const quickTrigger = config.roleAdder.quickTriggers.find(
    (qt) => qt.enabled && qt.command.toLowerCase() === cmd
  );
  if (quickTrigger && quickTrigger.roleId) {
    if (quickTrigger.requiredRoleId && !member?.roles.cache.has(quickTrigger.requiredRoleId) && !isMod) {
      await message.reply('You do not have the required role to use this trigger.').catch(() => null);
      return;
    }
    const targetMember = message.mentions.members?.first() ?? member;
    const role = guild.roles.cache.get(quickTrigger.roleId);
    if (targetMember && role && role.editable) {
      const hasRole = targetMember.roles.cache.has(role.id);
      if (quickTrigger.mode === 'add' || (quickTrigger.mode === 'toggle' && !hasRole)) {
        await targetMember.roles.add(role);
        await message.reply(`Added role **${role.name}** to **${targetMember.user.username}**.`);
      } else {
        await targetMember.roles.remove(role);
        await message.reply(`Removed role **${role.name}** from **${targetMember.user.username}**.`);
      }
      appendActivity(guild.id, 'roles', 'Quick Role Trigger', `${message.author.tag} ran ${prefix}${cmd} on ${targetMember.user.tag}`);
      return;
    }
  }

  // Live Role Panel posting command
  if (cmd === 'rolepanel' || cmd === 'rp') {
    const query = args.join(' ').toLowerCase();
    const panel =
      config.roleAdder.panels.find((p) => p.name.toLowerCase().includes(query)) ??
      config.roleAdder.panels[0];
    if (panel && message.channel.isSendable()) {
      const payload = buildDiscordRolePanelPayload(panel);
      await message.channel.send(payload).catch(() => null);
      return;
    }
  }

  // Fallback to shared command engine (Mimu economy, warnings, snipe, help, etc.)
  const result = simulateOrRunTextCommand(message.content, ctx);
  if (result.error) {
    await message.reply(result.error).catch(() => null);
    return;
  }

  // Also grant Discord role if buying a shop item with roleId
  if (cmd === 'buy' && result.assignedRoles && member) {
    const query = args.join(' ').toLowerCase();
    const item = config.shopItems.find((i) => i.name.toLowerCase().includes(query));
    if (item?.roleId) {
      const role = guild.roles.cache.get(item.roleId);
      if (role && role.editable) {
        await member.roles.add(role).catch(() => null);
      }
    }
  }

  const embed = result.embed
    ? new EmbedBuilder()
        .setTitle(result.embed.title || null)
        .setDescription(result.embed.description || null)
        .setColor(parseHexColor(result.embed.color || '#6366f1'))
        .setFooter(result.embed.footer ? { text: result.embed.footer } : null)
        .addFields(result.embed.fields ?? [])
    : null;

  await message.reply({
    content: result.replyText || undefined,
    embeds: embed ? [embed] : undefined,
  }).catch(() => null);
}

async function handleInteraction(interaction: Interaction): Promise<void> {
  try {
    await processInteraction(interaction);
  } catch (err) {
    lastError = err instanceof Error ? err.message : 'Interaction error';
    if (interaction.isRepliable()) {
      const msg = 'Something went wrong while running this command. Please try again.';
      if (interaction.deferred || interaction.replied) {
        await interaction.editReply({ content: msg }).catch(() => null);
      } else {
        await interaction.reply({ content: msg, ephemeral: true }).catch(() => null);
      }
    }
  }
}

async function processInteraction(interaction: Interaction): Promise<void> {
  if (!interaction.guild) return;
  const guild = interaction.guild;
  const config = getOrCreateGuildConfig(guild.id, guild.name);
  const member = interaction.member as GuildMember | null;

  // Custom Role Adder Button Interaction
  if (interaction.isButton() && interaction.customId.startsWith('roleadder:')) {
    const [, panelId, entryId] = interaction.customId.split(':');
    const panel = config.roleAdder.panels.find((p) => p.id === panelId);
    const entry = panel?.entries.find((e) => e.id === entryId);
    if (!panel || !entry || !entry.roleId || !member) {
      await interaction.reply({ content: 'This role button is not linked to a Discord role yet.', ephemeral: true });
      return;
    }
    const role = guild.roles.cache.get(entry.roleId);
    if (!role || !role.editable) {
      await interaction.reply({ content: 'I cannot assign that role — check my role hierarchy.', ephemeral: true });
      return;
    }

    const alreadyHas = member.roles.cache.has(role.id);
    if (alreadyHas) {
      await member.roles.remove(role);
      appendActivity(guild.id, 'roles', 'Role Removed via Panel', `${interaction.user.tag} removed ${role.name}`);
      await interaction.reply({ content: `Removed role **${role.name}**.`, ephemeral: true });
    } else {
      if (panel.exclusive) {
        for (const other of panel.entries) {
          if (other.roleId && other.roleId !== role.id && member.roles.cache.has(other.roleId)) {
            await member.roles.remove(other.roleId).catch(() => null);
          }
        }
      }
      await member.roles.add(role);
      appendActivity(guild.id, 'roles', 'Role Added via Panel', `${interaction.user.tag} added ${role.name}`);
      await interaction.reply({ content: `Added role **${role.name}**.`, ephemeral: true });
    }
    return;
  }

  // Custom Role Adder Select Menu Interaction
  if (interaction.isStringSelectMenu() && interaction.customId.startsWith('roleadder_select:')) {
    const [, panelId] = interaction.customId.split(':');
    const panel = config.roleAdder.panels.find((p) => p.id === panelId);
    if (!panel || !member) {
      await interaction.reply({ content: 'Role panel not found.', ephemeral: true });
      return;
    }
    const chosenIds = new Set(interaction.values);
    const added: string[] = [];
    const removed: string[] = [];
    for (const entry of panel.entries) {
      if (!entry.roleId) continue;
      const role = guild.roles.cache.get(entry.roleId);
      if (!role || !role.editable) continue;
      const shouldHave = chosenIds.has(entry.id);
      const hasNow = member.roles.cache.has(role.id);
      if (shouldHave && !hasNow) {
        await member.roles.add(role);
        added.push(role.name);
      } else if (!shouldHave && hasNow) {
        await member.roles.remove(role);
        removed.push(role.name);
      }
    }
    await interaction.reply({
      content: `Updated roles.${added.length ? ` Added: ${added.join(', ')}.` : ''}${removed.length ? ` Removed: ${removed.join(', ')}.` : ''}`,
      ephemeral: true,
    });
    return;
  }

  // Slash Commands
  if (interaction.isChatInputCommand()) {
    const cmdName = interaction.commandName;
    const runtime = getOrCreateRuntime(guild.id);
    const isMod = isModeratorMember(member);
    let memberRoleIds: string[] = [];
    if (interaction.member && 'roles' in interaction.member) {
      const rolesObj = interaction.member.roles;
      if (Array.isArray(rolesObj)) {
        memberRoleIds = rolesObj;
      } else if (rolesObj && 'cache' in rolesObj) {
        memberRoleIds = Array.from(rolesObj.cache.keys());
      }
    }
    if (memberRoleIds.length === 0 && cmdName === 'customrole') {
      const fetched = await guild.members.fetch(interaction.user.id).catch(() => null);
      if (fetched) {
        memberRoleIds = Array.from(fetched.roles.cache.keys());
      }
    }
    const ctx = {
      guildId: guild.id,
      guildName: guild.name,
      memberCount: guild.memberCount,
      channelId: interaction.channelId,
      channelName: interaction.channel && 'name' in interaction.channel && interaction.channel.name ? interaction.channel.name : 'channel',
      userId: interaction.user.id,
      username: interaction.user.username,
      isModerator: isMod || interaction.user.id === guild.ownerId,
      isBooster: Boolean(member?.premiumSince),
      memberRoleIds,
    };

    // Live Custom Role Adder: /rolepanel
    if (cmdName === 'rolepanel') {
      const panelName = interaction.options.getString('name') ?? '';
      const panel =
        config.roleAdder.panels.find((p) => p.name.toLowerCase().includes(panelName.toLowerCase())) ??
        config.roleAdder.panels[0];
      if (!panel) {
        await interaction.reply({ content: 'No role panels configured.', ephemeral: true });
        return;
      }
      await interaction.reply(buildDiscordRolePanelPayload(panel));
      return;
    }

    // Live Custom Role Adder: /roleadd & /roleremove
    if (cmdName === 'roleadd' || cmdName === 'roleremove') {
      if (!member?.permissions.has(PermissionFlagsBits.ManageRoles) && !isMod) {
        await interaction.reply({ content: 'Manage Roles permission required.', ephemeral: true });
        return;
      }
      const targetUser = interaction.options.getUser('user', true);
      const roleOpt = interaction.options.getRole('role', true);
      const targetMember = await guild.members.fetch(targetUser.id).catch(() => null);
      const role = guild.roles.cache.get(roleOpt.id);
      if (!targetMember || !role || !role.editable) {
        await interaction.reply({ content: 'Cannot edit that role or member — check bot role position.', ephemeral: true });
        return;
      }
      if (cmdName === 'roleadd') {
        await targetMember.roles.add(role);
        appendActivity(guild.id, 'roles', 'Role Added', `${interaction.user.tag} added @${role.name} to ${targetUser.tag}`);
        await interaction.reply({ content: `Added role **${role.name}** to **${targetUser.username}**.` });
      } else {
        await targetMember.roles.remove(role);
        appendActivity(guild.id, 'roles', 'Role Removed', `${interaction.user.tag} removed @${role.name} from ${targetUser.tag}`);
        await interaction.reply({ content: `Removed role **${role.name}** from **${targetUser.username}**.` });
      }
      return;
    }

    // Live Custom Role Adder: /quickrole
    if (cmdName === 'quickrole') {
      const trig = interaction.options.getString('trigger', true).trim().toLowerCase();
      const qt = config.roleAdder.quickTriggers.find((q) => q.enabled && q.command.toLowerCase() === trig);
      if (!qt || !qt.roleId) {
        await interaction.reply({ content: `No enabled quick role trigger found for "${trig}" (ensure a Discord role is linked in the dashboard).`, ephemeral: true });
        return;
      }
      if (qt.requiredRoleId && !member?.roles.cache.has(qt.requiredRoleId) && !isMod) {
        await interaction.reply({ content: 'You do not have the required role to use this trigger.', ephemeral: true });
        return;
      }
      const targetUser = interaction.options.getUser('user') ?? interaction.user;
      const targetMember = await guild.members.fetch(targetUser.id).catch(() => null);
      const role = guild.roles.cache.get(qt.roleId);
      if (!targetMember || !role || !role.editable) {
        await interaction.reply({ content: 'Cannot update that role — check bot role hierarchy.', ephemeral: true });
        return;
      }
      const hasRole = targetMember.roles.cache.has(role.id);
      if (qt.mode === 'add' || (qt.mode === 'toggle' && !hasRole)) {
        await targetMember.roles.add(role);
        await interaction.reply({ content: `Added role **${role.name}** to **${targetUser.username}**.` });
      } else {
        await targetMember.roles.remove(role);
        await interaction.reply({ content: `Removed role **${role.name}** from **${targetUser.username}**.` });
      }
      appendActivity(guild.id, 'roles', 'Quick Role Trigger', `${interaction.user.tag} ran /quickrole ${trig} on ${targetUser.tag}`);
      return;
    }

    // Live Custom Personal Role Access Management: /customrole-access
    if (cmdName === 'customrole-access') {
      if (
        interaction.user.id !== guild.ownerId &&
        !member?.permissions.has(PermissionFlagsBits.Administrator) &&
        !member?.permissions.has(PermissionFlagsBits.ManageRoles)
      ) {
        await interaction.reply({
          content: 'Manage Roles or Administrator permission required.',
          ephemeral: true,
        });
        return;
      }
      const action = interaction.options.getString('action', true);
      const roleOpt = interaction.options.getRole('role');
      const allowed = config.roleAdder.customRoleCommand.allowedRoleIds ?? [];

      if (action === 'list') {
        await interaction.reply({
          content:
            allowed.length > 0
              ? `Only members with these roles can create a \`/customrole\`: ${allowed.map((id) => `<@&${id}>`).join(', ')}`
              : 'No specific roles are selected — anyone matching the booster setting can use `/customrole`.',
          ephemeral: true,
        });
        return;
      }

      if (action === 'clear') {
        config.roleAdder.customRoleCommand.allowedRoleIds = [];
        saveStore();
        appendActivity(guild.id, 'roles', 'Custom Role Access Cleared', `${interaction.user.tag} cleared allowed roles for /customrole`);
        await interaction.reply({
          content: 'Cleared all role restrictions for `/customrole`.',
          ephemeral: true,
        });
        return;
      }

      if (!roleOpt) {
        await interaction.reply({ content: 'Select a Discord role to add or remove.', ephemeral: true });
        return;
      }

      if (action === 'add') {
        if (!allowed.includes(roleOpt.id)) {
          config.roleAdder.customRoleCommand.allowedRoleIds = [...allowed, roleOpt.id];
          saveStore();
        }
        appendActivity(guild.id, 'roles', 'Custom Role Access Added', `${interaction.user.tag} allowed @${roleOpt.name} for /customrole`);
        await interaction.reply({
          content: `Added <@&${roleOpt.id}> to allowed roles for \`/customrole\`. Only selected roles can create custom roles now.`,
          ephemeral: true,
        });
      } else {
        config.roleAdder.customRoleCommand.allowedRoleIds = allowed.filter((id) => id !== roleOpt.id);
        saveStore();
        appendActivity(guild.id, 'roles', 'Custom Role Access Removed', `${interaction.user.tag} removed @${roleOpt.name} from /customrole`);
        await interaction.reply({
          content: `Removed <@&${roleOpt.id}> from allowed roles for \`/customrole\`.`,
          ephemeral: true,
        });
      }
      return;
    }

    // Live Custom Personal Role: /customrole & /customrole-delete
    if (cmdName === 'customrole' || cmdName === 'customrole-delete') {
      const targetUser = interaction.options.getUser('user') ?? interaction.user;
      const forSomeoneElse = targetUser.id !== interaction.user.id;
      const canManageOthers =
        isMod ||
        Boolean(member?.permissions.has(PermissionFlagsBits.ManageRoles)) ||
        interaction.user.id === guild.ownerId;

      await interaction.deferReply({ ephemeral: cmdName === 'customrole-delete' });

      if (forSomeoneElse && !canManageOthers) {
        await interaction.editReply({
          content: 'Manage Roles or Moderator permissions required to manage someone else’s custom role.',
        });
        return;
      }

      if (cmdName === 'customrole-delete') {
        const storedCustom = runtime.customBoosterRoles[targetUser.id];
        if (storedCustom && !storedCustom.roleId.startsWith('sim-')) {
          const existingRole = guild.roles.cache.get(storedCustom.roleId);
          if (existingRole && existingRole.editable) await existingRole.delete().catch(() => null);
        }
        delete runtime.customBoosterRoles[targetUser.id];
        saveStore();
        appendActivity(
          guild.id,
          'roles',
          'Custom Role Deleted',
          `${interaction.user.tag} removed custom role for ${targetUser.tag}`
        );
        await interaction.editReply({
          content: forSomeoneElse
            ? `Removed custom personal role for <@${targetUser.id}>.`
            : 'Removed your custom personal role.',
        });
        return;
      }

      const rname = interaction.options.getString('name', true).trim();
      const rawColor = interaction.options.getString('color')?.trim();
      if (rawColor && !/^#?[0-9a-f]{6}$/i.test(rawColor)) {
        await interaction.editReply({
          content: 'Color must be a 6-digit hex code like `#ff8fb1`.',
        });
        return;
      }
      const rcol = rawColor
        ? rawColor.startsWith('#')
          ? rawColor
          : `#${rawColor}`
        : config.roleAdder.customRoleCommand.defaultColor;

      const targetMember = forSomeoneElse
        ? await guild.members.fetch(targetUser.id).catch(() => null)
        : member ?? (await guild.members.fetch(interaction.user.id).catch(() => null));
      if (!targetMember) {
        await interaction.editReply({ content: 'Could not find that member in this server.' });
        return;
      }

      const syntheticCmd = forSomeoneElse
        ? `/customrole <@${targetUser.id}> ${rname} ${rcol}`
        : `/customrole ${rname} ${rcol}`;
      const res = simulateOrRunTextCommand(syntheticCmd, ctx);
      if (res.error) {
        await interaction.editReply({ content: res.error });
        return;
      }

      const storedCustom = runtime.customBoosterRoles[targetUser.id];
      if (storedCustom) {
        storedCustom.ownerTag = targetUser.tag;
        let role = guild.roles.cache.get(storedCustom.roleId);
        if (!role) {
          role = await guild.roles
            .create({
              name: storedCustom.name,
              color: parseHexColor(storedCustom.color),
              reason: `Custom personal role for ${targetUser.tag} (by ${interaction.user.tag})`,
            })
            .catch(() => undefined);
          if (role) {
            storedCustom.roleId = role.id;
          }
        } else if (role.editable) {
          await role
            .edit({ name: storedCustom.name, color: parseHexColor(storedCustom.color) })
            .catch(() => null);
        }
        saveStore();

        if (!role) {
          await interaction.editReply({
            content: 'I could not create the Discord role — check that I have the Manage Roles permission.',
          });
          return;
        }
        if (!targetMember.roles.cache.has(role.id)) {
          const added = await targetMember.roles.add(role).then(() => true).catch(() => false);
          if (!added) {
            await interaction.editReply({
              content: `Created **${role.name}**, but could not assign it to <@${targetUser.id}> — check my role hierarchy.`,
            });
            return;
          }
        }
      }

      await interaction.editReply({
        embeds: [
          buildRichDiscordEmbed(
            {
              title: 'Custom Role Updated',
              description: forSomeoneElse
                ? `Created & gave custom role **${rname}** (\`${rcol}\`) to <@${targetUser.id}>.`
                : `Created & equipped personal role **${rname}** with color \`${rcol}\`.`,
              color: rcol,
            },
            config.embedTheme
          ),
        ],
      });
      return;
    }

    // Live Greed Moderation Slash Commands
    if (cmdName === 'kick' || cmdName === 'ban' || cmdName === 'mute' || cmdName === 'unmute' || cmdName === 'purge') {
      if (!isMod) {
        await interaction.reply({ content: 'Moderator permissions required.', ephemeral: true });
        return;
      }
      if (cmdName === 'purge') {
        const amount = interaction.options.getInteger('amount', true);
        if (interaction.channel && 'bulkDelete' in interaction.channel) {
          await interaction.channel.bulkDelete(amount, true).catch(() => null);
          recordModCase(guild.id, 'purge', interaction.channelId, `#${ctx.channelName}`, interaction.user.id, interaction.user.tag, `Purged ${amount} messages`);
          await interaction.reply({ content: `Deleted up to **${amount}** messages.`, ephemeral: true });
        } else {
          await interaction.reply({ content: 'Cannot bulk delete in this channel.', ephemeral: true });
        }
        return;
      }
      const targetUser = interaction.options.getUser('user', true);
      const targetMember = await guild.members.fetch(targetUser.id).catch(() => null);
      if (!targetMember) {
        await interaction.reply({ content: 'Member not found in this server.', ephemeral: true });
        return;
      }
      const reason = interaction.options.getString('reason') ?? config.moderation.defaultReason;
      if (cmdName === 'kick') {
        if (!targetMember.kickable) {
          await interaction.reply({ content: 'I cannot kick this member.', ephemeral: true });
          return;
        }
        await targetMember.kick(reason);
        recordModCase(guild.id, 'kick', targetMember.id, targetUser.tag, interaction.user.id, interaction.user.tag, reason);
        await interaction.reply({ content: `Kicked **${targetUser.tag}** · ${reason}` });
      } else if (cmdName === 'ban') {
        if (!targetMember.bannable) {
          await interaction.reply({ content: 'I cannot ban this member.', ephemeral: true });
          return;
        }
        await targetMember.ban({ reason });
        recordModCase(guild.id, 'ban', targetMember.id, targetUser.tag, interaction.user.id, interaction.user.tag, reason);
        await interaction.reply({ content: `Banned **${targetUser.tag}** · ${reason}` });
      } else if (cmdName === 'mute') {
        if (!targetMember.moderatable) {
          await interaction.reply({ content: 'I cannot timeout this member.', ephemeral: true });
          return;
        }
        const mins = interaction.options.getInteger('minutes') ?? config.moderation.muteDurationMinutes;
        await targetMember.timeout(mins * 60_000, reason);
        recordModCase(guild.id, 'mute', targetMember.id, targetUser.tag, interaction.user.id, interaction.user.tag, `${mins}m · ${reason}`);
        await interaction.reply({ content: `Timed out **${targetUser.tag}** for **${mins}m** · ${reason}` });
      } else if (cmdName === 'unmute') {
        if (!targetMember.moderatable) {
          await interaction.reply({ content: 'I cannot untimeout this member.', ephemeral: true });
          return;
        }
        await targetMember.timeout(null);
        recordModCase(guild.id, 'unmute', targetMember.id, targetUser.tag, interaction.user.id, interaction.user.tag, 'Timeout removed');
        await interaction.reply({ content: `Removed timeout for **${targetUser.tag}**.` });
      }
      return;
    }

    // Bleed Antinuke Whitelist Management
    if (cmdName === 'whitelist') {
      if (interaction.user.id !== guild.ownerId && !member?.permissions.has(PermissionFlagsBits.Administrator)) {
        await interaction.reply({ content: 'Only the server owner or administrators can manage the antinuke whitelist.', ephemeral: true });
        return;
      }
      const action = interaction.options.getString('action', true);
      const targetUser = interaction.options.getUser('user');
      if (action === 'list') {
        const list = config.antinuke.whitelistedUserIds;
        await interaction.reply({
          content: list.length ? `Whitelisted IDs: ${list.map((id) => `<@${id}> (\`${id}\`)`).join(', ')}` : 'Antinuke whitelist is empty.',
          ephemeral: true,
        });
        return;
      }
      if (!targetUser) {
        await interaction.reply({ content: 'Select a user to add or remove.', ephemeral: true });
        return;
      }
      if (action === 'add') {
        if (!config.antinuke.whitelistedUserIds.includes(targetUser.id)) {
          config.antinuke.whitelistedUserIds.push(targetUser.id);
          saveStore();
        }
        await interaction.reply({ content: `Added **${targetUser.tag}** to antinuke whitelist.`, ephemeral: true });
      } else {
        config.antinuke.whitelistedUserIds = config.antinuke.whitelistedUserIds.filter((id) => id !== targetUser.id);
        saveStore();
        await interaction.reply({ content: `Removed **${targetUser.tag}** from antinuke whitelist.`, ephemeral: true });
      }
      return;
    }

    // Live /userinfo & /serverinfo
    if (cmdName === 'userinfo') {
      const targetUser = interaction.options.getUser('user') ?? interaction.user;
      const targetMember = await guild.members.fetch(targetUser.id).catch(() => null);
      const rolesList = targetMember
        ? targetMember.roles.cache.filter((r) => r.id !== guild.id).map((r) => `<@&${r.id}>`).slice(0, 12).join(' ') || 'None'
        : 'Unavailable';
      await interaction.reply({
        embeds: [
          new EmbedBuilder()
            .setTitle(targetUser.tag)
            .setThumbnail(targetUser.displayAvatarURL())
            .addFields(
              { name: 'User ID', value: `\`${targetUser.id}\``, inline: true },
              { name: 'Created', value: `<t:${Math.floor(targetUser.createdTimestamp / 1000)}:R>`, inline: true },
              { name: 'Roles', value: rolesList }
            )
            .setColor(0x6366f1),
        ],
      });
      return;
    }

    if (cmdName === 'serverinfo') {
      await interaction.reply({
        embeds: [
          new EmbedBuilder()
            .setTitle(guild.name)
            .setThumbnail(guild.iconURL())
            .addFields(
              { name: 'Members', value: String(guild.memberCount), inline: true },
              { name: 'Roles', value: String(guild.roles.cache.size), inline: true },
              { name: 'Channels', value: String(guild.channels.cache.size), inline: true },
              { name: 'Boost Level', value: `Tier ${guild.premiumTier} (${guild.premiumSubscriptionCount ?? 0} boosts)`, inline: true }
            )
            .setColor(0x6366f1),
        ],
      });
      return;
    }

    // Shared Command Engine Slash Commands
    let synthetic = `/${cmdName}`;
    if (cmdName === 'bal') {
      const u = interaction.options.getUser('user');
      if (u && u.id !== interaction.user.id) {
        const acc = getOrCreateBalance(guild.id, u.id, u.username, config);
        const sym = config.economy.currencySymbol;
        const cname = config.economy.currencyName;
        await interaction.reply({
          embeds: [
            new EmbedBuilder()
              .setTitle(`${acc.username}'s Balance`)
              .setDescription(`**Wallet:** ${sym} ${acc.wallet.toLocaleString('en-US')} ${cname}\n**Bank:** ${sym} ${acc.bank.toLocaleString('en-US')} ${cname}`)
              .setColor(0x818cf8),
          ],
        });
        return;
      }
    } else if (cmdName === 'buy') {
      synthetic = `/buy ${interaction.options.getString('item', true)}`;
    } else if (cmdName === 'pay') {
      const target = interaction.options.getUser('user', true);
      const amount = interaction.options.getInteger('amount', true);
      const sender = getOrCreateBalance(guild.id, interaction.user.id, interaction.user.username, config);
      if (sender.wallet < amount) {
        await interaction.reply({ content: 'Insufficient wallet balance.', ephemeral: true });
        return;
      }
      const receiver = getOrCreateBalance(guild.id, target.id, target.username, config);
      sender.wallet -= amount;
      receiver.wallet += amount;
      saveStore();
      await interaction.reply({
        content: `Sent **${config.economy.currencySymbol} ${amount.toLocaleString('en-US')} ${config.economy.currencyName}** to <@${target.id}>.`,
      });
      return;
    } else if (cmdName === 'slots') {
      synthetic = `/slots ${interaction.options.getInteger('amount', true)}`;
    } else if (cmdName === 'chat-reset') {
      clearChannelChatHistory(guild.id, interaction.channelId);
      await interaction.reply({ content: 'okie beh fresh start na memory q d2 sa channel~', ephemeral: true });
      return;
    } else if (cmdName === 'chat') {
      if (!config.aiChat?.enabled) {
        await interaction.reply({ content: 'AI chat is currently disabled in this server.', ephemeral: true });
        return;
      }
      const userMsg = interaction.options.getString('message', true).trim();
      await interaction.deferReply();
      try {
        const reply = await generateBotChatReply({
          guildId: guild.id,
          guildName: guild.name,
          channelId: interaction.channelId,
          username: interaction.user.username,
          userMessage: userMsg,
        });
        appendActivity(guild.id, 'system', 'AI Chat (/chat)', `Replied to ${interaction.user.tag}`);
        await interaction.editReply({
          content: `> ${userMsg.slice(0, 120)}\n${reply}`,
        });
      } catch (err) {
        const errMsg = err instanceof Error ? err.message : 'Failed to generate reply.';
        await interaction.editReply({ content: `Chat unavailable: ${errMsg}` });
      }
      return;
    } else if (cmdName === 'autoresponder') {
      const sub = interaction.options.getSubcommand();
      if (sub === 'list') {
        synthetic = '/autoresponder list';
      } else if (sub === 'delete') {
        if (
          !isMod &&
          interaction.user.id !== guild.ownerId &&
          !member?.permissions.has(PermissionFlagsBits.ManageGuild)
        ) {
          await interaction.reply({ content: 'Moderator or Manage Server permissions required.', ephemeral: true });
          return;
        }
        const trig = interaction.options.getString('trigger', true).trim().toLowerCase();
        const before = config.autoresponders.length;
        config.autoresponders = config.autoresponders.filter((a) => a.trigger.toLowerCase() !== trig);
        if (config.autoresponders.length === before) {
          await interaction.reply({ content: `No autoresponder found matching "${trig}".`, ephemeral: true });
          return;
        }
        saveStore();
        appendActivity(guild.id, 'mimu', 'Autoresponder Deleted', `${interaction.user.tag} removed "${trig}"`);
        await interaction.reply({ content: `Deleted autoresponder \`${trig}\`.`, ephemeral: true });
        return;
      } else if (sub === 'create') {
        if (
          !isMod &&
          interaction.user.id !== guild.ownerId &&
          !member?.permissions.has(PermissionFlagsBits.ManageGuild)
        ) {
          await interaction.reply({ content: 'Moderator or Manage Server permissions required.', ephemeral: true });
          return;
        }
        const trigger = interaction.options.getString('trigger', true).trim();
        const response = interaction.options.getString('response', true).trim();
        const matchRaw = interaction.options.getString('match') ?? 'contains';
        const matchType: MatchType =
          matchRaw === 'exact' || matchRaw === 'startsWith' ? matchRaw : 'contains';
        const embedEnabled = interaction.options.getBoolean('embed') ?? false;
        const embedTitle = interaction.options.getString('title') ?? '';
        const rawColor = interaction.options.getString('color') ?? '';
        const embedColor = /^#[0-9a-f]{6}$/i.test(rawColor.trim())
          ? rawColor.trim()
          : config.embedTheme?.primaryColor || '#6366f1';

        const existingIdx = config.autoresponders.findIndex(
          (a) => a.trigger.toLowerCase() === trigger.toLowerCase()
        );
        const created = {
          id: existingIdx >= 0 ? config.autoresponders[existingIdx].id : `ar-${Date.now()}`,
          trigger,
          matchType,
          response: embedEnabled ? '' : response,
          embedEnabled,
          embedTitle: embedEnabled ? embedTitle || trigger : '',
          embedDescription: embedEnabled ? response : '',
          embedColor,
          embedFooter: '',
          enabled: true,
        };
        if (existingIdx >= 0) {
          config.autoresponders[existingIdx] = created;
        } else {
          config.autoresponders.push(created);
        }
        saveStore();
        appendActivity(guild.id, 'mimu', 'Autoresponder Created', `${interaction.user.tag} created "${trigger}"`);
        await interaction.reply({
          embeds: [
            buildRichDiscordEmbed(
              {
                title: existingIdx >= 0 ? 'Autoresponder Updated' : 'Autoresponder Created',
                description: `**Trigger:** \`${trigger}\` (${matchType})\n**Mode:** ${embedEnabled ? 'Embed' : 'Text'}\n**Response:** ${response}`,
                color: config.embedTheme?.successColor || '#16a34a',
              },
              config.embedTheme
            ),
          ],
          ephemeral: true,
        });
        return;
      } else {
        synthetic = `/autoresponder run ${interaction.options.getString('phrase', true)}`;
      }
    } else if (cmdName === 'warn') {
      const target = interaction.options.getUser('user', true);
      const reason = interaction.options.getString('reason') ?? '';
      synthetic = `/warn ${target.username} ${reason}`;
    } else if (cmdName === 'warnings') {
      const target = interaction.options.getUser('user') ?? interaction.user;
      synthetic = `/warnings ${target.username}`;
    } else if (cmdName === 'clearwarns') {
      const target = interaction.options.getUser('user', true);
      synthetic = `/clearwarns ${target.username}`;
    } else if (cmdName === 'afk') {
      synthetic = `/afk ${interaction.options.getString('reason') ?? ''}`;
    } else if (cmdName === 'embed') {
      synthetic = `/embed ${interaction.options.getString('name', true)}`;
    }

    const res = simulateOrRunTextCommand(synthetic, ctx);
    if (res.error) {
      await interaction.reply({ content: res.error, ephemeral: true });
      return;
    }

    // Assign role reward if /buy succeeded
    if (cmdName === 'buy' && res.assignedRoles && member) {
      const query = interaction.options.getString('item', true).toLowerCase();
      const item = config.shopItems.find((i) => i.name.toLowerCase().includes(query));
      if (item?.roleId) {
        const role = guild.roles.cache.get(item.roleId);
        if (role && role.editable) {
          await member.roles.add(role).catch(() => null);
        }
      }
    }

    const embed = res.embed ? buildRichDiscordEmbed(res.embed, config.embedTheme) : null;

    await interaction.reply({
      content: res.replyText || undefined,
      embeds: embed ? [embed] : undefined,
    });
  }
}

async function connectWithIntents(token: string, withMessageContent: boolean): Promise<void> {
  const intents = [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildModeration,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.GuildMessageReactions,
  ];
  if (withMessageContent) {
    intents.push(GatewayIntentBits.MessageContent);
  }

  const bot = new Client({ intents });

  bot.once('clientReady', async (readyClient) => {
    connecting = false;
    connectStartedAt = 0;
    disconnectedSince = 0;
    lastError = null;
    messageContentEnabled = withMessageContent;
    for (const [, guild] of readyClient.guilds.cache) {
      getOrCreateGuildConfig(guild.id, guild.name);
      appendActivity(
        guild.id,
        'system',
        'Bot Connected',
        `Online as ${readyClient.user.tag} (${withMessageContent ? 'auto-triggers + / commands ready' : '/ commands ready'})`
      );
    }
    await registerSlashCommands(readyClient);
  });

  bot.on('guildCreate', (guild) => {
    getOrCreateGuildConfig(guild.id, guild.name);
    appendActivity(guild.id, 'system', 'Joined Server', `Connected to ${guild.name}`);
    void registerSlashCommandsForGuild(bot, guild.id);
  });

  bot.on('messageCreate', (msg) => {
    void handleLiveTextMessage(msg);
  });

  bot.on('messageDelete', (msg: Message | PartialMessage) => {
    if (!msg.guild || msg.author?.bot) return;
    const runtime = getOrCreateRuntime(msg.guild.id);
    runtime.snipes[msg.channelId] = {
      channelId: msg.channelId,
      channelName: 'name' in msg.channel && msg.channel.name ? msg.channel.name : msg.channelId,
      content: msg.content ?? '',
      authorId: msg.author?.id ?? 'unknown',
      authorTag: msg.author?.tag ?? 'Unknown User',
      deletedAt: Date.now(),
      attachments: msg.attachments ? Array.from(msg.attachments.values()).map((a) => a.url) : [],
    };
    saveStore();
  });

  bot.on('guildMemberAdd', async (member) => {
    const guild = member.guild;
    const config = getOrCreateGuildConfig(guild.id, guild.name);

    // Antinuke unauthorized bot check
    if (member.user.bot && config.antinuke.enabled && config.antinuke.blockUnauthorizedBots) {
      const logs = await guild.fetchAuditLogs({ limit: 1, type: AuditLogEvent.BotAdd }).catch(() => null);
      const entry = logs?.entries.first();
      const execId = entry?.executor?.id;
      if (execId && execId !== guild.ownerId && !config.antinuke.whitelistedUserIds.includes(execId)) {
        if (member.kickable) {
          await member.kick('Server Antinuke: unauthorized bot addition').catch(() => null);
          appendActivity(guild.id, 'bleed', 'Blocked Unauthorized Bot', `Kicked bot ${member.user.tag}`);
          return;
        }
      }
    }

    // Welcome AutoRoles
    for (const roleId of config.welcome.autoRoleIds) {
      const role = guild.roles.cache.get(roleId);
      if (role && role.editable) {
        await member.roles.add(role).catch(() => null);
      }
    }

    // Mimu-style Welcome Embed
    if (config.welcome.enabled && config.welcome.channelId) {
      const ch = guild.channels.cache.get(config.welcome.channelId);
      if (ch && ch.isTextBased()) {
        const ctx = {
          guildId: guild.id,
          guildName: guild.name,
          memberCount: guild.memberCount,
          channelId: ch.id,
          channelName: ch.name,
          userId: member.id,
          username: member.user.username,
          isModerator: false,
          isBooster: false,
        };
        const account = getOrCreateBalance(guild.id, member.id, member.user.username, config);
        const content = config.welcome.message
          ? interpolateVariables(config.welcome.message, ctx, config, account)
          : undefined;
        const embed = config.welcome.embedEnabled
          ? new EmbedBuilder()
              .setTitle(interpolateVariables(config.welcome.embedTitle, ctx, config, account))
              .setDescription(interpolateVariables(config.welcome.embedDescription, ctx, config, account))
              .setColor(parseHexColor(config.welcome.embedColor || '#6366f1'))
              .setThumbnail(member.user.displayAvatarURL())
              .setFooter({ text: interpolateVariables(config.welcome.embedFooter, ctx, config, account) })
          : null;
        await ch.send({ content, embeds: embed ? [embed] : undefined }).catch(() => null);
      }
    }
  });

  bot.on('guildMemberRemove', async (member) => {
    const guild = member.guild;
    const config = getOrCreateGuildConfig(guild.id, guild.name);
    await handleAntinukeAction(guild, 'kick', AuditLogEvent.MemberKick, config.antinuke.maxKicksPerMin);

    if (config.leave.enabled && config.leave.channelId) {
      const ch = guild.channels.cache.get(config.leave.channelId);
      if (ch && ch.isTextBased()) {
        const msg = config.leave.message
          .replace(/\{user\.name\}/gi, member.user.username)
          .replace(/\{user\}/gi, member.user.username)
          .replace(/\{server\}/gi, guild.name);
        await ch.send(msg).catch(() => null);
      }
    }
  });

  bot.on('guildBanAdd', async (ban) => {
    const config = getOrCreateGuildConfig(ban.guild.id, ban.guild.name);
    await handleAntinukeAction(ban.guild, 'ban', AuditLogEvent.MemberBanAdd, config.antinuke.maxBansPerMin);
  });

  bot.on('channelDelete', async (channel) => {
    if (!('guild' in channel) || !channel.guild) return;
    const config = getOrCreateGuildConfig(channel.guild.id, channel.guild.name);
    await handleAntinukeAction(
      channel.guild,
      'channelDelete',
      AuditLogEvent.ChannelDelete,
      config.antinuke.maxChannelDeletesPerMin
    );
  });

  bot.on('roleDelete', async (role) => {
    const config = getOrCreateGuildConfig(role.guild.id, role.guild.name);
    await handleAntinukeAction(
      role.guild,
      'roleDelete',
      AuditLogEvent.RoleDelete,
      config.antinuke.maxRoleDeletesPerMin
    );
  });

  bot.on('messageReactionAdd', async (reaction) => {
    const msg = reaction.message.partial ? await reaction.message.fetch().catch(() => null) : reaction.message;
    if (!msg || !msg.guild || msg.author?.bot) return;
    const config = getOrCreateGuildConfig(msg.guild.id, msg.guild.name);
    if (!config.starboard.enabled || !config.starboard.channelId) return;
    if (reaction.emoji.name !== config.starboard.emoji) return;
    if ((reaction.count ?? 0) < config.starboard.threshold) return;
    if (starboardedIds.has(msg.id)) return;

    const sbChannel = msg.guild.channels.cache.get(config.starboard.channelId);
    if (sbChannel && sbChannel.isTextBased()) {
      starboardedIds.add(msg.id);
      await sbChannel.send({
        content: `${config.starboard.emoji} **${reaction.count}** · <#${msg.channelId}>`,
        embeds: [
          new EmbedBuilder()
            .setAuthor({ name: msg.author?.tag ?? 'Member', iconURL: msg.author?.displayAvatarURL() })
            .setDescription(msg.content || '(media attachment)')
            .setColor(0xf59e0b)
            .addFields({ name: 'Source', value: `[Jump to message](${msg.url})` }),
        ],
      }).catch(() => null);
    }
  });

  bot.on('interactionCreate', (interaction) => {
    void handleInteraction(interaction);
  });

  bot.on('error', (err) => {
    lastError = err.message;
  });

  bot.on('shardError', (err) => {
    lastError = err.message;
  });

  bot.on('shardReady', () => {
    disconnectedSince = 0;
    lastError = null;
  });

  bot.on('shardResume', () => {
    disconnectedSince = 0;
    lastError = null;
  });

  bot.on('shardReconnecting', () => {
    if (!disconnectedSince) disconnectedSince = Date.now();
    lastError = 'Discord Gateway reconnecting...';
  });

  bot.on('shardDisconnect', (event) => {
    if (!disconnectedSince) disconnectedSince = Date.now();
    lastError = `Discord Gateway disconnected (code ${event.code}); recovering...`;
  });

  bot.on('invalidated', () => {
    const old = client;
    client = null;
    connecting = false;
    connectStartedAt = 0;
    disconnectedSince = 0;
    lastError = 'Discord Gateway session invalidated; reconnecting...';
    if (old) {
      void old.destroy().catch(() => null);
    }
    setTimeout(() => {
      void startDiscordBot();
    }, 5_000);
  });

  client = bot;
  try {
    await bot.login(token);
  } catch (err) {
    client = null;
    connectStartedAt = 0;
    await bot.destroy().catch(() => null);
    throw err;
  }
}

function ensureBackgroundLoops(): void {
  if (backgroundLoopsStarted) return;
  backgroundLoopsStarted = true;

  setInterval(() => {
    void (async () => {
      const token = process.env.DISCORD_BOT_TOKEN?.trim();
      const hasToken = Boolean(token && token !== 'MY_DISCORD_BOT_TOKEN');
      const now = Date.now();

      // 0. Unstick hung login attempts
      if (connecting && connectStartedAt > 0 && now - connectStartedAt > 35_000) {
        connecting = false;
        connectStartedAt = 0;
        const stale = client;
        client = null;
        if (stale) {
          await stale.destroy().catch(() => null);
        }
      }

      // 1. Gateway watchdog: auto-reconnect if WebSocket dropped while idle or stale
      if (hasToken && !connecting) {
        if (!client) {
          await startDiscordBot();
          return;
        }
        if (!client.isReady()) {
          if (!disconnectedSince) {
            disconnectedSince = now;
          }
          if (now - disconnectedSince >= 20_000) {
            const stale = client;
            client = null;
            disconnectedSince = 0;
            await stale.destroy().catch(() => null);
            await startDiscordBot();
            return;
          }
          return;
        }
        disconnectedSince = 0;
      }

      if (!client || !client.isReady()) return;

      // 2. Spontaneous idle conversation starters across active servers
      for (const guild of client.guilds.cache.values()) {
        const config = getOrCreateGuildConfig(guild.id, guild.name);
        const aiCfg = config.aiChat;
        if (!aiCfg?.enabled || !aiCfg.randomChatEnabled || (aiCfg.randomIdleMinutes ?? 30) <= 0) {
          continue;
        }

        let targetChannelId = '';
        if (aiCfg.channelId?.trim()) {
          targetChannelId = aiCfg.channelId.trim();
        } else {
          const active = lastActiveChannelByGuild.get(guild.id);
          if (active && now - active.lastHumanAt < 6 * 60 * 60_000) {
            targetChannelId = active.channelId;
          }
        }

        if (!targetChannelId) continue;
        if (lastBotWasLastSpeaker.get(targetChannelId)) continue;

        const idleMs = Math.max(1, aiCfg.randomIdleMinutes) * 60_000;
        const lastAt = lastRandomChatAt.get(targetChannelId) ?? 0;
        if (now - lastAt < idleMs) continue;

        // Organic jitter so messages don't fire on a rigid clock
        if (Math.random() > 0.4) continue;

        const channel = guild.channels.cache.get(targetChannelId);
        if (!channel || !channel.isTextBased() || !channel.isSendable()) continue;
        const chName = 'name' in channel && channel.name ? channel.name : 'chat';
        if (!isEligibleRandomChannel(chName, channel.id, aiCfg.channelId ?? '')) continue;

        lastRandomChatAt.set(targetChannelId, now);
        try {
          const messageText = await generateSpontaneousStarter({
            guildId: guild.id,
            guildName: guild.name,
            channelId: channel.id,
          });
          if (!messageText) continue;
          lastBotWasLastSpeaker.set(targetChannelId, true);
          await channel.send(messageText).catch(() => null);
          appendActivity(
            guild.id,
            'system',
            'Spontaneous Bot Chat',
            `Started random chat in #${chName}`
          );
        } catch {
          // Skip silently on transient AI errors
        }
      }
    })();
  }, 30_000);
}

export async function startDiscordBot(): Promise<void> {
  ensureBackgroundLoops();
  const token = process.env.DISCORD_BOT_TOKEN?.trim();
  if (!token || token === 'MY_DISCORD_BOT_TOKEN') {
    lastError = null;
    return;
  }
  if (connecting) return;
  if (client) {
    if (client.isReady()) return;
    const stale = client;
    client = null;
    await stale.destroy().catch(() => null);
  }

  connecting = true;
  connectStartedAt = Date.now();
  lastError = null;

  try {
    await connectWithIntents(token, true);
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (msg.toLowerCase().includes('disallowed intents') || msg.includes('4014')) {
      messageContentEnabled = false;
      try {
        await connectWithIntents(token, false);
        return;
      } catch (fallbackErr) {
        connecting = false;
        connectStartedAt = 0;
        client = null;
        lastError = fallbackErr instanceof Error ? fallbackErr.message : 'Failed to login with DISCORD_BOT_TOKEN';
        return;
      }
    }
    connecting = false;
    connectStartedAt = 0;
    client = null;
    lastError = msg || 'Failed to login with DISCORD_BOT_TOKEN';
  }
}

export async function restartDiscordBot(): Promise<BotStatusSnapshot> {
  if (client) {
    await client.destroy().catch(() => null);
    client = null;
  }
  connecting = false;
  connectStartedAt = 0;
  disconnectedSince = 0;
  await startDiscordBot();
  return getBotStatusSnapshot();
}

export async function createOrUpdateCustomRoleForMember(
  guildId: string,
  params: { targetInput: string; roleName: string; color: string }
): Promise<{ ok: boolean; error?: string; message?: string }> {
  if (!client || !client.isReady()) {
    return {
      ok: false,
      error: 'Bot is currently offline — reconnect the bot first so it can create and assign the Discord role.',
    };
  }
  const guild = client.guilds.cache.get(guildId);
  if (!guild) {
    return { ok: false, error: 'Server not found in bot cache.' };
  }

  const roleName = params.roleName.trim().slice(0, 100);
  if (!roleName) {
    return { ok: false, error: 'Enter a role name.' };
  }

  const rawColor = params.color.trim();
  const config = getOrCreateGuildConfig(guildId, guild.name);
  const color = /^#?[0-9a-f]{6}$/i.test(rawColor)
    ? (rawColor.startsWith('#') ? rawColor : `#${rawColor}`)
    : config.roleAdder.customRoleCommand.defaultColor || '#f472b6';

  const cleanedTarget = params.targetInput.trim().replace(/^<@!?(\d+)>$/, '$1').replace(/^@/, '');
  if (!cleanedTarget) {
    return { ok: false, error: 'Enter a member Discord User ID or username.' };
  }

  let targetMember: GuildMember | null = null;
  if (/^\d{16,22}$/.test(cleanedTarget)) {
    targetMember = await guild.members.fetch(cleanedTarget).catch(() => null);
  } else {
    const queryLower = cleanedTarget.toLowerCase();
    targetMember =
      guild.members.cache.find(
        (m) =>
          m.user.username.toLowerCase() === queryLower ||
          m.user.tag.toLowerCase() === queryLower ||
          m.displayName.toLowerCase() === queryLower
      ) ?? null;
    if (!targetMember) {
      const searched = await guild.members.search({ query: cleanedTarget, limit: 10 }).catch(() => null);
      if (searched && searched.size > 0) {
        targetMember =
          searched.find(
            (m) =>
              m.user.username.toLowerCase() === queryLower ||
              m.user.tag.toLowerCase() === queryLower ||
              m.displayName.toLowerCase() === queryLower
          ) ?? searched.first() ?? null;
      }
    }
  }

  if (!targetMember) {
    return {
      ok: false,
      error: 'Member not found in this server. Try pasting their Discord User ID.',
    };
  }

  const runtime = getOrCreateRuntime(guildId);
  const existing = runtime.customBoosterRoles[targetMember.id];
  let role = existing && !existing.roleId.startsWith('sim-')
    ? guild.roles.cache.get(existing.roleId)
    : undefined;

  if (!role) {
    role = await guild.roles
      .create({
        name: roleName,
        color: parseHexColor(color),
        reason: `Dashboard custom role for ${targetMember.user.tag}`,
      })
      .catch(() => undefined);
  } else if (role.editable) {
    await role.edit({ name: roleName, color: parseHexColor(color) }).catch(() => null);
  } else {
    return { ok: false, error: 'Cannot edit that role — check the bot’s role position in Discord.' };
  }

  if (!role) {
    return {
      ok: false,
      error: 'Could not create the Discord role — ensure the bot has Manage Roles permission.',
    };
  }

  if (!targetMember.roles.cache.has(role.id)) {
    const assigned = await targetMember.roles.add(role).then(() => true).catch(() => false);
    if (!assigned) {
      return {
        ok: false,
        error: 'Created the role, but could not assign it — ensure the bot’s highest role is above custom roles.',
      };
    }
  }

  runtime.customBoosterRoles[targetMember.id] = {
    roleId: role.id,
    name: roleName,
    color,
    ownerId: targetMember.id,
    ownerTag: targetMember.user.tag,
  };
  saveStore();
  appendActivity(
    guildId,
    'roles',
    'Custom Role Created',
    `Dashboard created "${roleName}" (${color}) for ${targetMember.user.tag}`
  );

  return {
    ok: true,
    message: `Created & gave "${roleName}" to ${targetMember.user.tag}.`,
  };
}

export async function deleteCustomRoleForMember(
  guildId: string,
  ownerId: string
): Promise<{ ok: boolean; error?: string }> {
  const runtime = getOrCreateRuntime(guildId);
  const existing = runtime.customBoosterRoles[ownerId];
  if (!existing) {
    return { ok: false, error: 'Custom role not found.' };
  }

  if (client && client.isReady() && !existing.roleId.startsWith('sim-')) {
    const guild = client.guilds.cache.get(guildId);
    const role = guild?.roles.cache.get(existing.roleId);
    if (role && role.editable) {
      await role.delete().catch(() => null);
    }
  }

  delete runtime.customBoosterRoles[ownerId];
  saveStore();
  appendActivity(
    guildId,
    'roles',
    'Custom Role Deleted',
    `Removed custom role "${existing.name}" for ${existing.ownerTag}`
  );
  return { ok: true };
}

export function getBotStatusSnapshot(): BotStatusSnapshot {
  const token = process.env.DISCORD_BOT_TOKEN?.trim();
  const hasToken = Boolean(token && token !== 'MY_DISCORD_BOT_TOKEN');
  const isReady = Boolean(client && client.isReady());

  const guilds: LiveGuildInfo[] = isReady && client
    ? Array.from(client.guilds.cache.values()).map((g) => ({
        id: g.id,
        name: g.name,
        memberCount: g.memberCount,
        iconUrl: g.iconURL(),
        channels: Array.from(g.channels.cache.values())
          .filter((c) => c.type === ChannelType.GuildText || c.type === ChannelType.GuildAnnouncement)
          .map((c) => ({ id: c.id, name: c.name, type: c.type })),
        roles: Array.from(g.roles.cache.values())
          .filter((r) => r.id !== g.id)
          .sort((a, b) => b.position - a.position)
          .map((r) => ({
            id: r.id,
            name: r.name,
            color: r.hexColor,
            position: r.position,
            managed: r.managed,
          })),
      }))
    : [];

  return {
    connected: isReady,
    connecting,
    hasToken,
    messageContentEnabled,
    botTag: isReady && client?.user ? client.user.tag : null,
    botId: isReady && client?.user ? client.user.id : null,
    botAvatarUrl: isReady && client?.user ? client.user.displayAvatarURL() : null,
    uptimeMs: isReady && client?.uptime ? client.uptime : 0,
    pingMs: isReady && client ? Math.round(client.ws.ping) : null,
    lastError,
    guilds,
  };
}
