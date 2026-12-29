export type MatchType = 'exact' | 'contains' | 'startsWith';
export type AntinukePunishment = 'strip_roles' | 'kick' | 'ban';
export type RolePanelMode = 'buttons' | 'dropdown';
export type ButtonVariant = 'Primary' | 'Secondary' | 'Success' | 'Danger';
export type QuickTriggerMode = 'toggle' | 'add' | 'remove';
export type ModCaseType = 'warn' | 'mute' | 'kick' | 'ban' | 'unmute' | 'purge' | 'antinuke';
export type ActivityCategory = 'mimu' | 'greed' | 'bleed' | 'roles' | 'system';

export interface ShopItem {
  id: string;
  name: string;
  description: string;
  price: number;
  roleId: string;
  roleName: string;
  emoji: string;
  stock: number | null;
}

export interface EmbedField {
  id: string;
  name: string;
  value: string;
  inline: boolean;
}

export interface CustomEmbed {
  id: string;
  name: string;
  channelId: string;
  content: string;
  authorName: string;
  authorIconUrl: string;
  title: string;
  titleUrl: string;
  description: string;
  color: string;
  thumbnailUrl: string;
  imageUrl: string;
  footerText: string;
  footerIconUrl: string;
  timestamp: boolean;
  fields: EmbedField[];
}

export interface EmbedTheme {
  primaryColor: string;
  successColor: string;
  warningColor: string;
  errorColor: string;
  footerText: string;
  footerIconUrl: string;
  showTimestamp: boolean;
}

export interface Autoresponder {
  id: string;
  trigger: string;
  matchType: MatchType;
  response: string;
  embedEnabled: boolean;
  embedAuthorName?: string;
  embedAuthorIconUrl?: string;
  embedTitle: string;
  embedTitleUrl?: string;
  embedDescription: string;
  embedColor: string;
  embedThumbnailUrl?: string;
  embedImageUrl?: string;
  embedFooter: string;
  embedFooterIconUrl?: string;
  embedTimestamp?: boolean;
  enabled: boolean;
}

export interface RolePanelEntry {
  id: string;
  roleId: string;
  roleName: string;
  label: string;
  emoji: string;
  style: ButtonVariant;
  description: string;
}

export interface RolePanel {
  id: string;
  name: string;
  channelId: string;
  messageId: string;
  authorName?: string;
  authorIconUrl?: string;
  title: string;
  titleUrl?: string;
  description: string;
  color: string;
  thumbnailUrl?: string;
  imageUrl?: string;
  footerText?: string;
  footerIconUrl?: string;
  timestamp?: boolean;
  fields?: EmbedField[];
  mode: RolePanelMode;
  exclusive: boolean;
  entries: RolePanelEntry[];
}

export interface QuickRoleTrigger {
  id: string;
  command: string;
  roleId: string;
  roleName: string;
  mode: QuickTriggerMode;
  requiredRoleId: string;
  enabled: boolean;
}

export interface GuildConfig {
  guildId: string;
  guildName: string;
  prefix: string;
  economy: {
    enabled: boolean;
    currencyName: string;
    currencySymbol: string;
    dailyMin: number;
    dailyMax: number;
    workMin: number;
    workMax: number;
    workCooldownSec: number;
    startBalance: number;
  };
  shopItems: ShopItem[];
  autoresponders: Autoresponder[];
  welcome: {
    enabled: boolean;
    channelId: string;
    message: string;
    embedEnabled: boolean;
    embedAuthorName?: string;
    embedAuthorIconUrl?: string;
    embedTitle: string;
    embedDescription: string;
    embedColor: string;
    embedThumbnailUrl?: string;
    embedImageUrl?: string;
    embedFooter: string;
    embedFooterIconUrl?: string;
    embedTimestamp?: boolean;
    autoRoleIds: string[];
  };
  customEmbeds: CustomEmbed[];
  embedTheme: EmbedTheme;
  leave: {
    enabled: boolean;
    channelId: string;
    message: string;
  };
  moderation: {
    modLogChannelId: string;
    dmOnPunish: boolean;
    maxWarnsBeforeMute: number;
    muteDurationMinutes: number;
    defaultReason: string;
  };
  antinuke: {
    enabled: boolean;
    logChannelId: string;
    maxBansPerMin: number;
    maxKicksPerMin: number;
    maxChannelDeletesPerMin: number;
    maxRoleDeletesPerMin: number;
    blockUnauthorizedBots: boolean;
    punishment: AntinukePunishment;
    whitelistedUserIds: string[];
  };
  automod: {
    antiInvite: boolean;
    antiSpam: boolean;
    maxMentions: number;
    bannedWords: string[];
    exemptRoleIds: string[];
  };
  starboard: {
    enabled: boolean;
    channelId: string;
    threshold: number;
    emoji: string;
  };
  roleAdder: {
    panels: RolePanel[];
    customRoleCommand: {
      enabled: boolean;
      boosterOnly: boolean;
      allowedRoleIds: string[];
      defaultColor: string;
    };
    quickTriggers: QuickRoleTrigger[];
  };
  aiChat: {
    enabled: boolean;
    channelId: string;
    replyOnMention: boolean;
    randomChatEnabled: boolean;
    randomReplyChance: number;
    randomCooldownMinutes: number;
    randomIdleMinutes: number;
    personality: string;
  };
}

