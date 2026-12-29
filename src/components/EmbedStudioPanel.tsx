import React, { useState } from 'react';
import { Copy, Plus, Send, Trash2 } from 'lucide-react';
import type {
  CustomEmbed,
  EmbedField,
  GuildConfig,
  LiveGuildInfo,
} from '../types/bot';
import { DiscordEmbedPreview } from './DiscordEmbedPreview';

interface EmbedStudioPanelProps {
  config: GuildConfig;
  liveGuild?: LiveGuildInfo;
  botConnected: boolean;
  onUpdateConfig: (next: GuildConfig) => void;
  onPublishEmbed: (embedId: string) => Promise<void>;
}

const VARIABLE_TOKENS = [
  '{user.mention}',
  '{user.name}',
  '{server}',
  '{membercount}',
  '{balance}',
  '{currency}',
];

export function EmbedStudioPanel({
  config,
  liveGuild,
  botConnected,
  onUpdateConfig,
  onPublishEmbed,
}: EmbedStudioPanelProps) {
  const embeds = config.customEmbeds ?? [];
  const [selectedId, setSelectedId] = useState<string>(embeds[0]?.id ?? '');
  const [publishingId, setPublishingId] = useState<string | null>(null);

  const active = embeds.find((e) => e.id === selectedId) ?? embeds[0] ?? null;

  function updateEmbed(updated: CustomEmbed) {
    onUpdateConfig({
      ...config,
      customEmbeds: embeds.map((e) => (e.id === updated.id ? updated : e)),
    });
  }

  function createEmbed() {
    const id = `embed-${Date.now()}`;
    const created: CustomEmbed = {
      id,
      name: `embed-${embeds.length + 1}`,
      channelId: '',
      content: '',
      authorName: '{server}',
      authorIconUrl: '',
      title: 'Custom Announcement',
      titleUrl: '',
      description: 'Write your embed body here. Supports Discord markdown and `{server}` variables.',
      color: config.embedTheme?.primaryColor || '#6366f1',
      thumbnailUrl: '',
      imageUrl: '',
      footerText: config.embedTheme?.footerText || 'VelvetBot',
      footerIconUrl: config.embedTheme?.footerIconUrl || '',
      timestamp: true,
      fields: [],
    };
    onUpdateConfig({
      ...config,
      customEmbeds: [...embeds, created],
    });
    setSelectedId(id);
  }

  function duplicateEmbed(source: CustomEmbed) {
    const id = `embed-${Date.now()}`;
    const copy: CustomEmbed = {
      ...JSON.parse(JSON.stringify(source)),
      id,
      name: `${source.name}-copy`,
    };
    onUpdateConfig({
      ...config,
      customEmbeds: [...embeds, copy],
    });
    setSelectedId(id);
  }

  function deleteEmbed(id: string) {
    const remaining = embeds.filter((e) => e.id !== id);
    onUpdateConfig({ ...config, customEmbeds: remaining });
    if (selectedId === id) {
      setSelectedId(remaining[0]?.id ?? '');
    }
  }

  function addField() {
    if (!active) return;
    const field: EmbedField = {
      id: `fld-${Date.now()}`,
      name: 'Field Title',
      value: 'Field details',
      inline: true,
    };
    updateEmbed({ ...active, fields: [...active.fields, field] });
  }

  async function handlePublish(id: string) {
    setPublishingId(id);
    try {
      await onPublishEmbed(id);
    } finally {
      setPublishingId(null);
    }
  }

  return (
    <div className="space-y-8">
      {/* Custom Embed Studio */}
      <section className="cute-card bg-[#2c1831] border border-pink-200/20 rounded-3xl p-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-50">Embed Studio & Publisher</h2>
            <p className="text-sm text-slate-400">
              Design complete Discord embeds with authors, thumbnails, banners, inline fields, and footers. Post to any channel or trigger via <code className="text-pink-200">/embed name</code>.
            </p>
          </div>
          <button
            type="button"
            onClick={createEmbed}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#c93b74] hover:bg-[#dc4e88] text-sm font-medium text-white whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>New Custom Embed</span>
          </button>
        </div>

        {/* Saved Embed Tabs */}
        <div className="flex flex-wrap items-center gap-2">
          {embeds.map((em) => (
            <button
              key={em.id}
              type="button"
              onClick={() => setSelectedId(em.id)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                active?.id === em.id
                  ? 'bg-[#c93b74]/25 text-[#fff4f8] border border-pink-300/45'
                  : 'bg-[#1e1122] text-slate-400 border border-pink-200/20 hover:text-slate-200'
              }`}
            >
              {em.name}
            </button>
          ))}
        </div>

        {active ? (
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
            {/* Full Embed Editor */}
            <div className="xl:col-span-7 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Embed Command Name (/embed name)</label>
                  <input
                    type="text"
                    value={active.name}
                    onChange={(e) => updateEmbed({ ...active, name: e.target.value })}
                    className="w-full px-3 py-2 rounded-2xl bg-[#1e1122] border border-pink-200/20 font-mono text-sm text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Target Discord Channel</label>
                  {liveGuild && liveGuild.channels.length > 0 ? (
                    <select
                      value={active.channelId}
                      onChange={(e) => updateEmbed({ ...active, channelId: e.target.value })}
                      className="w-full px-3 py-2 rounded-2xl bg-[#1e1122] border border-pink-200/20 text-sm text-slate-100"
                    >
                      <option value="">Select channel...</option>
                      {liveGuild.channels.map((ch) => (
                        <option key={ch.id} value={ch.id}>
                          #{ch.name}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="text"
                      value={active.channelId}
                      onChange={(e) => updateEmbed({ ...active, channelId: e.target.value })}
                      placeholder="Channel ID"
                      className="w-full px-3 py-2 rounded-2xl bg-[#1e1122] border border-pink-200/20 font-mono text-sm text-slate-100"
                    />
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1">Message Text Above Embed (Optional)</label>
                <input
                  type="text"
                  value={active.content}
                  onChange={(e) => updateEmbed({ ...active, content: e.target.value })}
                  placeholder="Optional plain message or role ping"
                  className="w-full px-3 py-2 rounded-2xl bg-[#1e1122] border border-pink-200/20 text-sm text-slate-100"
                />
              </div>

              {/* Author & Color */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Author Name</label>
                  <input
                    type="text"
                    value={active.authorName}
                    onChange={(e) => updateEmbed({ ...active, authorName: e.target.value })}
                    placeholder="Author header"
                    className="w-full px-3 py-2 rounded-2xl bg-[#1e1122] border border-pink-200/20 text-sm text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Author Icon URL</label>
                  <input
                    type="url"
                    value={active.authorIconUrl}
                    onChange={(e) => updateEmbed({ ...active, authorIconUrl: e.target.value })}
                    placeholder="https://..."
                    className="w-full px-3 py-2 rounded-2xl bg-[#1e1122] border border-pink-200/20 text-xs text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Embed Accent Color</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={active.color}
                      onChange={(e) => updateEmbed({ ...active, color: e.target.value })}
                      className="h-9 w-12 rounded bg-transparent border border-pink-200/20 cursor-pointer"
                    />
                    <input
                      type="text"
                      value={active.color}
                      onChange={(e) => updateEmbed({ ...active, color: e.target.value })}
                      className="w-full px-2.5 py-2 rounded-2xl bg-[#1e1122] border border-pink-200/20 font-mono text-xs text-slate-100"
                    />
                  </div>
                </div>
              </div>

              {/* Title & Title URL */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Title</label>
                  <input
                    type="text"
                    value={active.title}
                    onChange={(e) => updateEmbed({ ...active, title: e.target.value })}
                    className="w-full px-3 py-2 rounded-2xl bg-[#1e1122] border border-pink-200/20 text-sm text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Title Link URL (Optional)</label>
                  <input
                    type="url"
                    value={active.titleUrl}
                    onChange={(e) => updateEmbed({ ...active, titleUrl: e.target.value })}
                    placeholder="https://..."
                    className="w-full px-3 py-2 rounded-2xl bg-[#1e1122] border border-pink-200/20 text-xs text-slate-100"
                  />
                </div>
              </div>

              {/* Description + Variable Tokens */}
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs text-slate-400">Description</label>
                  <div className="flex flex-wrap gap-1.5">
                    {VARIABLE_TOKENS.map((tok) => (
                      <button
                        key={tok}
                        type="button"
                        onClick={() => updateEmbed({ ...active, description: `${active.description}${active.description ? ' ' : ''}${tok}` })}
                        className="px-2 py-0.5 rounded bg-[#1e1122] hover:bg-white/5 border border-pink-200/20 font-mono text-[11px] text-pink-200"
                      >
                        +{tok}
                      </button>
                    ))}
                  </div>
                </div>
                <textarea
                  rows={4}
                  value={active.description}
                  onChange={(e) => updateEmbed({ ...active, description: e.target.value })}
                  className="w-full px-3 py-2 rounded-2xl bg-[#1e1122] border border-pink-200/20 text-sm text-slate-100"
                />
              </div>

              {/* Images */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Thumbnail URL (Top Right)</label>
                  <input
                    type="url"
                    value={active.thumbnailUrl}
                    onChange={(e) => updateEmbed({ ...active, thumbnailUrl: e.target.value })}
                    placeholder="https://..."
                    className="w-full px-3 py-2 rounded-2xl bg-[#1e1122] border border-pink-200/20 text-xs text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Banner Image URL (Bottom)</label>
                  <input
                    type="url"
                    value={active.imageUrl}
                    onChange={(e) => updateEmbed({ ...active, imageUrl: e.target.value })}
                    placeholder="https://..."
                    className="w-full px-3 py-2 rounded-2xl bg-[#1e1122] border border-pink-200/20 text-xs text-slate-100"
                  />
                </div>
              </div>

              {/* Footer & Timestamp */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Footer Text</label>
                  <input
                    type="text"
                    value={active.footerText}
                    onChange={(e) => updateEmbed({ ...active, footerText: e.target.value })}
                    className="w-full px-3 py-2 rounded-2xl bg-[#1e1122] border border-pink-200/20 text-xs text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Footer Icon URL</label>
                  <input
                    type="url"
                    value={active.footerIconUrl}
                    onChange={(e) => updateEmbed({ ...active, footerIconUrl: e.target.value })}
                    placeholder="https://..."
                    className="w-full px-3 py-2 rounded-2xl bg-[#1e1122] border border-pink-200/20 text-xs text-slate-100"
                  />
                </div>
                <label className="inline-flex items-center gap-2 text-xs text-slate-300 pb-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={active.timestamp}
                    onChange={(e) => updateEmbed({ ...active, timestamp: e.target.checked })}
                  />
                  <span>Include Timestamp</span>
                </label>
              </div>

              {/* Fields Builder */}
              <div className="space-y-3 pt-3 border-t border-pink-200/20">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-slate-200">Embed Fields ({active.fields.length})</span>
                  <button
                    type="button"
                    onClick={addField}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-pink-200/20 text-xs font-medium text-slate-200"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Field</span>
                  </button>
                </div>

                {active.fields.map((fld) => (
                  <div key={fld.id} className="bg-[#1e1122] border border-pink-200/20 rounded-lg p-3 space-y-2">
                    <div className="flex items-center gap-3">
                      <input
                        type="text"
                        value={fld.name}
                        onChange={(e) =>
                          updateEmbed({
                            ...active,
                            fields: active.fields.map((x) =>
                              x.id === fld.id ? { ...x, name: e.target.value } : x
                            ),
                          })
                        }
                        placeholder="Field name"
                        className="flex-1 px-2.5 py-1.5 rounded bg-[#2c1831] border border-pink-200/20 text-xs text-slate-100"
                      />
                      <label className="inline-flex items-center gap-1.5 text-xs text-slate-300 cursor-pointer shrink-0">
                        <input
                          type="checkbox"
                          checked={fld.inline}
                          onChange={(e) =>
                            updateEmbed({
                              ...active,
                              fields: active.fields.map((x) =>
                                x.id === fld.id ? { ...x, inline: e.target.checked } : x
                              ),
                            })
                          }
                        />
                        <span>Inline</span>
                      </label>
                      <button
                        type="button"
                        aria-label="Remove field"
                        onClick={() =>
                          updateEmbed({
                            ...active,
                            fields: active.fields.filter((x) => x.id !== fld.id),
                          })
                        }
                        className="p-1 text-slate-400 hover:text-red-400"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <textarea
                      rows={2}
                      value={fld.value}
                      onChange={(e) =>
                        updateEmbed({
                          ...active,
                          fields: active.fields.map((x) =>
                            x.id === fld.id ? { ...x, value: e.target.value } : x
                          ),
                        })
                      }
                      placeholder="Field value"
                      className="w-full px-2.5 py-1.5 rounded bg-[#2c1831] border border-pink-200/20 text-xs text-slate-100"
                    />
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-pink-200/20">
                <div className="flex items-center gap-4">
                  <button
                    type="button"
                    onClick={() => duplicateEmbed(active)}
                    className="inline-flex items-center gap-1.5 text-xs text-slate-300 hover:text-white"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Duplicate</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteEmbed(active.id)}
                    className="text-xs text-red-400 hover:text-red-300"
                  >
                    Delete Embed
                  </button>
                </div>

                <button
                  type="button"
                  disabled={!botConnected || publishingId === active.id}
                  onClick={() => void handlePublish(active.id)}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-xs font-medium text-white"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>
                    {publishingId === active.id
                      ? 'Publishing...'
                      : botConnected
                        ? 'Save & Publish to Discord'
                        : 'Connect Bot Token to Publish'}
                  </span>
                </button>
              </div>
            </div>

            {/* Live Discord Embed Preview */}
            <div className="xl:col-span-5 bg-[#313338] rounded-xl p-5 border border-pink-200/20 sticky top-6">
              <div className="text-xs text-slate-400 mb-3">Discord Live Preview</div>
              <DiscordEmbedPreview
                messageContent={active.content}
                authorName={active.authorName}
                authorIconUrl={active.authorIconUrl}
                title={active.title}
                titleUrl={active.titleUrl}
                description={active.description}
                color={active.color}
                thumbnailUrl={active.thumbnailUrl}
                imageUrl={active.imageUrl}
                footerText={active.footerText}
                footerIconUrl={active.footerIconUrl}
                timestamp={active.timestamp}
                fields={active.fields}
              />
            </div>
          </div>
        ) : (
          <div className="py-10 text-center text-sm text-slate-400">
            No custom embeds saved yet. Click &ldquo;New Custom Embed&rdquo; to design one.
          </div>
        )}
      </section>

      {/* Global Bot Embed Theme */}
      <section className="cute-card bg-[#2c1831] border border-pink-200/20 rounded-3xl p-6 space-y-5">
        <div>
          <h3 className="text-base font-semibold text-slate-50">Global Bot Embed Theme</h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Default colors, footer branding, and timestamps applied across all VelvetBot slash command responses.
          </p>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {(
            [
              ['primaryColor', 'Primary Color'],
              ['successColor', 'Success Color'],
              ['warningColor', 'Warning Color'],
              ['errorColor', 'Error Color'],
            ] as const
          ).map(([key, label]) => (
            <div key={key}>
              <label className="block text-xs text-slate-400 mb-1">{label}</label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={config.embedTheme[key]}
                  onChange={(e) =>
                    onUpdateConfig({
                      ...config,
                      embedTheme: { ...config.embedTheme, [key]: e.target.value },
                    })
                  }
                  className="h-9 w-12 rounded bg-transparent border border-pink-200/20 cursor-pointer"
                />
                <input
                  type="text"
                  value={config.embedTheme[key]}
                  onChange={(e) =>
                    onUpdateConfig({
                      ...config,
                      embedTheme: { ...config.embedTheme, [key]: e.target.value },
                    })
                  }
                  className="w-full px-2.5 py-2 rounded-2xl bg-[#1e1122] border border-pink-200/20 font-mono text-xs text-slate-100"
                />
              </div>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
          <div>
            <label className="block text-xs text-slate-400 mb-1">Default Global Footer Text</label>
            <input
              type="text"
              value={config.embedTheme.footerText}
              onChange={(e) =>
                onUpdateConfig({
                  ...config,
                  embedTheme: { ...config.embedTheme, footerText: e.target.value },
                })
              }
              placeholder="Optional global footer"
              className="w-full px-3 py-2 rounded-2xl bg-[#1e1122] border border-pink-200/20 text-xs text-slate-100"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Default Footer Icon URL</label>
            <input
              type="url"
              value={config.embedTheme.footerIconUrl}
              onChange={(e) =>
                onUpdateConfig({
                  ...config,
                  embedTheme: { ...config.embedTheme, footerIconUrl: e.target.value },
                })
              }
              placeholder="https://..."
              className="w-full px-3 py-2 rounded-2xl bg-[#1e1122] border border-pink-200/20 text-xs text-slate-100"
            />
          </div>
          <label className="inline-flex items-center gap-2 text-xs text-slate-300 pb-2 cursor-pointer">
            <input
              type="checkbox"
              checked={config.embedTheme.showTimestamp}
              onChange={(e) =>
                onUpdateConfig({
                  ...config,
                  embedTheme: { ...config.embedTheme, showTimestamp: e.target.checked },
                })
              }
            />
            <span>Show Timestamp on All Command Embeds</span>
          </label>
        </div>
      </section>
    </div>
  );
}
