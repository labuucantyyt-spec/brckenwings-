import React, { useState } from 'react';
import {
  ArrowRight,
  Check,
  Copy,
  Gift,
  Heart,
  RefreshCw,
  Server,
  Shield,
  Snowflake,
  Sparkles,
  Terminal,
  Users,
} from 'lucide-react';
import type {
  BotStatusSnapshot,
  GuildConfig,
  GuildRuntimeData,
  ServerSummary,
} from '../types/bot';
import { ANGELIC_WINTER_INVITE_URL, BOT_OAUTH_INVITE_URL } from './ConsoleAuthGate';
import { angelicHeroUrl, angelicMascotUrl, CoquetteBow, TinySparkle } from './CuteDecor';

interface OverviewPanelProps {
  status: BotStatusSnapshot;
  config: GuildConfig;
  runtime: GuildRuntimeData;
  servers: ServerSummary[];
  reconnecting: boolean;
  onReconnect: () => void;
  onUpdateConfig: (next: GuildConfig) => void;
  onSelectServer: (
    guildId: string,
    tab?: 'overview' | 'embeds' | 'roles' | 'mimu' | 'greedbleed' | 'sandbox'
  ) => void;
  onNavigate: (tab: 'servers' | 'roles' | 'mimu' | 'greedbleed' | 'sandbox') => void;
}

