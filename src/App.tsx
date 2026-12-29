import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  Gift,
  LayoutDashboard,
  LogOut,
  Menu,
  Music,
  Palette,
  Pause,
  Save,
  Server,
  Shield,
  Snowflake,
  Sparkles,
  Terminal,
  Users,
  X,
} from 'lucide-react';
import {
  ANGELIC_WINTER_INVITE_URL,
  BOT_OAUTH_INVITE_URL,
  ConsoleAuthGate,
} from './components/ConsoleAuthGate';
import { angelicMascotUrl, CoquetteBow, TinySparkle } from './components/CuteDecor';
import { EmbedStudioPanel } from './components/EmbedStudioPanel';
import { GreedBleedPanel } from './components/GreedBleedPanel';
import {
  HOLIDAY_SONG_LYRIC_START_SEC,
  HOLIDAY_SONG_SRC,
  HolidayMusicPlayer,
  type HolidayAudioState,
} from './components/HolidayMusicPlayer';
import { MimuPanel } from './components/MimuPanel';
import { OverviewPanel } from './components/OverviewPanel';
import { RoleAdderPanel } from './components/RoleAdderPanel';
import { SandboxPanel } from './components/SandboxPanel';
import { ServersPanel } from './components/ServersPanel';
import { WinterSnowBackdrop } from './components/WinterSnowBackdrop';
import type {
  GuildConfig,
  OverviewResponse,
  SandboxResult,
} from './types/bot';

type TabKey = 'overview' | 'servers' | 'embeds' | 'roles' | 'mimu' | 'greedbleed' | 'sandbox';

const TAB_LABELS: Record<TabKey, string> = {
  overview: 'Overview',
  servers: 'All Servers',
  embeds: 'Embed Studio',
  roles: 'Custom Role Adder',
  mimu: 'Economy & Auto',
  greedbleed: 'Mod & Antinuke',
  sandbox: 'Command Sandbox',
};