export interface EconomyAccount {
  userId: string;
  username: string;
  wallet: number;
  bank: number;
  lastDaily: number;
  lastWork: number;
  inventory: string[];
}

export interface ModCase {
  id: string;
  caseNumber: number;
  type: ModCaseType;
  userId: string;
  username: string;
  moderatorId: string;
  moderatorName: string;
  reason: string;
  timestamp: number;
  active: boolean;
}

export interface SnipedMessage {
  channelId: string;
  channelName: string;
  content: string;
  authorId: string;
  authorTag: string;
  deletedAt: number;
  attachments: string[];
}

export interface CustomBoosterRole {
  roleId: string;
  name: string;
  color: string;
  ownerId: string;
  ownerTag: string;
}

export interface ActivityLog {
  id: string;
  category: ActivityCategory;
  title: string;
  detail: string;
  timestamp: number;
}

export interface GuildRuntimeData {
  balances: Record<string, EconomyAccount>;
  cases: ModCase[];
  snipes: Record<string, SnipedMessage>;
  afkUsers: Record<string, { reason: string; since: number }>;
  customBoosterRoles: Record<string, CustomBoosterRole>;
  activityLogs: ActivityLog[];
}

export interface LiveGuildInfo {
  id: string;
  name: string;
  memberCount: number;
  iconUrl: string | null;
  channels: Array<{ id: string; name: string; type: number }>;
  roles: Array<{ id: string; name: string; color: string; position: number; managed: boolean }>;
}

export interface BotStatusSnapshot {
  connected: boolean;
  connecting: boolean;
  hasToken: boolean;
  messageContentEnabled: boolean;
  botTag: string | null;
  botId: string | null;
  botAvatarUrl: string | null;
  uptimeMs: number;
  pingMs: number | null;
  lastError: string | null;
  guilds: LiveGuildInfo[];
}

export interface SandboxResult {
  replyText?: string;
  embed?: {
    authorName?: string;
    authorIconUrl?: string;
    title?: string;
    titleUrl?: string;
    description?: string;
    color?: string;
    thumbnailUrl?: string;
    imageUrl?: string;
    footer?: string;
    footerIconUrl?: string;
    timestamp?: boolean;
    fields?: Array<{ name: string; value: string; inline?: boolean }>;
  };
  buttons?: Array<{ id: string; label: string; emoji?: string; style: ButtonVariant }>;
  assignedRoles?: string[];
  error?: string;
}

export interface ServerSummary {
  guildId: string;
  name: string;
  isLive: boolean;
  memberCount: number | null;
  iconUrl: string | null;
  channelCount: number;
  roleCount: number;
  prefix: string;
  autoresponderCount: number;
  rolePanelCount: number;
  shopItemCount: number;
  customEmbedCount: number;
  economyProfiles: number;
  activeWarnings: number;
  antinukeEnabled: boolean;
  aiChatEnabled: boolean;
  randomChatEnabled: boolean;
  recentEventCount: number;
  lastActivityAt: number | null;
}

export interface OverviewResponse {
  status: BotStatusSnapshot;
  activeGuildId: string;
  config: GuildConfig;
  runtime: GuildRuntimeData;
  savedGuilds: Array<{ guildId: string; guildName: string }>;
  serverSummaries: ServerSummary[];
}