export function OverviewPanel({
  status,
  config,
  runtime,
  servers,
  reconnecting,
  onReconnect,
  onSelectServer,
  onNavigate,
}: OverviewPanelProps) {
  const [copiedHealth, setCopiedHealth] = useState(false);
  const totalBalances = Object.keys(runtime.balances).length;
  const activeWarns = runtime.cases.filter((c) => c.type === 'warn' && c.active).length;
  const healthUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/api/health` : '/api/health';

  const activeServer = servers.find((s) => s.guildId === config.guildId);
  const botDisplayName = status.botTag ? status.botTag.split('#')[0] : 'brckenwings';

  function handleCopyHealth() {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(healthUrl);
      setCopiedHealth(true);
      setTimeout(() => setCopiedHealth(false), 2000);
    }
  }

  return (
    <div className="space-y-7">
      {/* Dreamy Storybook Angelic Winter Hero Banner */}
      <section className="relative overflow-hidden cute-card bg-[#2c1831] border border-pink-200/25 rounded-3xl min-h-[250px] flex items-center">
        <img
          src={angelicHeroUrl}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover object-right opacity-90"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(95deg, rgba(28,16,32,0.95) 0%, rgba(44,24,49,0.88) 44%, rgba(44,24,49,0.42) 74%, rgba(44,24,49,0.22) 100%)',
          }}
        />

        <div className="relative z-10 w-full p-7 lg:p-9 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex items-start gap-5 max-w-2xl">
            <div className="relative hidden sm:block shrink-0 cute-float">
              <img
                src={angelicMascotUrl}
                alt="Angelic Winter bunny mascot"
                referrerPolicy="no-referrer"
                className="w-20 h-20 rounded-full object-cover border-2 border-pink-200/55 shadow-lg shadow-black/40 bg-[#241528]"
              />
              <TinySparkle className="w-4 h-4 text-amber-200 absolute -top-1 -right-1 cute-twinkle" />
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-pink-100">
                <CoquetteBow className="w-6 h-4 shrink-0" />
                <span>Angelic Winter</span>
                <span aria-hidden="true" className="text-pink-200/50">·</span>
                <span className="text-amber-100">Sweet Holiday Console</span>
              </div>
              <h1 className="text-2xl lg:text-4xl font-semibold tracking-tight text-[#fff4f8] text-balance leading-tight">
                Welcome back to Angelic Winter
              </h1>
              <p className="text-sm lg:text-[15px] text-[#ffe2ee]/90 leading-relaxed max-w-xl">
                Dress up your servers with cute custom role panels, starry embeds, cozy economy treats, autoresponders, moderation, and spontaneous AI chatting for every server {botDisplayName} calls home.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <a
              href={ANGELIC_WINTER_INVITE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-[#ffe4ef] hover:bg-white text-[#44112c] text-sm font-bold transition-colors whitespace-nowrap shrink-0 shadow-sm shadow-black/25"
            >
              <Snowflake className="w-4 h-4 shrink-0 text-[#c93b74]" />
              <span>join ♡ angelic winter</span>
            </a>
            <a
              href={BOT_OAUTH_INVITE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-[#c93b74] hover:bg-[#dc4e88] text-white text-sm font-bold transition-colors whitespace-nowrap shrink-0 shadow-sm shadow-black/25"
            >
              <Gift className="w-4 h-4 shrink-0" />
              <span>invite bot to ur server!</span>
            </a>
          </div>
        </div>
      </section>

      {/* Connection & Active Server Card */}
      <section className="relative cute-card bg-[#2c1831] border border-pink-200/18 rounded-3xl p-6">
        <div className="absolute -top-2.5 right-7">
          <CoquetteBow className="w-8 h-5" />
        </div>
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="flex items-center gap-2.5 text-xs font-semibold text-[#f2c6da]/80">
              <span>Discord Gateway</span>
              <span aria-hidden="true">·</span>
              <span className={status.connected ? 'text-emerald-300' : status.hasToken ? 'text-amber-200' : 'text-[#f2c6da]/65'}>
                {status.connected
                  ? `Online as ${status.botTag}`
                  : status.connecting
                    ? 'Connecting to Discord...'
                    : status.hasToken
                      ? 'Disconnected'
                      : 'Token not configured yet'}
              </span>
            </div>
            <div className="flex items-center gap-3">
              {activeServer?.iconUrl ? (
                <img
                  src={activeServer.iconUrl}
                  alt={config.guildName}
                  referrerPolicy="no-referrer"
                  className="w-11 h-11 rounded-2xl object-cover border border-pink-200/30 shrink-0"
                />
              ) : (
                <img
                  src={angelicMascotUrl}
                  alt={config.guildName}
                  referrerPolicy="no-referrer"
                  className="w-11 h-11 rounded-2xl object-cover border border-pink-200/30 shrink-0 bg-[#241528]"
                />
              )}
              <h2 className="text-xl font-semibold text-[#fff4f8] truncate">
                {status.connected
                  ? `${config.guildName} (${status.guilds.length} live ${status.guilds.length === 1 ? 'server' : 'servers'})`
                  : 'Bot Ready for Discord Token'}
              </h2>
            </div>
            <p className="text-sm text-[#f2c6da]/85 leading-relaxed">
              {status.connected
                ? status.messageContentEnabled
                  ? `Managing ${config.guildName}. Slash commands (/), autoresponders, spontaneous chatting, and role buttons are all live.`
                  : `Managing ${config.guildName}. Slash commands (/) and interactive role buttons are live.`
                : 'Add your DISCORD_BOT_TOKEN in Secrets and click Reconnect Bot. All economy, autoresponder, moderation, antinuke, and role features run as native Discord / slash commands.'}
            </p>
            {status.connected && !status.messageContentEnabled && (
              <p className="text-sm text-amber-100 bg-amber-500/10 border border-amber-300/25 rounded-2xl px-3.5 py-2.5">
                Automatic chat trigger words require <strong>Message Content Intent</strong>. Enable it in Discord Developer Portal → Bot → Privileged Gateway Intents, then click <strong>Reconnect Bot</strong>.
              </p>
            )}
            {status.lastError && (
              <p className="text-sm text-[#ffe4ef] bg-[#c93b74]/20 border border-pink-300/35 rounded-2xl px-3.5 py-2.5">
                {status.lastError}
              </p>
            )}
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onReconnect}
              disabled={reconnecting}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-[#1e1122] hover:bg-[#38203e] border border-pink-200/20 text-sm font-semibold text-[#fff4f8] transition-colors whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`w-4 h-4 text-pink-200 ${reconnecting ? 'animate-spin' : ''}`} />
              <span>{reconnecting ? 'Connecting...' : 'Reconnect Bot'}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('sandbox')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-[#c93b74] hover:bg-[#dc4e88] text-sm font-bold text-white transition-colors whitespace-nowrap shrink-0"
            >
              <Terminal className="w-4 h-4" />
              <span>Open Sandbox</span>
            </button>
          </div>
        </div>

        {/* 4-column metric strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 mt-6 pt-5 border-t border-pink-200/15">
          <div>
            <div className="text-xs font-semibold text-[#f2c6da]/75">Command Mode</div>
            <div className="mt-1 text-lg font-semibold font-mono text-[#fff4f8]">
              / Slash Commands
            </div>
          </div>
          <div>
            <div className="text-xs font-semibold text-[#f2c6da]/75">Gateway Latency</div>
            <div className="mt-1 text-lg font-semibold font-mono tabular-nums text-[#fff4f8]">
              {status.pingMs !== null ? `${status.pingMs} ms` : '—'}
            </div>
          </div>
          <div>
            <div className="text-xs font-semibold text-[#f2c6da]/75">Economy Profiles</div>
            <div className="mt-1 text-lg font-semibold font-mono tabular-nums text-[#fff4f8]">
              {totalBalances}
            </div>
          </div>
          <div>
            <div className="text-xs font-semibold text-[#f2c6da]/75">Active Warnings</div>
            <div className="mt-1 text-lg font-semibold font-mono tabular-nums text-[#fff4f8]">
              {activeWarns}
            </div>
          </div>
        </div>
      </section>

      {/* Every Server Switcher Strip */}
      <section className="cute-card bg-[#2c1831] border border-pink-200/18 rounded-3xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-[#fff4f8] flex items-center gap-2">
              <Heart className="w-4 h-4 text-pink-300 shrink-0" />
              <span>Servers {botDisplayName} Is In ({servers.length})</span>
            </h3>
            <p className="text-xs text-[#f2c6da]/75 mt-0.5">
              Tap any server below to jump into its own cute dashboard and settings.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('servers')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-[#1e1122] hover:bg-[#38203e] border border-pink-200/20 text-xs font-semibold text-[#fff4f8] transition-colors whitespace-nowrap shrink-0"
          >
            <Server className="w-3.5 h-3.5 text-pink-200" />
            <span>Open All Servers View</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {servers.slice(0, 6).map((srv) => {
            const isActive = srv.guildId === config.guildId;
            const initials = srv.name
              .split(/\s+/)
              .filter(Boolean)
              .slice(0, 2)
              .map((w) => w[0]?.toUpperCase() ?? '')
              .join('') || 'SV';
            return (
              <button
                key={srv.guildId}
                type="button"
                onClick={() => onSelectServer(srv.guildId, 'overview')}
                className={`text-left flex items-center justify-between gap-3 p-3.5 rounded-2xl border transition-colors ${
                  isActive
                    ? 'bg-[#c93b74]/22 border-pink-300/55 text-[#fff4f8]'
                    : 'bg-[#1e1122] hover:bg-[#351d3b] border-pink-200/15 text-[#ffe8f2]'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  {srv.iconUrl ? (
                    <img
                      src={srv.iconUrl}
                      alt={srv.name}
                      referrerPolicy="no-referrer"
                      className="w-10 h-10 rounded-full object-cover border border-pink-200/25 shrink-0"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-full bg-[#2c1831] border border-pink-200/25 flex items-center justify-center text-xs font-bold text-pink-200 shrink-0">
                      {initials}
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="text-sm font-bold truncate">{srv.name}</div>
                    <div className="text-[11px] text-[#f2c6da]/75 tabular-nums truncate">
                      {srv.isLive ? 'Live' : 'Saved'}
                      {srv.memberCount !== null ? ` · ${srv.memberCount.toLocaleString('en-US')} members` : ''}
                      {` · ${srv.autoresponderCount} auto`}
                    </div>
                  </div>
                </div>
                <span className="text-[11px] font-bold text-pink-200 shrink-0">
                  {isActive ? 'Active' : 'Open'}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <div className="cute-lace-divider" aria-hidden="true" />

      {/* 4 Cute Unified Modules */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <button
          type="button"
          onClick={() => onNavigate('roles')}
          className="text-left cute-card bg-[#2c1831] hover:bg-[#361e3c] border border-pink-200/18 rounded-3xl p-6 transition-colors group"
        >
          <div className="flex items-center justify-between mb-3.5">
            <div className="w-10 h-10 rounded-2xl bg-pink-300/15 border border-pink-200/25 flex items-center justify-center text-pink-200">
              <Users className="w-5 h-5" />
            </div>
            <span className="text-xs font-mono tabular-nums text-[#f2c6da]/75">
              {config.roleAdder.panels.length} panels · {config.roleAdder.quickTriggers.length} triggers
            </span>
          </div>
          <h3 className="text-base font-semibold text-[#fff4f8]">Custom Role Adder</h3>
          <p className="mt-1.5 text-sm text-[#f2c6da]/80 leading-relaxed">
            Interactive Discord button & dropdown role panels (/rolepanel), direct role management, and sweet custom roles for anyone (/customrole).
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('mimu')}
          className="text-left cute-card bg-[#2c1831] hover:bg-[#361e3c] border border-pink-200/18 rounded-3xl p-6 transition-colors group"
        >
          <div className="flex items-center justify-between mb-3.5">
            <div className="w-10 h-10 rounded-2xl bg-amber-200/15 border border-amber-200/25 flex items-center justify-center text-amber-200">
              <Sparkles className="w-5 h-5" />
            </div>
            <span className="text-xs font-mono tabular-nums text-[#f2c6da]/75">
              {config.autoresponders.length} autoresponders · {config.shopItems.length} shop items
            </span>
          </div>
          <h3 className="text-base font-semibold text-[#fff4f8]">Economy & Autoresponders</h3>
          <p className="mt-1.5 text-sm text-[#f2c6da]/80 leading-relaxed">
            Custom currency ({config.economy.currencySymbol} {config.economy.currencyName}), daily/work/slots, role shop, variable autoresponders, and bot chat style.
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('greedbleed')}
          className="text-left cute-card bg-[#2c1831] hover:bg-[#361e3c] border border-pink-200/18 rounded-3xl p-6 transition-colors group"
        >
          <div className="flex items-center justify-between mb-3.5">
            <div className="w-10 h-10 rounded-2xl bg-emerald-300/15 border border-emerald-200/25 flex items-center justify-center text-emerald-200">
              <Shield className="w-5 h-5" />
            </div>
            <span className="text-xs font-mono tabular-nums text-[#f2c6da]/75">
              Antinuke {config.antinuke.enabled ? 'Active' : 'Paused'} · {runtime.cases.length} cases
            </span>
          </div>
          <h3 className="text-base font-semibold text-[#fff4f8]">Moderation & Antinuke</h3>
          <p className="mt-1.5 text-sm text-[#f2c6da]/80 leading-relaxed">
            Warn/ban/kick/mute/purge/snipe moderation alongside antinuke rate limits, AutoMod invite blocker, and starboard.
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('sandbox')}
          className="text-left cute-card bg-[#2c1831] hover:bg-[#361e3c] border border-pink-200/18 rounded-3xl p-6 transition-colors group"
        >
          <div className="flex items-center justify-between mb-3.5">
            <div className="w-10 h-10 rounded-2xl bg-rose-300/15 border border-rose-200/25 flex items-center justify-center text-rose-200">
              <Terminal className="w-5 h-5" />
            </div>
            <span className="text-xs font-mono text-[#f2c6da]/75">Live Engine</span>
          </div>
          <h3 className="text-base font-semibold text-[#fff4f8]">Command Sandbox</h3>
          <p className="mt-1.5 text-sm text-[#f2c6da]/80 leading-relaxed">
            Test commands, autoresponders, shop purchases, custom roles, and role panels immediately inside the dashboard.
          </p>
        </button>
      </section>

      {/* 24/7 Uptime & Keep-Alive */}
      <section className="cute-card bg-[#2c1831] border border-pink-200/18 rounded-3xl p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <h3 className="text-base font-semibold text-[#fff4f8]">Keep Bot Awake 24/7</h3>
            <p className="text-sm text-[#f2c6da]/80 leading-relaxed">
              Idle preview containers sleep after inactivity, which causes <span className="text-[#fff4f8]">&ldquo;The application did not respond&rdquo;</span> on slash commands hours later. Publish the app and point a free uptime monitor (every 5 minutes) at your health URL to keep the Discord Gateway online nonstop.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <code className="px-3.5 py-2 rounded-2xl bg-[#1e1122] border border-pink-200/20 text-xs font-mono text-pink-100 max-w-xs sm:max-w-sm truncate">
              {healthUrl}
            </code>
            <button
              type="button"
              onClick={handleCopyHealth}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-[#ffe4ef] hover:bg-white text-[#44112c] text-xs font-bold transition-colors whitespace-nowrap shrink-0"
            >
              {copiedHealth ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedHealth ? 'Copied' : 'Copy URL'}</span>
            </button>
          </div>
        </div>
      </section>

      {/* Activity Feed */}
      <section className="cute-card bg-[#2c1831] border border-pink-200/18 rounded-3xl overflow-hidden">
        <div className="px-6 py-4 border-b border-pink-200/15 flex items-center justify-between">
          <h3 className="text-base font-semibold text-[#fff4f8]">Recent Bot Activity ({config.guildName})</h3>
          <span className="text-xs font-semibold text-[#f2c6da]/75 tabular-nums">{runtime.activityLogs.length} events</span>
        </div>

        {runtime.activityLogs.length === 0 ? (
          <div className="px-6 py-10 text-center text-sm text-[#f2c6da]/75">
            No bot events recorded yet. Run a command in Discord or try one in the Command Sandbox.
          </div>
        ) : (
          <div className="divide-y divide-pink-200/12">
            {runtime.activityLogs.slice(0, 12).map((log) => (
              <div key={log.id} className="px-6 py-3.5 flex items-center justify-between gap-4 text-sm">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-[#fff4f8] truncate">{log.title}</span>
                    <span className="text-xs text-[#f2c6da]/65 capitalize">· {log.category}</span>
                  </div>
                  <p className="text-xs text-[#f2c6da]/80 truncate mt-0.5">{log.detail}</p>
                </div>
                <span className="text-xs font-mono tabular-nums text-[#f2c6da]/65 shrink-0">
                  {new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