export default function App() {
  const [authChecked, setAuthChecked] = useState(false);
  const [needsClaim, setNeedsClaim] = useState(false);
  const [hasEnvPasscode, setHasEnvPasscode] = useState(false);
  const [sessionToken, setSessionToken] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<TabKey>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [overview, setOverview] = useState<OverviewResponse | null>(null);
  const [draftConfig, setDraftConfig] = useState<GuildConfig | null>(null);
  const [selectedGuildId, setSelectedGuildId] = useState<string>('');
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [reconnecting, setReconnecting] = useState(false);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Holiday soundtrack state starting at "Oh the lights are shining"
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const hasAttemptedLyricStart = useRef(false);
  const userPausedRef = useRef(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(HOLIDAY_SONG_LYRIC_START_SEC);
  const [duration, setDuration] = useState(241);
  const [waitingForGesture, setWaitingForGesture] = useState(false);

  const startFromLyric = useCallback(async () => {
    const el = audioRef.current;
    if (!el) return;
    try {
      if (Math.abs(el.currentTime - HOLIDAY_SONG_LYRIC_START_SEC) > 1.5 && !hasAttemptedLyricStart.current) {
        el.currentTime = HOLIDAY_SONG_LYRIC_START_SEC;
      }
      el.volume = 0.55;
      await el.play();
      hasAttemptedLyricStart.current = true;
      setWaitingForGesture(false);
      setIsPlaying(true);
    } catch {
      setWaitingForGesture(true);
      setIsPlaying(false);
    }
  }, []);

  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    const tryAutoplay = () => {
      if (!hasAttemptedLyricStart.current && !userPausedRef.current) {
        if (el.readyState >= 1) {
          el.currentTime = HOLIDAY_SONG_LYRIC_START_SEC;
        }
        void startFromLyric();
      }
    };
    tryAutoplay();
  }, [startFromLyric]);

  useEffect(() => {
    if (!waitingForGesture) return;
    const handleFirstGesture = () => {
      if (userPausedRef.current) return;
      const el = audioRef.current;
      if (!el) return;
      if (!hasAttemptedLyricStart.current) {
        el.currentTime = HOLIDAY_SONG_LYRIC_START_SEC;
      }
      void startFromLyric();
    };
    window.addEventListener('pointerdown', handleFirstGesture, { once: true });
    window.addEventListener('keydown', handleFirstGesture, { once: true });
    return () => {
      window.removeEventListener('pointerdown', handleFirstGesture);
      window.removeEventListener('keydown', handleFirstGesture);
    };
  }, [waitingForGesture, startFromLyric]);

  const handleTogglePlay = useCallback(() => {
    const el = audioRef.current;
    if (!el) return;
    if (el.paused) {
      userPausedRef.current = false;
      if (!hasAttemptedLyricStart.current) {
        el.currentTime = HOLIDAY_SONG_LYRIC_START_SEC;
        hasAttemptedLyricStart.current = true;
      }
      el.volume = 0.55;
      void el.play().then(() => {
        setWaitingForGesture(false);
        setIsPlaying(true);
      }).catch(() => null);
    } else {
      userPausedRef.current = true;
      el.pause();
      setIsPlaying(false);
    }
  }, []);

  const handleReplayLyric = useCallback(() => {
    const el = audioRef.current;
    if (!el) return;
    userPausedRef.current = false;
    hasAttemptedLyricStart.current = true;
    el.currentTime = HOLIDAY_SONG_LYRIC_START_SEC;
    el.volume = 0.55;
    void el.play().then(() => {
      setWaitingForGesture(false);
      setIsPlaying(true);
    }).catch(() => null);
  }, []);

  const handleToggleMute = useCallback(() => {
    const el = audioRef.current;
    if (!el) return;
    el.muted = !el.muted;
    setIsMuted(el.muted);
  }, []);

  const handleSeek = useCallback((seconds: number) => {
    const el = audioRef.current;
    if (!el) return;
    hasAttemptedLyricStart.current = true;
    el.currentTime = seconds;
    setCurrentTime(seconds);
  }, []);

  const holidayAudio: HolidayAudioState = {
    isPlaying,
    isMuted,
    currentTime,
    duration,
    waitingForGesture,
    onTogglePlay: handleTogglePlay,
    onReplayLyric: handleReplayLyric,
    onToggleMute: handleToggleMute,
    onSeek: handleSeek,
  };

  const checkAuthStatus = useCallback(async (token: string | null) => {
    try {
      const res = await fetch('/api/auth/status', {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      const data = (await res.json()) as {
        authenticated: boolean;
        needsClaim: boolean;
        hasEnvPasscode: boolean;
      };
      setNeedsClaim(data.needsClaim);
      setHasEnvPasscode(data.hasEnvPasscode);
      if (!data.authenticated && token) {
        setSessionToken(null);
      }
    } finally {
      setAuthChecked(true);
    }
  }, []);

  const fetchOverview = useCallback(
    async (token: string, guildId?: string) => {
      const query = guildId ? `?guildId=${encodeURIComponent(guildId)}` : '';
      const res = await fetch(`/api/bot/overview${query}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        setSessionToken(null);
        return;
      }
      if (!res.ok) return;
      const data = (await res.json()) as OverviewResponse;
      setOverview(data);
      setSelectedGuildId(data.activeGuildId);
      setDraftConfig(data.config);
      setDirty(false);
    },
    []
  );

  useEffect(() => {
    void checkAuthStatus(sessionToken);
  }, [checkAuthStatus, sessionToken]);

  useEffect(() => {
    if (sessionToken) {
      void fetchOverview(sessionToken, selectedGuildId || undefined);
    }
  }, [sessionToken, fetchOverview]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      void fetch('/api/health').catch(() => null);
    }, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  function showNotice(type: 'success' | 'error', text: string) {
    setNotice({ type, text });
    setTimeout(() => {
      setNotice((curr) => (curr?.text === text ? null : curr));
    }, 4000);
  }

  async function saveConfig(): Promise<boolean> {
    if (!sessionToken || !draftConfig) return false;
    setSaving(true);
    try {
      const res = await fetch(`/api/bot/config/${encodeURIComponent(draftConfig.guildId)}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sessionToken}`,
        },
        body: JSON.stringify(draftConfig),
      });
      const data = (await res.json()) as { config?: GuildConfig; error?: string };
      if (!res.ok || !data.config) {
        showNotice('error', data.error || 'Failed to save configuration.');
        return false;
      }
      setDraftConfig(data.config);
      setOverview((prev) => (prev ? { ...prev, config: data.config! } : prev));
      setDirty(false);
      showNotice('success', 'Configuration saved.');
      return true;
    } catch {
      showNotice('error', 'Network error while saving.');
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function handlePublishPanel(panelId: string) {
    if (!sessionToken || !draftConfig) return;
    if (dirty) {
      const saved = await saveConfig();
      if (!saved) return;
    }
    const res = await fetch(
      `/api/bot/role-panels/${encodeURIComponent(draftConfig.guildId)}/${encodeURIComponent(panelId)}/publish`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${sessionToken}` },
      }
    );
    const data = (await res.json()) as { ok?: boolean; error?: string };
    if (!res.ok) {
      showNotice('error', data.error || 'Failed to publish role panel.');
      return;
    }
    showNotice('success', 'Published interactive role panel to Discord.');
    await fetchOverview(sessionToken, draftConfig.guildId);
  }

  async function handlePublishEmbed(embedId: string) {
    if (!sessionToken || !draftConfig) return;
    if (dirty) {
      const saved = await saveConfig();
      if (!saved) return;
    }
    const res = await fetch(
      `/api/bot/embeds/${encodeURIComponent(draftConfig.guildId)}/${encodeURIComponent(embedId)}/publish`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${sessionToken}` },
      }
    );
    const data = (await res.json()) as { ok?: boolean; error?: string };
    if (!res.ok) {
      showNotice('error', data.error || 'Failed to publish custom embed.');
      return;
    }
    showNotice('success', 'Published custom embed to Discord.');
    await fetchOverview(sessionToken, draftConfig.guildId);
  }

  async function handleReconnect() {
    if (!sessionToken) return;
    setReconnecting(true);
    try {
      await fetch('/api/bot/reconnect', {
        method: 'POST',
        headers: { Authorization: `Bearer ${sessionToken}` },
      });
      await fetchOverview(sessionToken, selectedGuildId || undefined);
      showNotice('success', 'Refreshed Discord Gateway & server list.');
    } finally {
      setReconnecting(false);
    }
  }

  async function handleSelectServer(guildId: string, targetTab?: TabKey) {
    if (!sessionToken) return;
    setSelectedGuildId(guildId);
    if (targetTab) {
      setActiveTab(targetTab);
    }
    await fetchOverview(sessionToken, guildId);
  }

  async function handleClearCase(caseId: string) {
    if (!sessionToken || !draftConfig) return;
    const res = await fetch(
      `/api/bot/cases/${encodeURIComponent(draftConfig.guildId)}/${encodeURIComponent(caseId)}/clear`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${sessionToken}` },
      }
    );
    if (res.ok) {
      await fetchOverview(sessionToken, draftConfig.guildId);
      showNotice('success', 'Moderation case cleared.');
    }
  }

  async function handleCreateCustomRole(payload: {
    targetInput: string;
    roleName: string;
    color: string;
  }): Promise<boolean> {
    if (!sessionToken || !draftConfig) return false;
    try {
      const res = await fetch(
        `/api/bot/custom-roles/${encodeURIComponent(draftConfig.guildId)}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${sessionToken}`,
          },
          body: JSON.stringify(payload),
        }
      );
      const data = (await res.json()) as { ok?: boolean; message?: string; error?: string };
      if (!res.ok || !data.ok) {
        showNotice('error', data.error || 'Failed to create custom role.');
        return false;
      }
      showNotice('success', data.message || 'Custom role created & assigned.');
      await fetchOverview(sessionToken, draftConfig.guildId);
      return true;
    } catch {
      showNotice('error', 'Network error while creating custom role.');
      return false;
    }
  }

  async function handleDeleteCustomRole(ownerId: string): Promise<void> {
    if (!sessionToken || !draftConfig) return;
    try {
      const res = await fetch(
        `/api/bot/custom-roles/${encodeURIComponent(draftConfig.guildId)}/${encodeURIComponent(ownerId)}`,
        {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${sessionToken}` },
        }
      );
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        showNotice('error', data.error || 'Failed to delete custom role.');
        return;
      }
      showNotice('success', 'Removed custom role.');
      await fetchOverview(sessionToken, draftConfig.guildId);
    } catch {
      showNotice('error', 'Network error while deleting custom role.');
    }
  }

  async function handleRunSandbox(input: string): Promise<SandboxResult> {
    if (!sessionToken || !draftConfig) {
      return { error: 'Console session missing.' };
    }
    if (dirty) {
      await saveConfig();
    }
    const res = await fetch('/api/bot/sandbox', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${sessionToken}`,
      },
      body: JSON.stringify({
        guildId: draftConfig.guildId,
        input,
      }),
    });
    const data = (await res.json()) as {
      result?: SandboxResult;
      runtime?: OverviewResponse['runtime'];
      error?: string;
    };
    if (data.runtime) {
      setOverview((prev) => (prev ? { ...prev, runtime: data.runtime! } : prev));
    }
    return data.result ?? { error: data.error || 'Command execution failed.' };
  }

  const audioElement = (
    <audio
      ref={audioRef}
      src={HOLIDAY_SONG_SRC}
      preload="auto"
      onLoadedMetadata={(e) => {
        const el = e.currentTarget;
        if (Number.isFinite(el.duration) && el.duration > 0) {
          setDuration(el.duration);
        }
        if (!hasAttemptedLyricStart.current) {
          el.currentTime = HOLIDAY_SONG_LYRIC_START_SEC;
          setCurrentTime(HOLIDAY_SONG_LYRIC_START_SEC);
          if (!userPausedRef.current) {
            void startFromLyric();
          }
        }
      }}
      onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
      onPlay={() => setIsPlaying(true)}
      onPause={() => setIsPlaying(false)}
      onEnded={(e) => {
        const el = e.currentTarget;
        el.currentTime = HOLIDAY_SONG_LYRIC_START_SEC;
        void el.play().catch(() => null);
      }}
    />
  );

  if (!authChecked) {
    return (
      <div className="min-h-screen bg-[#1c1020] text-[#ffe4ef] flex flex-col items-center justify-center gap-3 text-sm">
        {audioElement}
        <img
          src={angelicMascotUrl}
          alt="Angelic Winter bunny"
          referrerPolicy="no-referrer"
          className="w-16 h-16 rounded-full object-cover border-2 border-pink-200/45 cute-float"
        />
        <span>Loading Angelic Winter...</span>
      </div>
    );
  }

  if (!sessionToken) {
    return (
      <>
        {audioElement}
        <ConsoleAuthGate
          needsClaim={needsClaim}
          hasEnvPasscode={hasEnvPasscode}
          audio={holidayAudio}
          onAuthenticated={(token) => {
            setSessionToken(token);
            setNeedsClaim(false);
          }}
          onRefreshAuthStatus={() => checkAuthStatus(null)}
        />
      </>
    );
  }

  const liveGuild = overview?.status.guilds.find((g) => g.id === selectedGuildId);
  const allServers = overview?.serverSummaries ?? [];

  const navItems: Array<{ key: TabKey; label: string; icon: React.ReactNode }> = [
    { key: 'overview', label: 'Overview', icon: <LayoutDashboard className="w-4 h-4" /> },
    {
      key: 'servers',
      label: allServers.length > 0 ? `All Servers (${allServers.length})` : 'All Servers',
      icon: <Server className="w-4 h-4" />,
    },
    { key: 'embeds', label: 'Embed Studio', icon: <Palette className="w-4 h-4" /> },
    { key: 'roles', label: 'Custom Role Adder', icon: <Users className="w-4 h-4" /> },
    { key: 'mimu', label: 'Economy & Auto', icon: <Sparkles className="w-4 h-4" /> },
    { key: 'greedbleed', label: 'Mod & Antinuke', icon: <Shield className="w-4 h-4" /> },
    { key: 'sandbox', label: 'Command Sandbox', icon: <Terminal className="w-4 h-4" /> },
  ];

  return (
    <div className="relative min-h-screen bg-[#1c1020] text-[#fff4f8] flex">
      {audioElement}
      <WinterSnowBackdrop />

      {/* Desktop Sidebar */}
      <aside className="relative z-10 hidden lg:flex lg:flex-col w-64 shrink-0 border-r border-pink-200/15 bg-[#241428]/95">
        <div className="relative h-[72px] px-5 flex items-center gap-3 border-b border-pink-200/15">
          <div className="relative shrink-0">
            <img
              src={angelicMascotUrl}
              alt="Angelic Winter bunny mascot"
              referrerPolicy="no-referrer"
              className="w-10 h-10 rounded-full object-cover border border-pink-200/50 bg-[#2c1831]"
            />
            <CoquetteBow className="w-5 h-3.5 absolute -top-1.5 -right-1.5" />
          </div>
          <span className="font-display text-lg font-semibold tracking-tight text-[#fff4f8] whitespace-nowrap">
            Angelic Winter
          </span>
        </div>

        <div className="p-4 border-b border-pink-200/15">
          <label htmlFor="guild-select" className="block text-[11px] font-bold text-[#f2c6da]/80 mb-1.5">
            Active Server ({allServers.length})
          </label>
          <select
            id="guild-select"
            value={selectedGuildId}
            onChange={(e) => {
              void handleSelectServer(e.target.value);
            }}
            className="w-full px-3 py-2 rounded-2xl bg-[#1e1122] border border-pink-200/20 text-xs font-semibold text-[#fff4f8] focus:outline-none focus:border-pink-300/65"
          >
            {allServers.map((s) => (
              <option key={s.guildId} value={s.guildId}>
                {s.name}
                {s.memberCount !== null ? ` (${s.memberCount})` : ' (Saved)'}
              </option>
            ))}
            {allServers.length === 0 && (
              <option value="default">Default Server Template</option>
            )}
          </select>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const active = activeTab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setActiveTab(item.key)}
                className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl text-sm font-semibold transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#c93b74]/28 text-[#fff4f8] border border-pink-300/40'
                    : 'text-[#f2c6da]/75 hover:text-[#fff4f8] hover:bg-white/[0.05] border border-transparent'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <span className={active ? 'text-pink-200' : ''}>{item.icon}</span>
                  <span className="truncate">{item.label}</span>
                </span>
                {active && <TinySparkle className="w-3 h-3 text-amber-200 shrink-0 cute-twinkle" />}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-pink-200/15 space-y-2.5">
          <HolidayMusicPlayer audio={holidayAudio} />

          <a
            href={ANGELIC_WINTER_INVITE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-2xl bg-[#ffe4ef] hover:bg-white text-[#44112c] text-xs font-bold transition-colors whitespace-nowrap"
          >
            <Snowflake className="w-3.5 h-3.5 shrink-0 text-[#c93b74]" />
            <span>join ♡ angelic winter</span>
          </a>
          <a
            href={BOT_OAUTH_INVITE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-2xl bg-[#c93b74] hover:bg-[#dc4e88] text-white text-xs font-bold transition-colors whitespace-nowrap"
          >
            <Gift className="w-3.5 h-3.5 shrink-0" />
            <span>invite bot to ur server!</span>
          </a>
          <button
            type="button"
            onClick={() => setSessionToken(null)}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-2xl bg-[#1e1122] hover:bg-[#341d3a] border border-pink-200/20 text-xs font-semibold text-[#f2c6da]"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Lock Console</span>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/60"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative z-10 w-64 bg-[#241428] border-r border-pink-200/15 flex flex-col">
            <div className="h-16 px-5 flex items-center justify-between border-b border-pink-200/15">
              <div className="flex items-center gap-2.5">
                <img
                  src={angelicMascotUrl}
                  alt="Angelic Winter bunny mascot"
                  referrerPolicy="no-referrer"
                  className="w-8 h-8 rounded-full object-cover border border-pink-200/45"
                />
                <span className="font-display font-semibold text-[#fff4f8]">Angelic Winter</span>
              </div>
              <button
                type="button"
                aria-label="Close navigation"
                onClick={() => setMobileNavOpen(false)}
                className="p-1.5 text-pink-200/80 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
              {navItems.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.key);
                    setMobileNavOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-sm font-semibold ${
                    activeTab === item.key
                      ? 'bg-[#c93b74]/28 text-[#fff4f8] border border-pink-300/40'
                      : 'text-[#f2c6da]/75 hover:text-[#fff4f8]'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              ))}
            </nav>
            <div className="p-4 border-t border-pink-200/15 space-y-2.5">
              <HolidayMusicPlayer audio={holidayAudio} />
              <a
                href={ANGELIC_WINTER_INVITE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-2xl bg-[#ffe4ef] hover:bg-white text-[#44112c] text-xs font-bold whitespace-nowrap"
              >
                <Snowflake className="w-3.5 h-3.5 shrink-0 text-[#c93b74]" />
                <span>join ♡ angelic winter</span>
              </a>
              <a
                href={BOT_OAUTH_INVITE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-2xl bg-[#c93b74] hover:bg-[#dc4e88] text-white text-xs font-bold whitespace-nowrap"
              >
                <Gift className="w-3.5 h-3.5 shrink-0" />
                <span>invite bot to ur server!</span>
              </a>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="relative z-10 flex-1 min-w-0 flex flex-col">
        <header className="h-[72px] px-6 border-b border-pink-200/15 bg-[#241428]/88 backdrop-blur-sm flex items-center justify-between gap-6 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Open navigation"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-2 -ml-2 text-pink-200/80 hover:text-white"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm truncate">
              <span className="text-[#f2c6da]/75 truncate max-w-[180px]">
                {draftConfig?.guildName || 'Angelic Winter'}
              </span>
              <span className="text-pink-200/35">/</span>
              <span className="font-bold text-[#fff4f8] truncate">{TAB_LABELS[activeTab]}</span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {notice && (
              <span
                className={`text-xs font-semibold px-3.5 py-1.5 rounded-2xl border ${
                  notice.type === 'success'
                    ? 'bg-emerald-500/12 border-emerald-300/35 text-emerald-200'
                    : 'bg-[#c93b74]/22 border-pink-300/40 text-[#ffe4ef]'
                }`}
              >
                {notice.text}
              </span>
            )}
            <button
              type="button"
              onClick={handleTogglePlay}
              title={isPlaying ? 'Pause holiday song' : 'Play from "Oh the lights are shining"'}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-[#2c1831] hover:bg-[#38203e] border border-pink-200/22 text-xs font-semibold text-[#ffe8f2] transition-colors whitespace-nowrap shrink-0"
            >
              {isPlaying ? (
                <Pause className="w-3.5 h-3.5 text-pink-200" />
              ) : (
                <Music className="w-3.5 h-3.5 text-pink-200" />
              )}
              <span className="hidden sm:inline">
                {isPlaying ? 'Pause Song' : 'Play Song'}
              </span>
            </button>
            <button
              type="button"
              disabled={!dirty || saving}
              onClick={() => void saveConfig()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-2xl bg-[#c93b74] hover:bg-[#dc4e88] disabled:bg-white/6 disabled:text-[#f2c6da]/45 text-sm font-bold text-white transition-colors whitespace-nowrap shrink-0"
            >
              {saving ? (
                <span>Saving...</span>
              ) : dirty ? (
                <>
                  <Save className="w-4 h-4" />
                  <span>Save Changes</span>
                </>
              ) : (
                <>
                  <Check className="w-4 h-4" />
                  <span>Saved</span>
                </>
              )}
            </button>
          </div>
        </header>

        <main className="flex-1 p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {!overview || !draftConfig ? (
            <div className="py-20 text-center text-sm text-[#f2c6da]/80">
              Loading server configuration...
            </div>
          ) : (
            <>
              {activeTab === 'overview' && (
                <OverviewPanel
                  status={overview.status}
                  config={draftConfig}
                  runtime={overview.runtime}
                  servers={allServers}
                  reconnecting={reconnecting}
                  onReconnect={() => void handleReconnect()}
                  onUpdateConfig={(next) => {
                    setDraftConfig(next);
                    setDirty(true);
                  }}
                  onSelectServer={(gid, tab) => void handleSelectServer(gid, tab)}
                  onNavigate={(tab) => setActiveTab(tab)}
                />
              )}

              {activeTab === 'servers' && (
                <ServersPanel
                  status={overview.status}
                  servers={allServers}
                  activeGuildId={selectedGuildId}
                  reconnecting={reconnecting}
                  onRefresh={() => void handleReconnect()}
                  onSelectServer={(gid, tab) => void handleSelectServer(gid, tab)}
                />
              )}

              {activeTab === 'embeds' && (
                <EmbedStudioPanel
                  config={draftConfig}
                  liveGuild={liveGuild}
                  botConnected={overview.status.connected}
                  onUpdateConfig={(next) => {
                    setDraftConfig(next);
                    setDirty(true);
                  }}
                  onPublishEmbed={handlePublishEmbed}
                />
              )}

              {activeTab === 'roles' && (
                <RoleAdderPanel
                  config={draftConfig}
                  runtime={overview.runtime}
                  liveGuild={liveGuild}
                  botConnected={overview.status.connected}
                  onUpdateConfig={(next) => {
                    setDraftConfig(next);
                    setDirty(true);
                  }}
                  onPublishPanel={handlePublishPanel}
                  onCreateCustomRole={handleCreateCustomRole}
                  onDeleteCustomRole={handleDeleteCustomRole}
                />
              )}

              {activeTab === 'mimu' && (
                <MimuPanel
                  config={draftConfig}
                  liveGuild={liveGuild}
                  onUpdateConfig={(next) => {
                    setDraftConfig(next);
                    setDirty(true);
                  }}
                />
              )}

              {activeTab === 'greedbleed' && (
                <GreedBleedPanel
                  config={draftConfig}
                  runtime={overview.runtime}
                  liveGuild={liveGuild}
                  onUpdateConfig={(next) => {
                    setDraftConfig(next);
                    setDirty(true);
                  }}
                  onClearCase={handleClearCase}
                />
              )}

              {activeTab === 'sandbox' && (
                <SandboxPanel
                  prefix={draftConfig.prefix}
                  onRunCommand={handleRunSandbox}
                />
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
