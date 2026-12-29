import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Gift,
  Palette,
  RefreshCw,
  Search,
  Shield,
  Sparkles,
  Users,
} from 'lucide-react';
import type { BotStatusSnapshot, ServerSummary } from '../types/bot';
import { BOT_OAUTH_INVITE_URL } from './ConsoleAuthGate';
import { angelicMascotUrl, CoquetteBow } from './CuteDecor';

interface ServersPanelProps {
  status: BotStatusSnapshot;
  servers: ServerSummary[];
  activeGuildId: string;
  reconnecting: boolean;
  onRefresh: () => void;
  onSelectServer: (
    guildId: string,
    tab?: 'overview' | 'embeds' | 'roles' | 'mimu' | 'greedbleed' | 'sandbox'
  ) => void;
}

type ServerFilter = 'all' | 'live' | 'chat';

export function ServersPanel({
  status,
  servers,
  activeGuildId,
  reconnecting,
  onRefresh,
  onSelectServer,
}: ServersPanelProps) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<ServerFilter>('all');

  const liveServers = useMemo(() => servers.filter((s) => s.isLive), [servers]);
  const totalMembers = useMemo(
    () => liveServers.reduce((acc, s) => acc + (s.memberCount ?? 0), 0),
    [liveServers]
  );
  const totalAutoresponders = useMemo(
    () => servers.reduce((acc, s) => acc + s.autoresponderCount, 0),
    [servers]
  );
  const totalEconomyProfiles = useMemo(
    () => servers.reduce((acc, s) => acc + s.economyProfiles, 0),
    [servers]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return servers.filter((s) => {
      if (filter === 'live' && !s.isLive) return false;
      if (filter === 'chat' && !s.aiChatEnabled) return false;
      if (!q) return true;
      return s.name.toLowerCase().includes(q) || s.guildId.toLowerCase().includes(q);
    });
  }, [servers, query, filter]);

  const botDisplayName = status.botTag ? status.botTag.split('#')[0] : 'brckenwings';

  return (
    <div className="space-y-7">
      {/* Bot Fleet Summary Header */}
      <section className="relative cute-card bg-[#2c1831] border border-pink-200/20 rounded-3xl p-6">
        <div className="absolute -top-2.5 right-7">
          <CoquetteBow className="w-8 h-5" />
        </div>
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex items-center gap-4 min-w-0">
            <img
              src={status.botAvatarUrl || angelicMascotUrl}
              alt={botDisplayName}
              referrerPolicy="no-referrer"
              className="w-16 h-16 rounded-full object-cover border-2 border-pink-200/45 shrink-0 bg-[#241528]"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#f2c6da]/80">
                <span>{botDisplayName}</span>
                <span aria-hidden="true">·</span>
                <span className={status.connected ? 'text-emerald-300' : 'text-amber-200'}>
                  {status.connected ? 'Gateway Online' : status.connecting ? 'Connecting...' : 'Offline'}
                </span>
              </div>
              <h1 className="text-xl lg:text-2xl font-semibold text-[#fff4f8] truncate mt-0.5">
                Every Server {botDisplayName} Is In
              </h1>
              <p className="text-sm text-[#f2c6da]/80 mt-1">
                Each server keeps its own cozy roles, embeds, autoresponders, economy treats, moderation cases, and AI chat style.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onRefresh}
              disabled={reconnecting}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-[#1e1122] hover:bg-[#38203e] border border-pink-200/20 text-sm font-semibold text-[#fff4f8] transition-colors whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`w-4 h-4 text-pink-200 ${reconnecting ? 'animate-spin' : ''}`} />
              <span>{reconnecting ? 'Refreshing...' : 'Refresh Servers'}</span>
            </button>
            <a
              href={BOT_OAUTH_INVITE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-[#c93b74] hover:bg-[#dc4e88] text-sm font-bold text-white transition-colors whitespace-nowrap shrink-0"
            >
              <Gift className="w-4 h-4 shrink-0" />
              <span>invite bot to ur server!</span>
            </a>
          </div>
        </div>

        {/* 4-Column Fleet Telemetry Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 mt-6 pt-5 border-t border-pink-200/15">
          <div>
            <div className="text-xs font-semibold text-[#f2c6da]/75">Live Servers</div>
            <div className="mt-1 text-lg font-semibold font-mono tabular-nums text-[#fff4f8]">
              {liveServers.length}
            </div>
          </div>
          <div>
            <div className="text-xs font-semibold text-[#f2c6da]/75">Total Members Reached</div>
            <div className="mt-1 text-lg font-semibold font-mono tabular-nums text-[#fff4f8]">
              {totalMembers.toLocaleString('en-US')}
            </div>
          </div>
          <div>
            <div className="text-xs font-semibold text-[#f2c6da]/75">Total Autoresponders</div>
            <div className="mt-1 text-lg font-semibold font-mono tabular-nums text-[#fff4f8]">
              {totalAutoresponders}
            </div>
          </div>
          <div>
            <div className="text-xs font-semibold text-[#f2c6da]/75">Economy Profiles</div>
            <div className="mt-1 text-lg font-semibold font-mono tabular-nums text-[#fff4f8]">
              {totalEconomyProfiles}
            </div>
          </div>
        </div>
      </section>

      {/* Search & Filter Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-pink-200/65 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search servers by name or ID..."
            className="w-full pl-10 pr-4 py-2 rounded-2xl bg-[#2c1831] border border-pink-200/20 text-sm text-[#fff4f8] placeholder-[#f2c6da]/45 focus:outline-none focus:border-pink-300/65"
          />
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#2c1831] border border-pink-200/20 rounded-2xl w-fit">
          {(
            [
              ['all', `All (${servers.length})`],
              ['live', `Live (${liveServers.length})`],
              ['chat', 'Chat Active'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                filter === key
                  ? 'bg-[#c93b74] text-white'
                  : 'text-[#f2c6da]/80 hover:text-[#fff4f8]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Server Grid */}
      {filtered.length === 0 ? (
        <section className="cute-card bg-[#2c1831] border border-pink-200/18 rounded-3xl p-10 text-center space-y-3">
          <h2 className="text-base font-semibold text-[#fff4f8]">
            {servers.length === 0 ? 'No Discord servers connected yet' : 'No servers match your filter'}
          </h2>
          <p className="text-sm text-[#f2c6da]/75 max-w-md mx-auto">
            {servers.length === 0
              ? 'Once DISCORD_BOT_TOKEN is connected or you invite the bot to a server, every server dashboard will appear here automatically.'
              : 'Clear your search query or switch the filter to view all servers.'}
          </p>
        </section>
      ) : (
        <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {filtered.map((srv) => {
            const isSelected = srv.guildId === activeGuildId;
            const initials = srv.name
              .split(/\s+/)
              .filter(Boolean)
              .slice(0, 2)
              .map((w) => w[0]?.toUpperCase() ?? '')
              .join('') || 'SV';

            return (
              <article
                key={srv.guildId}
                className={`cute-card bg-[#2c1831] border rounded-3xl p-5 flex flex-col justify-between gap-5 transition-colors ${
                  isSelected ? 'border-pink-300/60' : 'border-pink-200/18'
                }`}
              >
                <div className="space-y-4">
                  {/* Server Identity */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      {srv.iconUrl ? (
                        <img
                          src={srv.iconUrl}
                          alt={srv.name}
                          referrerPolicy="no-referrer"
                          className="w-12 h-12 rounded-full object-cover border border-pink-200/30 shrink-0 bg-[#1e1122]"
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-full bg-[#1e1122] border border-pink-200/25 flex items-center justify-center text-xs font-bold text-pink-200 shrink-0">
                          {initials}
                        </div>
                      )}
                      <div className="min-w-0">
                        <h3 className="text-base font-semibold text-[#fff4f8] truncate">
                          {srv.name}
                        </h3>
                        <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#f2c6da]/75 mt-0.5 tabular-nums">
                          <span className={srv.isLive ? 'text-emerald-300' : 'text-[#f2c6da]/75'}>
                            {srv.isLive ? 'Live' : 'Saved'}
                          </span>
                          {srv.memberCount !== null && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{srv.memberCount.toLocaleString('en-US')} members</span>
                            </>
                          )}
                          {srv.isLive && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{srv.channelCount} ch</span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    {isSelected && (
                      <span className="text-[11px] font-bold text-pink-200 whitespace-nowrap shrink-0">
                        Selected
                      </span>
                    )}
                  </div>

                  {/* Per-Server Stats Grid */}
                  <div className="grid grid-cols-4 gap-2 py-3 border-y border-pink-200/15">
                    <div>
                      <div className="text-[11px] text-[#f2c6da]/70">Auto</div>
                      <div className="text-sm font-semibold font-mono tabular-nums text-[#fff4f8] mt-0.5">
                        {srv.autoresponderCount}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-[#f2c6da]/70">Panels</div>
                      <div className="text-sm font-semibold font-mono tabular-nums text-[#fff4f8] mt-0.5">
                        {srv.rolePanelCount}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-[#f2c6da]/70">Profiles</div>
                      <div className="text-sm font-semibold font-mono tabular-nums text-[#fff4f8] mt-0.5">
                        {srv.economyProfiles}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-[#f2c6da]/70">Warns</div>
                      <div className="text-sm font-semibold font-mono tabular-nums text-[#fff4f8] mt-0.5">
                        {srv.activeWarnings}
                      </div>
                    </div>
                  </div>

                  {/* Unboxed Module Summary */}
                  <div className="text-xs text-[#f2c6da]/75 leading-relaxed flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span>
                      AI Chat:{' '}
                      <strong className="font-bold text-[#fff4f8]">
                        {srv.aiChatEnabled ? (srv.randomChatEnabled ? 'On + Random' : 'On') : 'Off'}
                      </strong>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      Antinuke:{' '}
                      <strong className="font-bold text-[#fff4f8]">
                        {srv.antinukeEnabled ? 'Active' : 'Paused'}
                      </strong>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      Embeds: <strong className="font-bold text-[#fff4f8]">{srv.customEmbedCount}</strong>
                    </span>
                  </div>
                </div>

                {/* Per-Server Actions */}
                <div className="space-y-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => onSelectServer(srv.guildId, 'overview')}
                    className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-2xl text-xs font-bold transition-colors whitespace-nowrap ${
                      isSelected
                        ? 'bg-[#ffe4ef] hover:bg-white text-[#44112c]'
                        : 'bg-[#c93b74] hover:bg-[#dc4e88] text-white'
                    }`}
                  >
                    <span>{isSelected ? 'Manage Selected Server' : 'Open Server Dashboard'}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>

                  <div className="grid grid-cols-4 gap-1.5">
                    <button
                      type="button"
                      onClick={() => onSelectServer(srv.guildId, 'roles')}
                      title="Custom Roles & Panels"
                      className="inline-flex items-center justify-center gap-1 py-1.5 px-2 rounded-xl bg-[#1e1122] hover:bg-[#38203e] border border-pink-200/15 text-[11px] font-semibold text-[#ffe8f2] transition-colors"
                    >
                      <Users className="w-3 h-3 text-pink-200 shrink-0" />
                      <span>Roles</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectServer(srv.guildId, 'mimu')}
                      title="Economy, Autoresponders & Chat"
                      className="inline-flex items-center justify-center gap-1 py-1.5 px-2 rounded-xl bg-[#1e1122] hover:bg-[#38203e] border border-pink-200/15 text-[11px] font-semibold text-[#ffe8f2] transition-colors"
                    >
                      <Sparkles className="w-3 h-3 text-amber-200 shrink-0" />
                      <span>Chat</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectServer(srv.guildId, 'embeds')}
                      title="Embed Studio"
                      className="inline-flex items-center justify-center gap-1 py-1.5 px-2 rounded-xl bg-[#1e1122] hover:bg-[#38203e] border border-pink-200/15 text-[11px] font-semibold text-[#ffe8f2] transition-colors"
                    >
                      <Palette className="w-3 h-3 text-rose-200 shrink-0" />
                      <span>Embed</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectServer(srv.guildId, 'greedbleed')}
                      title="Moderation & Antinuke"
                      className="inline-flex items-center justify-center gap-1 py-1.5 px-2 rounded-xl bg-[#1e1122] hover:bg-[#38203e] border border-pink-200/15 text-[11px] font-semibold text-[#ffe8f2] transition-colors"
                    >
                      <Shield className="w-3 h-3 text-emerald-200 shrink-0" />
                      <span>Mod</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      )}
    </div>
  );
}
