import React, { useState } from 'react';
import type {
  AntinukePunishment,
  GuildConfig,
  GuildRuntimeData,
  LiveGuildInfo,
} from '../types/bot';

interface GreedBleedPanelProps {
  config: GuildConfig;
  runtime: GuildRuntimeData;
  liveGuild?: LiveGuildInfo;
  onUpdateConfig: (next: GuildConfig) => void;
  onClearCase: (caseId: string) => Promise<void>;
}

export function GreedBleedPanel({
  config,
  runtime,
  liveGuild,
  onUpdateConfig,
  onClearCase,
}: GreedBleedPanelProps) {
  const [newBannedWord, setNewBannedWord] = useState('');
  const [newWhitelistId, setNewWhitelistId] = useState('');

  const snipes = Object.values(runtime.snipes);

  return (
    <div className="space-y-8">
      {/* Bleed Antinuke + AutoMod */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="cute-card bg-[#2c1831] border border-pink-200/20 rounded-3xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-50">Antinuke Shield</h2>
              <p className="text-xs text-slate-400">
                Monitors audit logs every 60 seconds and stops unauthorized mass bans, kicks, or deletions.
              </p>
            </div>
            <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={config.antinuke.enabled}
                onChange={(e) =>
                  onUpdateConfig({
                    ...config,
                    antinuke: { ...config.antinuke, enabled: e.target.checked },
                  })
                }
              />
              <span>Active</span>
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Max Bans / min</label>
              <input
                type="number"
                min={1}
                value={config.antinuke.maxBansPerMin}
                onChange={(e) =>
                  onUpdateConfig({
                    ...config,
                    antinuke: { ...config.antinuke, maxBansPerMin: Number(e.target.value) || 1 },
                  })
                }
                className="w-full px-3 py-1.5 rounded bg-[#1e1122] border border-pink-200/20 font-mono tabular-nums text-sm text-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Max Kicks / min</label>
              <input
                type="number"
                min={1}
                value={config.antinuke.maxKicksPerMin}
                onChange={(e) =>
                  onUpdateConfig({
                    ...config,
                    antinuke: { ...config.antinuke, maxKicksPerMin: Number(e.target.value) || 1 },
                  })
                }
                className="w-full px-3 py-1.5 rounded bg-[#1e1122] border border-pink-200/20 font-mono tabular-nums text-sm text-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Max Channel Deletes / min</label>
              <input
                type="number"
                min={1}
                value={config.antinuke.maxChannelDeletesPerMin}
                onChange={(e) =>
                  onUpdateConfig({
                    ...config,
                    antinuke: { ...config.antinuke, maxChannelDeletesPerMin: Number(e.target.value) || 1 },
                  })
                }
                className="w-full px-3 py-1.5 rounded bg-[#1e1122] border border-pink-200/20 font-mono tabular-nums text-sm text-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Punishment</label>
              <select
                value={config.antinuke.punishment}
                onChange={(e) =>
                  onUpdateConfig({
                    ...config,
                    antinuke: { ...config.antinuke, punishment: e.target.value as AntinukePunishment },
                  })
                }
                className="w-full px-2.5 py-1.5 rounded bg-[#1e1122] border border-pink-200/20 text-sm text-slate-100"
              >
                <option value="strip_roles">Strip Admin Roles</option>
                <option value="kick">Kick Executor</option>
                <option value="ban">Ban Executor</option>
              </select>
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={config.antinuke.blockUnauthorizedBots}
              onChange={(e) =>
                onUpdateConfig({
                  ...config,
                  antinuke: { ...config.antinuke, blockUnauthorizedBots: e.target.checked },
                })
              }
            />
            <span>Automatically kick unwhitelisted bots added by non-whitelisted admins</span>
          </label>

          <div className="pt-3 border-t border-pink-200/20 space-y-2">
            <div className="text-xs font-medium text-slate-300">Whitelisted User IDs</div>
            <div className="flex gap-2">
              <input
                type="text"
                value={newWhitelistId}
                onChange={(e) => setNewWhitelistId(e.target.value)}
                placeholder="Discord User ID"
                className="flex-1 px-3 py-1.5 rounded bg-[#1e1122] border border-pink-200/20 font-mono text-xs text-slate-100"
              />
              <button
                type="button"
                onClick={() => {
                  const id = newWhitelistId.trim();
                  if (!id || config.antinuke.whitelistedUserIds.includes(id)) return;
                  onUpdateConfig({
                    ...config,
                    antinuke: {
                      ...config.antinuke,
                      whitelistedUserIds: [...config.antinuke.whitelistedUserIds, id],
                    },
                  });
                  setNewWhitelistId('');
                }}
                className="px-3 py-1.5 rounded bg-white/5 hover:bg-white/10 border border-pink-200/20 text-xs text-slate-200"
              >
                Whitelist
              </button>
            </div>
            {config.antinuke.whitelistedUserIds.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {config.antinuke.whitelistedUserIds.map((uid) => (
                  <button
                    key={uid}
                    type="button"
                    onClick={() =>
                      onUpdateConfig({
                        ...config,
                        antinuke: {
                          ...config.antinuke,
                          whitelistedUserIds: config.antinuke.whitelistedUserIds.filter((x) => x !== uid),
                        },
                      })
                    }
                    className="px-2.5 py-1 rounded bg-[#1e1122] border border-pink-200/20 font-mono text-xs text-slate-300"
                  >
                    {uid} ×
                  </button>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* AutoMod & Starboard */}
        <section className="cute-card bg-[#2c1831] border border-pink-200/20 rounded-3xl p-6 space-y-5">
          <div>
            <h2 className="text-base font-semibold text-slate-50">AutoMod & Starboard</h2>
            <p className="text-xs text-slate-400">Filter Discord invites and banned phrases, plus highlight top messages.</p>
          </div>

          <div className="space-y-2.5">
            <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={config.automod.antiInvite}
                onChange={(e) =>
                  onUpdateConfig({
                    ...config,
                    automod: { ...config.automod, antiInvite: e.target.checked },
                  })
                }
              />
              <span>Block unauthorized Discord invite links (discord.gg)</span>
            </label>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-medium text-slate-300">Banned Phrases</div>
            <div className="flex gap-2">
              <input
                type="text"
                value={newBannedWord}
                onChange={(e) => setNewBannedWord(e.target.value)}
                placeholder="Add phrase to auto-delete..."
                className="flex-1 px-3 py-1.5 rounded bg-[#1e1122] border border-pink-200/20 text-xs text-slate-100"
              />
              <button
                type="button"
                onClick={() => {
                  const w = newBannedWord.trim();
                  if (!w || config.automod.bannedWords.includes(w)) return;
                  onUpdateConfig({
                    ...config,
                    automod: {
                      ...config.automod,
                      bannedWords: [...config.automod.bannedWords, w],
                    },
                  });
                  setNewBannedWord('');
                }}
                className="px-3 py-1.5 rounded bg-white/5 hover:bg-white/10 border border-pink-200/20 text-xs text-slate-200"
              >
                Add
              </button>
            </div>
            {config.automod.bannedWords.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {config.automod.bannedWords.map((w) => (
                  <button
                    key={w}
                    type="button"
                    onClick={() =>
                      onUpdateConfig({
                        ...config,
                        automod: {
                          ...config.automod,
                          bannedWords: config.automod.bannedWords.filter((x) => x !== w),
                        },
                      })
                    }
                    className="px-2.5 py-1 rounded bg-[#1e1122] border border-pink-200/20 text-xs text-slate-300"
                  >
                    {w} ×
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="pt-4 border-t border-pink-200/20 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-300">Starboard</span>
              <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.starboard.enabled}
                  onChange={(e) =>
                    onUpdateConfig({
                      ...config,
                      starboard: { ...config.starboard, enabled: e.target.checked },
                    })
                  }
                />
                <span>Enabled</span>
              </label>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2">
                {liveGuild && liveGuild.channels.length > 0 ? (
                  <select
                    value={config.starboard.channelId}
                    onChange={(e) =>
                      onUpdateConfig({
                        ...config,
                        starboard: { ...config.starboard, channelId: e.target.value },
                      })
                    }
                    className="w-full px-2.5 py-1.5 rounded bg-[#1e1122] border border-pink-200/20 text-xs text-slate-100"
                  >
                    <option value="">Starboard channel...</option>
                    {liveGuild.channels.map((c) => (
                      <option key={c.id} value={c.id}>
                        #{c.name}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    value={config.starboard.channelId}
                    onChange={(e) =>
                      onUpdateConfig({
                        ...config,
                        starboard: { ...config.starboard, channelId: e.target.value },
                      })
                    }
                    placeholder="Starboard Channel ID"
                    className="w-full px-2.5 py-1.5 rounded bg-[#1e1122] border border-pink-200/20 font-mono text-xs text-slate-100"
                  />
                )}
              </div>
              <input
                type="number"
                min={1}
                value={config.starboard.threshold}
                onChange={(e) =>
                  onUpdateConfig({
                    ...config,
                    starboard: { ...config.starboard, threshold: Number(e.target.value) || 3 },
                  })
                }
                placeholder="Stars"
                className="px-2.5 py-1.5 rounded bg-[#1e1122] border border-pink-200/20 font-mono tabular-nums text-xs text-slate-100"
              />
            </div>
          </div>
        </section>
      </div>

      {/* Greed Moderation Cases */}
      <section className="bg-[#2c1831] border border-pink-200/20 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-pink-200/20 flex items-center justify-between">
          <div>
            <h3 className="text-base font-semibold text-slate-50">Moderation Cases</h3>
            <p className="text-xs text-slate-400">Warnings, timeouts, kicks, bans, and antinuke actions.</p>
          </div>
          <span className="text-xs font-mono tabular-nums text-slate-400">{runtime.cases.length} total</span>
        </div>

        {runtime.cases.length === 0 ? (
          <div className="px-6 py-8 text-center text-sm text-slate-400">
            No moderation cases recorded yet. Try <code className="text-pink-200">/warn @Alex spam</code> in the Sandbox.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-pink-200/20 text-slate-400">
                <tr>
                  <th className="py-3 px-6 font-medium">Case</th>
                  <th className="py-3 px-4 font-medium">Action</th>
                  <th className="py-3 px-4 font-medium">Target</th>
                  <th className="py-3 px-4 font-medium">Reason</th>
                  <th className="py-3 px-4 font-medium">Moderator</th>
                  <th className="py-3 px-6 font-medium text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {runtime.cases.slice(0, 20).map((c) => (
                  <tr key={c.id} className="hover:bg-white/[0.02]">
                    <td className="py-3 px-6 font-mono tabular-nums text-slate-300">#{c.caseNumber}</td>
                    <td className="py-3 px-4 uppercase font-medium text-amber-300">{c.type}</td>
                    <td className="py-3 px-4 text-slate-100">{c.username}</td>
                    <td className="py-3 px-4 text-slate-300 max-w-xs truncate">{c.reason}</td>
                    <td className="py-3 px-4 text-slate-400">{c.moderatorName}</td>
                    <td className="py-3 px-6 text-right">
                      {c.active ? (
                        <button
                          type="button"
                          onClick={() => onClearCase(c.id)}
                          className="text-red-300 hover:text-pink-200 font-medium"
                        >
                          Clear
                        </button>
                      ) : (
                        <span className="text-slate-500">Cleared</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Snipe Buffer */}
      <section className="cute-card bg-[#2c1831] border border-pink-200/20 rounded-3xl p-6 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-semibold text-slate-50">Channel Snipe Buffer</h3>
          <span className="text-xs font-mono tabular-nums text-slate-400">{snipes.length} captured</span>
        </div>
        {snipes.length === 0 ? (
          <p className="text-sm text-slate-400">
            Recently deleted Discord messages appear here and can be recalled with <code className="text-pink-200">{config.prefix}snipe</code>.
          </p>
        ) : (
          <div className="space-y-2">
            {snipes.map((s) => (
              <div key={s.channelId} className="bg-[#1e1122] border border-pink-200/20 rounded-lg p-3 text-xs">
                <div className="flex items-center justify-between text-slate-400 mb-1">
                  <span>#{s.channelName} · {s.authorTag}</span>
                  <span className="font-mono tabular-nums">{new Date(s.deletedAt).toLocaleTimeString()}</span>
                </div>
                <p className="text-slate-200">{s.content || '(attachment)'}</p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
