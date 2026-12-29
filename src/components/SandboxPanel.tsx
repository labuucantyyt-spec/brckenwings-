import React, { useState } from 'react';
import { Send } from 'lucide-react';
import type { SandboxResult } from '../types/bot';
import { DiscordEmbedPreview } from './DiscordEmbedPreview';

interface SandboxEntry {
  id: string;
  author: string;
  input: string;
  result: SandboxResult;
  timestamp: number;
}

interface SandboxPanelProps {
  prefix: string;
  onRunCommand: (input: string) => Promise<SandboxResult>;
}

export function SandboxPanel({ prefix: _prefix, onRunCommand }: SandboxPanelProps) {
  const [input, setInput] = useState('/help');
  const [running, setRunning] = useState(false);
  const [entries, setEntries] = useState<SandboxEntry[]>([]);

  const presets = [
    '/help',
    '/chat hsy mga bading try nyo aq',
    '/embed rules',
    '/daily',
    '/bal',
    '/shop',
    '/buy VIP Lounge Pass',
    '/customrole Royal #818cf8',
    '/rolepanel',
    '/roleadd @Alex VIP',
    '/warn @Alex Spamming',
    '/antinuke',
    '/autoresponder create gm | Good morning {user.mention}!',
    '/autoresponder list',
    '/autoresponder run boost perks',
  ];

  async function submitCommand(cmdText: string) {
    const trimmed = cmdText.trim();
    if (!trimmed || running) return;
    setRunning(true);
    try {
      const result = await onRunCommand(trimmed);
      setEntries((prev) => [
        {
          id: `${Date.now()}-${Math.random()}`,
          author: 'PreviewUser',
          input: trimmed,
          result,
          timestamp: Date.now(),
        },
        ...prev,
      ]);
      setInput('');
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left: Presets & Input */}
      <section className="lg:col-span-5 cute-card bg-[#2c1831] border border-pink-200/20 rounded-3xl p-6 space-y-5">
        <div>
          <h2 className="text-lg font-semibold text-slate-50">Command Sandbox</h2>
          <p className="text-sm text-slate-400 mt-1">
            Execute live bot commands, autoresponders, shop purchases, and custom role commands against your active configuration.
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submitCommand(input);
          }}
          className="flex gap-2"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Type a command like /daily or /autoresponder create gm | Good morning!"
            className="flex-1 px-3.5 py-2.5 rounded-2xl bg-[#1e1122] border border-pink-200/20 font-mono text-sm text-slate-100 focus:outline-none focus:border-pink-300/65"
          />
          <button
            type="submit"
            disabled={running}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#c93b74] hover:bg-[#dc4e88] disabled:opacity-50 text-sm font-medium text-white shrink-0"
          >
            <Send className="w-4 h-4" />
            <span>Run</span>
          </button>
        </form>

        <div className="space-y-2 pt-2 border-t border-pink-200/20">
          <div className="text-xs font-medium text-slate-400">Quick Test Commands</div>
          <div className="flex flex-wrap gap-2">
            {presets.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => void submitCommand(preset)}
                className="px-2.5 py-1.5 rounded-md bg-[#1e1122] hover:bg-white/5 border border-pink-200/20 font-mono text-xs text-slate-300 transition-colors"
              >
                {preset}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Right: Discord Channel Transcript */}
      <section className="lg:col-span-7 bg-[#313338] border border-pink-200/20 rounded-2xl p-6 min-h-[420px] space-y-5">
        <div className="flex items-center justify-between pb-3 border-b border-pink-200/20">
          <span className="text-sm font-medium text-slate-200"># bot-commands</span>
          <span className="text-xs text-slate-400">Simulated Discord Channel</span>
        </div>

        {entries.length === 0 ? (
          <div className="py-16 text-center text-sm text-slate-400">
            Click a quick test command or type one on the left to preview the bot&apos;s Discord response.
          </div>
        ) : (
          <div className="space-y-5">
            {entries.map((entry) => (
              <div key={entry.id} className="space-y-3">
                {/* User Message */}
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-full bg-slate-600 flex items-center justify-center text-xs font-medium text-white shrink-0">
                    PU
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-white">{entry.author}</span>
                      <span className="text-xs text-slate-400 font-mono">
                        {new Date(entry.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                    <p className="text-sm text-slate-200 font-mono mt-0.5">{entry.input}</p>
                  </div>
                </div>

                {/* Bot Reply */}
                <div className="pl-4">
                  {entry.result.error ? (
                    <div className="flex items-start gap-3">
                      <div className="w-9 h-9 rounded-full bg-rose-500 flex items-center justify-center text-xs font-semibold text-white shrink-0">
                        AW
                      </div>
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium text-white">Angelic Winter</span>
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-[#5865F2] text-white">
                            APP
                          </span>
                        </div>
                        <p className="text-sm text-red-300">{entry.result.error}</p>
                      </div>
                    </div>
                  ) : (
                    <DiscordEmbedPreview
                      messageContent={entry.result.replyText}
                      authorName={entry.result.embed?.authorName}
                      authorIconUrl={entry.result.embed?.authorIconUrl}
                      title={entry.result.embed?.title}
                      titleUrl={entry.result.embed?.titleUrl}
                      description={entry.result.embed?.description}
                      color={entry.result.embed?.color}
                      thumbnailUrl={entry.result.embed?.thumbnailUrl}
                      imageUrl={entry.result.embed?.imageUrl}
                      footerText={entry.result.embed?.footer}
                      footerIconUrl={entry.result.embed?.footerIconUrl}
                      timestamp={entry.result.embed?.timestamp}
                      fields={entry.result.embed?.fields}
                      buttons={entry.result.buttons}
                    />
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
