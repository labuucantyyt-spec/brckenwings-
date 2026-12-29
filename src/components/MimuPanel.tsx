import React, { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type {
  Autoresponder,
  GuildConfig,
  LiveGuildInfo,
  MatchType,
  ShopItem,
} from '../types/bot';
import { DiscordEmbedPreview } from './DiscordEmbedPreview';

interface MimuPanelProps {
  config: GuildConfig;
  liveGuild?: LiveGuildInfo;
  onUpdateConfig: (next: GuildConfig) => void;
}

export function MimuPanel({ config, liveGuild, onUpdateConfig }: MimuPanelProps) {
  const [subTab, setSubTab] = useState<'economy' | 'autoresponders' | 'chat' | 'greeter'>('economy');

  function addShopItem() {
    const item: ShopItem = {
      id: `item-${Date.now()}`,
      name: 'Custom Perk',
      description: 'Grants a special role or perk.',
      price: 1500,
      roleId: '',
      roleName: 'Perk',
      emoji: '🎁',
      stock: null,
    };
    onUpdateConfig({ ...config, shopItems: [...config.shopItems, item] });
  }

  function addAutoresponder() {
    const ar: Autoresponder = {
      id: `ar-${Date.now()}`,
      trigger: 'welcome',
      matchType: 'contains',
      response: 'Hey {user.mention}, welcome to {server}!',
      embedEnabled: false,
      embedTitle: '',
      embedDescription: '',
      embedColor: '#818cf8',
      embedFooter: '',
      enabled: true,
    };
    onUpdateConfig({ ...config, autoresponders: [...config.autoresponders, ar] });
  }

  return (
    <div className="space-y-6">
      {/* Sub-navigation */}
      <div className="flex items-center gap-1 p-1 bg-[#2c1831] border border-pink-200/20 rounded-lg w-fit">
        <button
          type="button"
          onClick={() => setSubTab('economy')}
          className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
            subTab === 'economy' ? 'bg-[#c93b74] text-white' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          Economy & Shop
        </button>
        <button
          type="button"
          onClick={() => setSubTab('autoresponders')}
          className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
            subTab === 'autoresponders' ? 'bg-[#c93b74] text-white' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          Autoresponders ({config.autoresponders.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('chat')}
          className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
            subTab === 'chat' ? 'bg-[#c93b74] text-white' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          Bot Chat Style
        </button>
        <button
          type="button"
          onClick={() => setSubTab('greeter')}
          className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
            subTab === 'greeter' ? 'bg-[#c93b74] text-white' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          Welcome & Leave
        </button>
      </div>

      {subTab === 'economy' && (
        <div className="space-y-6">
          <section className="cute-card bg-[#2c1831] border border-pink-200/20 rounded-3xl p-6 space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold text-slate-50">Currency & Payouts</h2>
                <p className="text-sm text-slate-400">
                  Configure your server currency for /bal, /daily, /work, and /slots.
                </p>
              </div>
              <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.economy.enabled}
                  onChange={(e) =>
                    onUpdateConfig({
                      ...config,
                      economy: { ...config.economy, enabled: e.target.checked },
                    })
                  }
                />
                <span>Enabled</span>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Currency Name</label>
                <input
                  type="text"
                  value={config.economy.currencyName}
                  onChange={(e) =>
                    onUpdateConfig({
                      ...config,
                      economy: { ...config.economy, currencyName: e.target.value },
                    })
                  }
                  className="w-full px-3 py-2 rounded-2xl bg-[#1e1122] border border-pink-200/20 text-sm text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Currency Symbol</label>
                <input
                  type="text"
                  value={config.economy.currencySymbol}
                  onChange={(e) =>
                    onUpdateConfig({
                      ...config,
                      economy: { ...config.economy, currencySymbol: e.target.value },
                    })
                  }
                  className="w-full px-3 py-2 rounded-2xl bg-[#1e1122] border border-pink-200/20 text-sm text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Daily Min / Max</label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    value={config.economy.dailyMin}
                    onChange={(e) =>
                      onUpdateConfig({
                        ...config,
                        economy: { ...config.economy, dailyMin: Number(e.target.value) || 0 },
                      })
                    }
                    className="w-full px-2.5 py-2 rounded-2xl bg-[#1e1122] border border-pink-200/20 font-mono tabular-nums text-sm text-slate-100"
                  />
                  <input
                    type="number"
                    value={config.economy.dailyMax}
                    onChange={(e) =>
                      onUpdateConfig({
                        ...config,
                        economy: { ...config.economy, dailyMax: Number(e.target.value) || 0 },
                      })
                    }
                    className="w-full px-2.5 py-2 rounded-2xl bg-[#1e1122] border border-pink-200/20 font-mono tabular-nums text-sm text-slate-100"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Starting Balance</label>
                <input
                  type="number"
                  value={config.economy.startBalance}
                  onChange={(e) =>
                    onUpdateConfig({
                      ...config,
                      economy: { ...config.economy, startBalance: Number(e.target.value) || 0 },
                    })
                  }
                  className="w-full px-3 py-2 rounded-2xl bg-[#1e1122] border border-pink-200/20 font-mono tabular-nums text-sm text-slate-100"
                />
              </div>
            </div>
          </section>

          {/* Shop Builder */}
          <section className="cute-card bg-[#2c1831] border border-pink-200/20 rounded-3xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-semibold text-slate-50">Role & Item Shop</h3>
                <p className="text-xs text-slate-400">
                  Items bought with <code className="text-pink-200">{config.prefix}buy &lt;item&gt;</code> automatically grant the linked Discord role.
                </p>
              </div>
              <button
                type="button"
                onClick={addShopItem}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#c93b74] hover:bg-[#dc4e88] text-xs font-medium text-white"
              >
                <Plus className="w-4 h-4" />
                <span>Add Shop Item</span>
              </button>
            </div>

            <div className="space-y-3">
              {config.shopItems.map((item) => (
                <div
                  key={item.id}
                  className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center bg-[#1e1122] border border-pink-200/20 rounded-lg p-3.5"
                >
                  <div className="lg:col-span-1">
                    <input
                      type="text"
                      value={item.emoji}
                      onChange={(e) =>
                        onUpdateConfig({
                          ...config,
                          shopItems: config.shopItems.map((it) =>
                            it.id === item.id ? { ...it, emoji: e.target.value } : it
                          ),
                        })
                      }
                      className="w-full px-2 py-1.5 rounded bg-[#2c1831] border border-pink-200/20 text-center text-sm"
                    />
                  </div>
                  <div className="lg:col-span-3">
                    <input
                      type="text"
                      value={item.name}
                      onChange={(e) =>
                        onUpdateConfig({
                          ...config,
                          shopItems: config.shopItems.map((it) =>
                            it.id === item.id ? { ...it, name: e.target.value } : it
                          ),
                        })
                      }
                      placeholder="Item name"
                      className="w-full px-2.5 py-1.5 rounded bg-[#2c1831] border border-pink-200/20 text-xs text-slate-100"
                    />
                  </div>
                  <div className="lg:col-span-3">
                    <input
                      type="text"
                      value={item.description}
                      onChange={(e) =>
                        onUpdateConfig({
                          ...config,
                          shopItems: config.shopItems.map((it) =>
                            it.id === item.id ? { ...it, description: e.target.value } : it
                          ),
                        })
                      }
                      placeholder="Description"
                      className="w-full px-2.5 py-1.5 rounded bg-[#2c1831] border border-pink-200/20 text-xs text-slate-100"
                    />
                  </div>
                  <div className="lg:col-span-2">
                    <input
                      type="number"
                      value={item.price}
                      onChange={(e) =>
                        onUpdateConfig({
                          ...config,
                          shopItems: config.shopItems.map((it) =>
                            it.id === item.id ? { ...it, price: Number(e.target.value) || 0 } : it
                          ),
                        })
                      }
                      placeholder="Price"
                      className="w-full px-2.5 py-1.5 rounded bg-[#2c1831] border border-pink-200/20 font-mono tabular-nums text-xs text-slate-100"
                    />
                  </div>
                  <div className="lg:col-span-2">
                    {liveGuild && liveGuild.roles.length > 0 ? (
                      <select
                        value={item.roleId}
                        onChange={(e) => {
                          const role = liveGuild.roles.find((r) => r.id === e.target.value);
                          onUpdateConfig({
                            ...config,
                            shopItems: config.shopItems.map((it) =>
                              it.id === item.id
                                ? { ...it, roleId: e.target.value, roleName: role?.name ?? it.roleName }
                                : it
                            ),
                          });
                        }}
                        className="w-full px-2 py-1.5 rounded bg-[#2c1831] border border-pink-200/20 text-xs text-slate-100"
                      >
                        <option value="">No role reward</option>
                        {liveGuild.roles.map((r) => (
                          <option key={r.id} value={r.id}>
                            @{r.name}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type="text"
                        value={item.roleName}
                        onChange={(e) =>
                          onUpdateConfig({
                            ...config,
                            shopItems: config.shopItems.map((it) =>
                              it.id === item.id ? { ...it, roleName: e.target.value } : it
                            ),
                          })
                        }
                        placeholder="Role Name"
                        className="w-full px-2.5 py-1.5 rounded bg-[#2c1831] border border-pink-200/20 text-xs text-slate-100"
                      />
                    )}
                  </div>
                  <div className="lg:col-span-1 flex justify-end">
                    <button
                      type="button"
                      aria-label="Delete shop item"
                      onClick={() =>
                        onUpdateConfig({
                          ...config,
                          shopItems: config.shopItems.filter((it) => it.id !== item.id),
                        })
                      }
                      className="p-1.5 text-slate-400 hover:text-red-400"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {subTab === 'autoresponders' && (
        <section className="cute-card bg-[#2c1831] border border-pink-200/20 rounded-3xl p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold text-slate-50">Custom Autoresponders (/autoresponder)</h2>
              <p className="text-xs text-slate-400 mt-1">
                Variables supported: <code className="text-pink-200">{'{user.mention}'}</code>,{' '}
                <code className="text-pink-200">{'{user.name}'}</code>,{' '}
                <code className="text-pink-200">{'{server}'}</code>,{' '}
                <code className="text-pink-200">{'{membercount}'}</code>,{' '}
                <code className="text-pink-200">{'{balance}'}</code>,{' '}
                <code className="text-pink-200">{'{currency}'}</code>
              </p>
            </div>
            <button
              type="button"
              onClick={addAutoresponder}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#c93b74] hover:bg-[#dc4e88] text-xs font-medium text-white whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Add Autoresponder</span>
            </button>
          </div>

          <div className="space-y-4">
            {config.autoresponders.map((ar) => (
              <div key={ar.id} className="bg-[#1e1122] border border-pink-200/20 rounded-xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[240px]">
                    <input
                      type="text"
                      value={ar.trigger}
                      onChange={(e) =>
                        onUpdateConfig({
                          ...config,
                          autoresponders: config.autoresponders.map((x) =>
                            x.id === ar.id ? { ...x, trigger: e.target.value } : x
                          ),
                        })
                      }
                      placeholder="Trigger phrase"
                      className="px-3 py-1.5 rounded bg-[#2c1831] border border-pink-200/20 text-sm text-slate-100 w-56"
                    />
                    <select
                      value={ar.matchType}
                      onChange={(e) =>
                        onUpdateConfig({
                          ...config,
                          autoresponders: config.autoresponders.map((x) =>
                            x.id === ar.id ? { ...x, matchType: e.target.value as MatchType } : x
                          ),
                        })
                      }
                      className="px-2.5 py-1.5 rounded bg-[#2c1831] border border-pink-200/20 text-xs text-slate-200"
                    >
                      <option value="exact">Exact Match</option>
                      <option value="contains">Contains</option>
                      <option value="startsWith">Starts With</option>
                    </select>
                    <label className="inline-flex items-center gap-1.5 text-xs text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={ar.embedEnabled}
                        onChange={(e) =>
                          onUpdateConfig({
                            ...config,
                            autoresponders: config.autoresponders.map((x) =>
                              x.id === ar.id ? { ...x, embedEnabled: e.target.checked } : x
                            ),
                          })
                        }
                      />
                      <span>Send as Embed</span>
                    </label>
                  </div>
                  <button
                    type="button"
                    aria-label="Delete autoresponder"
                    onClick={() =>
                      onUpdateConfig({
                        ...config,
                        autoresponders: config.autoresponders.filter((x) => x.id !== ar.id),
                      })
                    }
                    className="p-1.5 text-slate-400 hover:text-red-400"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                {ar.embedEnabled ? (
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <input
                        type="text"
                        value={ar.embedAuthorName ?? ''}
                        onChange={(e) =>
                          onUpdateConfig({
                            ...config,
                            autoresponders: config.autoresponders.map((x) =>
                              x.id === ar.id ? { ...x, embedAuthorName: e.target.value } : x
                            ),
                          })
                        }
                        placeholder="Author Name"
                        className="px-3 py-1.5 rounded bg-[#2c1831] border border-pink-200/20 text-xs text-slate-100"
                      />
                      <input
                        type="url"
                        value={ar.embedAuthorIconUrl ?? ''}
                        onChange={(e) =>
                          onUpdateConfig({
                            ...config,
                            autoresponders: config.autoresponders.map((x) =>
                              x.id === ar.id ? { ...x, embedAuthorIconUrl: e.target.value } : x
                            ),
                          })
                        }
                        placeholder="Author Icon URL"
                        className="px-3 py-1.5 rounded bg-[#2c1831] border border-pink-200/20 text-xs text-slate-100"
                      />
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          value={ar.embedColor || '#818cf8'}
                          onChange={(e) =>
                            onUpdateConfig({
                              ...config,
                              autoresponders: config.autoresponders.map((x) =>
                                x.id === ar.id ? { ...x, embedColor: e.target.value } : x
                              ),
                            })
                          }
                          className="h-8 w-10 rounded bg-transparent border border-pink-200/20 cursor-pointer"
                        />
                        <input
                          type="text"
                          value={ar.embedColor}
                          onChange={(e) =>
                            onUpdateConfig({
                              ...config,
                              autoresponders: config.autoresponders.map((x) =>
                                x.id === ar.id ? { ...x, embedColor: e.target.value } : x
                              ),
                            })
                          }
                          className="w-full px-2.5 py-1.5 rounded bg-[#2c1831] border border-pink-200/20 font-mono text-xs text-slate-100"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <input
                        type="text"
                        value={ar.embedTitle}
                        onChange={(e) =>
                          onUpdateConfig({
                            ...config,
                            autoresponders: config.autoresponders.map((x) =>
                              x.id === ar.id ? { ...x, embedTitle: e.target.value } : x
                            ),
                          })
                        }
                        placeholder="Embed Title"
                        className="px-3 py-1.5 rounded bg-[#2c1831] border border-pink-200/20 text-xs text-slate-100"
                      />
                      <input
                        type="url"
                        value={ar.embedTitleUrl ?? ''}
                        onChange={(e) =>
                          onUpdateConfig({
                            ...config,
                            autoresponders: config.autoresponders.map((x) =>
                              x.id === ar.id ? { ...x, embedTitleUrl: e.target.value } : x
                            ),
                          })
                        }
                        placeholder="Title Link URL"
                        className="px-3 py-1.5 rounded bg-[#2c1831] border border-pink-200/20 text-xs text-slate-100"
                      />
                      <textarea
                        rows={2}
                        value={ar.embedDescription}
                        onChange={(e) =>
                          onUpdateConfig({
                            ...config,
                            autoresponders: config.autoresponders.map((x) =>
                              x.id === ar.id ? { ...x, embedDescription: e.target.value } : x
                            ),
                          })
                        }
                        placeholder="Embed Description"
                        className="sm:col-span-2 px-3 py-1.5 rounded bg-[#2c1831] border border-pink-200/20 text-xs text-slate-100"
                      />
                      <input
                        type="url"
                        value={ar.embedThumbnailUrl ?? ''}
                        onChange={(e) =>
                          onUpdateConfig({
                            ...config,
                            autoresponders: config.autoresponders.map((x) =>
                              x.id === ar.id ? { ...x, embedThumbnailUrl: e.target.value } : x
                            ),
                          })
                        }
                        placeholder="Thumbnail URL (https://...)"
                        className="px-3 py-1.5 rounded bg-[#2c1831] border border-pink-200/20 text-xs text-slate-100"
                      />
                      <input
                        type="url"
                        value={ar.embedImageUrl ?? ''}
                        onChange={(e) =>
                          onUpdateConfig({
                            ...config,
                            autoresponders: config.autoresponders.map((x) =>
                              x.id === ar.id ? { ...x, embedImageUrl: e.target.value } : x
                            ),
                          })
                        }
                        placeholder="Banner Image URL (https://...)"
                        className="px-3 py-1.5 rounded bg-[#2c1831] border border-pink-200/20 text-xs text-slate-100"
                      />
                      <input
                        type="text"
                        value={ar.embedFooter}
                        onChange={(e) =>
                          onUpdateConfig({
                            ...config,
                            autoresponders: config.autoresponders.map((x) =>
                              x.id === ar.id ? { ...x, embedFooter: e.target.value } : x
                            ),
                          })
                        }
                        placeholder="Embed Footer"
                        className="px-3 py-1.5 rounded bg-[#2c1831] border border-pink-200/20 text-xs text-slate-100"
                      />
                      <div className="flex items-center gap-3">
                        <input
                          type="url"
                          value={ar.embedFooterIconUrl ?? ''}
                          onChange={(e) =>
                            onUpdateConfig({
                              ...config,
                              autoresponders: config.autoresponders.map((x) =>
                                x.id === ar.id ? { ...x, embedFooterIconUrl: e.target.value } : x
                              ),
                            })
                          }
                          placeholder="Footer Icon URL"
                          className="flex-1 px-3 py-1.5 rounded bg-[#2c1831] border border-pink-200/20 text-xs text-slate-100"
                        />
                        <label className="inline-flex items-center gap-1.5 text-xs text-slate-300 shrink-0 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={Boolean(ar.embedTimestamp)}
                            onChange={(e) =>
                              onUpdateConfig({
                                ...config,
                                autoresponders: config.autoresponders.map((x) =>
                                  x.id === ar.id ? { ...x, embedTimestamp: e.target.checked } : x
                                ),
                              })
                            }
                          />
                          <span>Time</span>
                        </label>
                      </div>
                    </div>
                  </div>
                ) : (
                  <textarea
                    rows={2}
                    value={ar.response}
                    onChange={(e) =>
                      onUpdateConfig({
                        ...config,
                        autoresponders: config.autoresponders.map((x) =>
                          x.id === ar.id ? { ...x, response: e.target.value } : x
                        ),
                      })
                    }
                    placeholder="Plain text reply..."
                    className="w-full px-3 py-1.5 rounded bg-[#2c1831] border border-pink-200/20 text-xs text-slate-100"
                  />
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {subTab === 'greeter' && (
        <section className="cute-card bg-[#2c1831] border border-pink-200/20 rounded-3xl p-6 space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold text-slate-50">Welcome & Leave Greeters</h2>
              <p className="text-sm text-slate-400">Send custom welcome embeds when members join or leave.</p>
            </div>
            <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={config.welcome.enabled}
                onChange={(e) =>
                  onUpdateConfig({
                    ...config,
                    welcome: { ...config.welcome, enabled: e.target.checked },
                  })
                }
              />
              <span>Welcome Enabled</span>
            </label>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
            <div className="xl:col-span-7 grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Welcome Channel</label>
                {liveGuild && liveGuild.channels.length > 0 ? (
                  <select
                    value={config.welcome.channelId}
                    onChange={(e) =>
                      onUpdateConfig({
                        ...config,
                        welcome: { ...config.welcome, channelId: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 rounded-2xl bg-[#1e1122] border border-pink-200/20 text-sm text-slate-100"
                  >
                    <option value="">Select channel...</option>
                    {liveGuild.channels.map((c) => (
                      <option key={c.id} value={c.id}>
                        #{c.name}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    value={config.welcome.channelId}
                    onChange={(e) =>
                      onUpdateConfig({
                        ...config,
                        welcome: { ...config.welcome, channelId: e.target.value },
                      })
                    }
                    placeholder="Channel ID"
                    className="w-full px-3 py-2 rounded-2xl bg-[#1e1122] border border-pink-200/20 font-mono text-sm text-slate-100"
                  />
                )}
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Accent Color</label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={config.welcome.embedColor || '#6366f1'}
                    onChange={(e) =>
                      onUpdateConfig({
                        ...config,
                        welcome: { ...config.welcome, embedColor: e.target.value },
                      })
                    }
                    className="h-9 w-12 rounded bg-transparent border border-pink-200/20 cursor-pointer"
                  />
                  <input
                    type="text"
                    value={config.welcome.embedColor}
                    onChange={(e) =>
                      onUpdateConfig({
                        ...config,
                        welcome: { ...config.welcome, embedColor: e.target.value },
                      })
                    }
                    className="w-full px-2.5 py-2 rounded-2xl bg-[#1e1122] border border-pink-200/20 font-mono text-xs text-slate-100"
                  />
                </div>
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs text-slate-400 mb-1">Plain Text Above Embed (Optional)</label>
                <input
                  type="text"
                  value={config.welcome.message}
                  onChange={(e) =>
                    onUpdateConfig({
                      ...config,
                      welcome: { ...config.welcome, message: e.target.value },
                    })
                  }
                  className="w-full px-3 py-2 rounded-2xl bg-[#1e1122] border border-pink-200/20 text-sm text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Author Name</label>
                <input
                  type="text"
                  value={config.welcome.embedAuthorName ?? ''}
                  onChange={(e) =>
                    onUpdateConfig({
                      ...config,
                      welcome: { ...config.welcome, embedAuthorName: e.target.value },
                    })
                  }
                  placeholder="Optional author header"
                  className="w-full px-3 py-2 rounded-2xl bg-[#1e1122] border border-pink-200/20 text-xs text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Author Icon URL</label>
                <input
                  type="url"
                  value={config.welcome.embedAuthorIconUrl ?? ''}
                  onChange={(e) =>
                    onUpdateConfig({
                      ...config,
                      welcome: { ...config.welcome, embedAuthorIconUrl: e.target.value },
                    })
                  }
                  placeholder="https://..."
                  className="w-full px-3 py-2 rounded-2xl bg-[#1e1122] border border-pink-200/20 text-xs text-slate-100"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs text-slate-400 mb-1">Welcome Embed Title</label>
                <input
                  type="text"
                  value={config.welcome.embedTitle}
                  onChange={(e) =>
                    onUpdateConfig({
                      ...config,
                      welcome: { ...config.welcome, embedTitle: e.target.value },
                    })
                  }
                  className="w-full px-3 py-2 rounded-2xl bg-[#1e1122] border border-pink-200/20 text-sm text-slate-100"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs text-slate-400 mb-1">Welcome Embed Description</label>
                <textarea
                  rows={3}
                  value={config.welcome.embedDescription}
                  onChange={(e) =>
                    onUpdateConfig({
                      ...config,
                      welcome: { ...config.welcome, embedDescription: e.target.value },
                    })
                  }
                  className="w-full px-3 py-2 rounded-2xl bg-[#1e1122] border border-pink-200/20 text-sm text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Thumbnail URL</label>
                <input
                  type="url"
                  value={config.welcome.embedThumbnailUrl ?? ''}
                  onChange={(e) =>
                    onUpdateConfig({
                      ...config,
                      welcome: { ...config.welcome, embedThumbnailUrl: e.target.value },
                    })
                  }
                  placeholder="https://..."
                  className="w-full px-3 py-2 rounded-2xl bg-[#1e1122] border border-pink-200/20 text-xs text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Banner Image URL</label>
                <input
                  type="url"
                  value={config.welcome.embedImageUrl ?? ''}
                  onChange={(e) =>
                    onUpdateConfig({
                      ...config,
                      welcome: { ...config.welcome, embedImageUrl: e.target.value },
                    })
                  }
                  placeholder="https://..."
                  className="w-full px-3 py-2 rounded-2xl bg-[#1e1122] border border-pink-200/20 text-xs text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Footer Text</label>
                <input
                  type="text"
                  value={config.welcome.embedFooter}
                  onChange={(e) =>
                    onUpdateConfig({
                      ...config,
                      welcome: { ...config.welcome, embedFooter: e.target.value },
                    })
                  }
                  className="w-full px-3 py-2 rounded-2xl bg-[#1e1122] border border-pink-200/20 text-xs text-slate-100"
                />
              </div>
              <div className="flex items-end gap-3">
                <div className="flex-1">
                  <label className="block text-xs text-slate-400 mb-1">Footer Icon URL</label>
                  <input
                    type="url"
                    value={config.welcome.embedFooterIconUrl ?? ''}
                    onChange={(e) =>
                      onUpdateConfig({
                        ...config,
                        welcome: { ...config.welcome, embedFooterIconUrl: e.target.value },
                      })
                    }
                    placeholder="https://..."
                    className="w-full px-3 py-2 rounded-2xl bg-[#1e1122] border border-pink-200/20 text-xs text-slate-100"
                  />
                </div>
                <label className="inline-flex items-center gap-1.5 text-xs text-slate-300 pb-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(config.welcome.embedTimestamp)}
                    onChange={(e) =>
                      onUpdateConfig({
                        ...config,
                        welcome: { ...config.welcome, embedTimestamp: e.target.checked },
                      })
                    }
                  />
                  <span>Time</span>
                </label>
              </div>
            </div>

            <div className="xl:col-span-5 bg-[#313338] rounded-xl p-5 border border-pink-200/20">
              <div className="text-xs text-slate-400 mb-3">Welcome Embed Preview</div>
              <DiscordEmbedPreview
                messageContent={config.welcome.message}
                authorName={config.welcome.embedAuthorName}
                authorIconUrl={config.welcome.embedAuthorIconUrl}
                title={config.welcome.embedTitle}
                description={config.welcome.embedDescription}
                color={config.welcome.embedColor}
                thumbnailUrl={config.welcome.embedThumbnailUrl}
                imageUrl={config.welcome.embedImageUrl}
                footerText={config.welcome.embedFooter}
                footerIconUrl={config.welcome.embedFooterIconUrl}
                timestamp={config.welcome.embedTimestamp}
              />
            </div>
          </div>
        </section>
      )}

      {subTab === 'chat' && (
        <section className="cute-card bg-[#2c1831] border border-pink-200/20 rounded-3xl p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold text-slate-50">Bot Chat & Typing Style</h2>
              <p className="text-xs text-slate-400 mt-1">
                Let members chat via <code className="text-pink-200">/chat</code>, <code className="text-pink-200">@mention</code>, dedicated auto-chat channel, or let the bot randomly chime in and start conversations on its own.
              </p>
            </div>
            <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer shrink-0">
              <input
                type="checkbox"
                checked={config.aiChat?.enabled ?? true}
                onChange={(e) =>
                  onUpdateConfig({
                    ...config,
                    aiChat: { ...config.aiChat, enabled: e.target.checked },
                  })
                }
              />
              <span>Chat Enabled</span>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-slate-400 mb-1">
                Auto-Chat Channel (Optional — replies without @mention)
              </label>
              {liveGuild && liveGuild.channels.length > 0 ? (
                <select
                  value={config.aiChat?.channelId ?? ''}
                  onChange={(e) =>
                    onUpdateConfig({
                      ...config,
                      aiChat: { ...config.aiChat, channelId: e.target.value },
                    })
                  }
                  className="w-full px-3 py-2 rounded-2xl bg-[#1e1122] border border-pink-200/20 text-sm text-slate-100"
                >
                  <option value="">Any active channel (for random chat) / @mention</option>
                  {liveGuild.channels.map((ch) => (
                    <option key={ch.id} value={ch.id}>
                      #{ch.name}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  value={config.aiChat?.channelId ?? ''}
                  onChange={(e) =>
                    onUpdateConfig({
                      ...config,
                      aiChat: { ...config.aiChat, channelId: e.target.value },
                    })
                  }
                  placeholder="Optional Channel ID"
                  className="w-full px-3 py-2 rounded-2xl bg-[#1e1122] border border-pink-200/20 font-mono text-sm text-slate-100"
                />
              )}
            </div>

            <div className="flex flex-col justify-end gap-2 pb-1">
              <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.aiChat?.replyOnMention ?? true}
                  onChange={(e) =>
                    onUpdateConfig({
                      ...config,
                      aiChat: { ...config.aiChat, replyOnMention: e.target.checked },
                    })
                  }
                />
                <span>Reply automatically when @mentioned or replied to</span>
              </label>
              <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.aiChat?.randomChatEnabled ?? true}
                  onChange={(e) =>
                    onUpdateConfig({
                      ...config,
                      aiChat: { ...config.aiChat, randomChatEnabled: e.target.checked },
                    })
                  }
                />
                <span>Randomly chime in &amp; start conversations on its own</span>
              </label>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-pink-200/20">
            <div>
              <label className="block text-xs text-slate-400 mb-1">
                Random Reply Chance (%)
              </label>
              <input
                type="number"
                min={0}
                max={100}
                value={config.aiChat?.randomReplyChance ?? 15}
                onChange={(e) =>
                  onUpdateConfig({
                    ...config,
                    aiChat: {
                      ...config.aiChat,
                      randomReplyChance: Math.min(100, Math.max(0, Number(e.target.value) || 0)),
                    },
                  })
                }
                className="w-full px-3 py-2 rounded-2xl bg-[#1e1122] border border-pink-200/20 font-mono tabular-nums text-sm text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">
                Cooldown Between Replies (mins)
              </label>
              <input
                type="number"
                min={0}
                max={120}
                value={config.aiChat?.randomCooldownMinutes ?? 4}
                onChange={(e) =>
                  onUpdateConfig({
                    ...config,
                    aiChat: {
                      ...config.aiChat,
                      randomCooldownMinutes: Math.min(120, Math.max(0, Number(e.target.value) || 0)),
                    },
                  })
                }
                className="w-full px-3 py-2 rounded-2xl bg-[#1e1122] border border-pink-200/20 font-mono tabular-nums text-sm text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">
                Random Idle Starter (mins, 0 = off)
              </label>
              <input
                type="number"
                min={0}
                max={240}
                value={config.aiChat?.randomIdleMinutes ?? 30}
                onChange={(e) =>
                  onUpdateConfig({
                    ...config,
                    aiChat: {
                      ...config.aiChat,
                      randomIdleMinutes: Math.min(240, Math.max(0, Number(e.target.value) || 0)),
                    },
                  })
                }
                className="w-full px-3 py-2 rounded-2xl bg-[#1e1122] border border-pink-200/20 font-mono tabular-nums text-sm text-slate-100"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1">
              Personality & Typing Style Prompt
            </label>
            <textarea
              rows={5}
              value={config.aiChat?.personality ?? ''}
              onChange={(e) =>
                onUpdateConfig({
                  ...config,
                  aiChat: { ...config.aiChat, personality: e.target.value },
                })
              }
              className="w-full px-3 py-2 rounded-2xl bg-[#1e1122] border border-pink-200/20 text-sm text-slate-100"
            />
          </div>
        </section>
      )}
    </div>
  );
}
