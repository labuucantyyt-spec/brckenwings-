import React, { useState } from 'react';
import { Gift, Heart, Lock, ShieldCheck, Snowflake } from 'lucide-react';
import { angelicMascotUrl, CoquetteBow, TinySparkle } from './CuteDecor';
import { HolidayMusicPlayer, type HolidayAudioState } from './HolidayMusicPlayer';
import { WinterSnowBackdrop } from './WinterSnowBackdrop';

export const ANGELIC_WINTER_INVITE_URL = 'https://discord.gg/mBzBmFQzS';
export const BOT_OAUTH_INVITE_URL =
  'https://discord.com/oauth2/authorize?client_id=1579788292294053982&permissions=8&integration_type=0&scope=bot';

interface ConsoleAuthGateProps {
  needsClaim: boolean;
  hasEnvPasscode: boolean;
  audio: HolidayAudioState;
  onAuthenticated: (token: string) => void;
  onRefreshAuthStatus: () => Promise<void>;
}

export function ConsoleAuthGate({
  needsClaim,
  hasEnvPasscode,
  audio,
  onAuthenticated,
  onRefreshAuthStatus,
}: ConsoleAuthGateProps) {
  const [passcode, setPasscode] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (passcode.trim().length < 4) {
      setError('Passcode must be at least 4 characters.');
      return;
    }
    if (needsClaim && passcode !== confirmPasscode) {
      setError('Passcodes do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const endpoint = needsClaim ? '/api/auth/claim' : '/api/auth/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: passcode.trim() }),
      });
      const data = (await res.json()) as { token?: string; error?: string };
      if (res.status === 409 && needsClaim) {
        await onRefreshAuthStatus();
        setConfirmPasscode('');
        setError('An admin passcode is already set in Secrets or server storage. Enter that passcode to sign in.');
        return;
      }
      if (!res.ok || !data.token) {
        setError(data.error || 'Authentication failed.');
        return;
      }
      onAuthenticated(data.token);
    } catch {
      setError('Unable to reach server.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="relative min-h-screen bg-[#1c1020] text-[#fff4f8] flex items-center justify-center p-6">
      <WinterSnowBackdrop />
      <div className="relative z-10 w-full max-w-md space-y-4">
        <div className="relative cute-card bg-[#2c1831]/95 border border-pink-200/20 rounded-3xl p-8 pt-10">
          {/* Satin ribbon bow perched on top center of the card */}
          <div className="absolute -top-3.5 left-1/2 -translate-x-1/2">
            <CoquetteBow className="w-11 h-7 drop-shadow" />
          </div>

          <div className="flex flex-col items-center text-center mb-6">
            <div className="relative mb-3.5 cute-float">
              <img
                src={angelicMascotUrl}
                alt="Angelic Winter bunny mascot holding a glowing star"
                referrerPolicy="no-referrer"
                className="w-24 h-24 rounded-full object-cover border-2 border-pink-200/45 shadow-lg shadow-pink-950/50 bg-[#241528]"
              />
              <TinySparkle className="w-4 h-4 text-amber-200 absolute -top-0.5 -right-1 cute-twinkle" />
              <TinySparkle className="w-3 h-3 text-pink-200 absolute bottom-1 -left-1.5 cute-twinkle" />
            </div>

            <h1 className="text-2xl font-semibold tracking-tight text-[#fff4f8] flex items-center justify-center gap-2">
              {needsClaim ? (
                <ShieldCheck className="w-5 h-5 text-pink-200 shrink-0" />
              ) : (
                <Lock className="w-4 h-4 text-pink-200 shrink-0" />
              )}
              <span>{needsClaim ? 'Set Console Passcode' : 'Angelic Winter'}</span>
            </h1>
            <p className="text-sm text-[#f2c6da]/85 mt-1.5 max-w-xs leading-relaxed">
              {needsClaim
                ? 'Create a cozy admin passcode to protect your bot settings and live Discord actions.'
                : hasEnvPasscode
                  ? 'Enter your secret passcode to step inside the snowy dashboard.'
                  : 'Enter your passcode to peek inside and manage your cute winter bot.'}
            </p>
          </div>

          <div className="cute-lace-divider mb-5" aria-hidden="true" />

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="console-passcode" className="block text-sm font-semibold text-[#ffe8f2] mb-1.5">
                {needsClaim ? 'New Passcode' : 'Passcode'}
              </label>
              <input
                id="console-passcode"
                type="password"
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder="Minimum 4 characters"
                autoFocus
                className="w-full px-4 py-2.5 rounded-2xl bg-[#1e1122] border border-pink-200/20 text-sm text-[#fff4f8] placeholder-[#f2c6da]/45 focus:outline-none focus:border-pink-300/70 transition-colors"
              />
            </div>

            {needsClaim && (
              <div>
                <label htmlFor="confirm-passcode" className="block text-sm font-semibold text-[#ffe8f2] mb-1.5">
                  Confirm Passcode
                </label>
                <input
                  id="confirm-passcode"
                  type="password"
                  value={confirmPasscode}
                  onChange={(e) => setConfirmPasscode(e.target.value)}
                  placeholder="Re-enter passcode"
                  className="w-full px-4 py-2.5 rounded-2xl bg-[#1e1122] border border-pink-200/20 text-sm text-[#fff4f8] placeholder-[#f2c6da]/45 focus:outline-none focus:border-pink-300/70 transition-colors"
                />
              </div>
            )}

            {error && (
              <p className="text-sm text-[#ffe4ef] bg-[#c93b74]/20 border border-pink-300/35 rounded-2xl px-3.5 py-2">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-4 rounded-2xl bg-[#c93b74] hover:bg-[#dc4e88] disabled:opacity-50 text-white text-sm font-bold transition-colors shadow-sm shadow-pink-950/50"
            >
              {submitting
                ? 'Opening...'
                : needsClaim
                  ? 'Save Passcode & Open Console'
                  : 'Sign In'}
            </button>
          </form>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <a
            href={ANGELIC_WINTER_INVITE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-[#ffe4ef] hover:bg-white text-[#44112c] text-sm font-bold transition-colors whitespace-nowrap shrink-0"
          >
            <Snowflake className="w-4 h-4 shrink-0 text-[#c93b74]" />
            <span>join ♡ angelic winter</span>
          </a>
          <a
            href={BOT_OAUTH_INVITE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-[#2c1831] hover:bg-[#38203e] border border-pink-200/25 text-[#ffe8f2] text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
          >
            <Gift className="w-4 h-4 text-pink-200 shrink-0" />
            <span>invite bot to ur server!</span>
          </a>
        </div>

        <HolidayMusicPlayer audio={audio} compact />

        <p className="text-center text-xs text-[#f2c6da]/65 flex items-center justify-center gap-1.5">
          <Heart className="w-3 h-3 text-pink-300" />
          <span>Made with cozy winter sparkles</span>
        </p>
      </div>
    </div>
  );
}
