import React, { useState } from 'react';
import { Plus, Send, Trash2 } from 'lucide-react';
import type {
  ButtonVariant,
  GuildConfig,
  GuildRuntimeData,
  LiveGuildInfo,
  RolePanel,
  RolePanelEntry,
} from '../types/bot';
import { DiscordEmbedPreview } from './DiscordEmbedPreview';

interface RoleAdderPanelProps {
  config: GuildConfig;
  runtime: GuildRuntimeData;
  liveGuild?: LiveGuildInfo;
  botConnected: boolean;
  onUpdateConfig: (next: GuildConfig) => void;
  onPublishPanel: (panelId: string) => Promise<void>;
  onCreateCustomRole: (payload: {
    targetInput: string;
    roleName: string;
    color: string;
  }) => Promise<boolean>;
  onDeleteCustomRole: (ownerId: string) => Promise<void>;
}

export function RoleAdderPanel({
  config,
  runtime,
  liveGuild,
  botConnected,
  onUpdateConfig,
  onPublishPanel,
  onCreateCustomRole,
  onDeleteCustomRole,
}: RoleAdderPanelProps) {
  const [selectedPanelId, setSelectedPanelId] = useState<string>(
    config.roleAdder.panels[0]?.id ?? ''
  );
  const [publishingId, setPublishingId] = useState<string | null>(null);
  const [newAutoRoleId, setNewAutoRoleId] = useState('');
  const [newAllowedRoleId, setNewAllowedRoleId] = useState('');
  const [targetMemberInput, setTargetMemberInput] = useState('');
  const [customRoleName, setCustomRoleName] = useState('');
  const [customRoleColor, setCustomRoleColor] = useState(
    config.roleAdder.customRoleCommand.defaultColor || '#f472b6'
  );
  const [creatingCustomRole, setCreatingCustomRole] = useState(false);
  const [deletingOwnerId, setDeletingOwnerId] = useState<string | null>(null);

  const activePanel =
    config.roleAdder.panels.find((p) => p.id === selectedPanelId) ??
    config.roleAdder.panels[0] ??
    null;

  function updatePanel(updated: RolePanel) {
    onUpdateConfig({
      ...config,
      roleAdder: {
        ...config.roleAdder,
        panels: config.roleAdder.panels.map((p) => (p.id === updated.id ? updated : p)),
      },
    });
  }

  function addPanel() {
    const id = `panel-${Date.now()}`;
    const created: RolePanel = {
      id,
      name: 'New Role Menu',
      channelId: '',
      messageId: '',
      title: 'Pick Your Roles',
      description: 'Click a button below to toggle a role.',
      color: '#6366f1',
      mode: 'buttons',
      exclusive: false,
      entries: [],
    };
    onUpdateConfig({
      ...config,
      roleAdder: {
        ...config.roleAdder,
        panels: [...config.roleAdder.panels, created],
      },
    });
    setSelectedPanelId(id);
  }

  function deletePanel(id: string) {
    const remaining = config.roleAdder.panels.filter((p) => p.id !== id);
    onUpdateConfig({
      ...config,
      roleAdder: { ...config.roleAdder, panels: remaining },
    });
    if (selectedPanelId === id) {
      setSelectedPanelId(remaining[0]?.id ?? '');
    }
  }

  function addEntryToPanel() {
    if (!activePanel) return;
    const entry: RolePanelEntry = {
      id: `entry-${Date.now()}`,
      roleId: '',
      roleName: 'Member Role',
      label: 'New Role',
      emoji: '✨',
      style: 'Primary',
      description: 'Self-assignable role',
    };
    updatePanel({ ...activePanel, entries: [...activePanel.entries, entry] });
  }

  function addQuickTrigger() {
    onUpdateConfig({
      ...config,
      roleAdder: {
        ...config.roleAdder,
        quickTriggers: [
          ...config.roleAdder.quickTriggers,
          {
            id: `qt-${Date.now()}`,
            command: 'member',
            roleId: '',
            roleName: 'Member',
            mode: 'toggle',
            requiredRoleId: '',
            enabled: true,
          },
        ],
      },
    });
  }

  async function handlePublish(panelId: string) {
    setPublishingId(panelId);
    try {
      await onPublishPanel(panelId);
    } finally {
      setPublishingId(null);
    }
  }

  async function handleCreateMemberCustomRole(e: React.FormEvent) {
    e.preventDefault();
    if (!targetMemberInput.trim() || !customRoleName.trim()) return;
    setCreatingCustomRole(true);
    try {
      const ok = await onCreateCustomRole({
        targetInput: targetMemberInput.trim(),
        roleName: customRoleName.trim(),
        color: customRoleColor.trim() || '#f472b6',
      });
      if (ok) {
        setTargetMemberInput('');
        setCustomRoleName('');
      }
    } finally {
      setCreatingCustomRole(false);
    }
  }

  async function handleRemoveCustomRole(ownerId: string) {
    setDeletingOwnerId(ownerId);
    try {
      await onDeleteCustomRole(ownerId);
    } finally {
      setDeletingOwnerId(null);
    }
  }

  const customRoles = Object.values(runtime.customBoosterRoles);

  return (
    <div className="space-y-8">
      {/* Section 1: Interactive Role Panels + Live Discord Preview */}
      <section className="cute-card bg-[#2c1831] border border-pink-200/20 rounded-3xl p-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-50">Interactive Role Adder Panels</h2>
            <p className="text-sm text-slate-400">
              Build button or dropdown role menus and publish them straight to any Discord channel.
            </p>
          </div>
          <button
            type="button"
            onClick={addPanel}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#c93b74] hover:bg-[#dc4e88] text-sm font-medium text-white transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>New Role Panel</span>
          </button>
        </div>

        {/* Panel Selector Tabs */}
        <div className="flex flex-wrap items-center gap-2">
          {config.roleAdder.panels.map((panel) => (
            <button
              key={panel.id}
              type="button"
              onClick={() => setSelectedPanelId(panel.id)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                activePanel?.id === panel.id
                  ? 'bg-[#c93b74]/25 text-[#fff4f8] border border-pink-300/45'
                  : 'bg-[#1e1122] text-slate-400 border border-pink-200/20 hover:text-slate-200'
              }`}
            >
              {panel.name}
            </button>
          ))}
        </div>

        {activePanel ? (
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
            {/* Editor Column */}
            <div className="xl:col-span-7 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Panel Name</label>
                  <input
                    type="text"
                    value={activePanel.name}
                    onChange={(e) => updatePanel({ ...activePanel, name: e.target.value })}
                    className="w-full px-3 py-2 rounded-2xl bg-[#1e1122] border border-pink-200/20 text-sm text-slate-100 focus:outline-none focus:border-pink-300/65"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Target Discord Channel</label>
                  {liveGuild && liveGuild.channels.length > 0 ? (
                    <select
                      value={activePanel.channelId}
                      onChange={(e) => updatePanel({ ...activePanel, channelId: e.target.value })}
                      className="w-full px-3 py-2 rounded-2xl bg-[#1e1122] border border-pink-200/20 text-sm text-slate-100 focus:outline-none focus:border-pink-300/65"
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
                      value={activePanel.channelId}
                      onChange={(e) => updatePanel({ ...activePanel, channelId: e.target.value })}
                      placeholder="Channel ID (e.g. 1234567890)"
                      className="w-full px-3 py-2 rounded-2xl bg-[#1e1122] border border-pink-200/20 font-mono text-sm text-slate-100 focus:outline-none focus:border-pink-300/65"
                    />
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs text-slate-400 mb-1">Embed Title</label>
                  <input
                    type="text"
                    value={activePanel.title}
                    onChange={(e) => updatePanel({ ...activePanel, title: e.target.value })}
                    className="w-full px-3 py-2 rounded-2xl bg-[#1e1122] border border-pink-200/20 text-sm text-slate-100 focus:outline-none focus:border-pink-300/65"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Accent Color</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={activePanel.color}
                      onChange={(e) => updatePanel({ ...activePanel, color: e.target.value })}
                      className="h-9 w-12 rounded bg-transparent border border-pink-200/20 cursor-pointer"
                    />
                    <input
                      type="text"
                      value={activePanel.color}
                      onChange={(e) => updatePanel({ ...activePanel, color: e.target.value })}
                      className="w-full px-2.5 py-2 rounded-2xl bg-[#1e1122] border border-pink-200/20 font-mono text-xs text-slate-100"
                    />
                  </div>
                </div>
              </div>

              {/* Extended Embed Styling for Role Panel */}
              <details className="bg-[#1e1122] border border-pink-200/20 rounded-lg p-3.5">
                <summary className="text-xs font-medium text-pink-200 cursor-pointer select-none">
                  Full Embed Styling (Author, Thumbnail, Banner, Footer, Timestamp)
                </summary>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3 pt-3 border-t border-pink-200/20">
                  <input
                    type="text"
                    value={activePanel.authorName ?? ''}
                    onChange={(e) => updatePanel({ ...activePanel, authorName: e.target.value })}
                    placeholder="Author Name"
                    className="px-2.5 py-1.5 rounded bg-[#2c1831] border border-pink-200/20 text-xs text-slate-100"
                  />
                  <input
                    type="url"
                    value={activePanel.authorIconUrl ?? ''}
                    onChange={(e) => updatePanel({ ...activePanel, authorIconUrl: e.target.value })}
                    placeholder="Author Icon URL (https://...)"
                    className="px-2.5 py-1.5 rounded bg-[#2c1831] border border-pink-200/20 text-xs text-slate-100"
                  />
                  <input
                    type="url"
                    value={activePanel.thumbnailUrl ?? ''}
                    onChange={(e) => updatePanel({ ...activePanel, thumbnailUrl: e.target.value })}
                    placeholder="Thumbnail URL (https://...)"
                    className="px-2.5 py-1.5 rounded bg-[#2c1831] border border-pink-200/20 text-xs text-slate-100"
                  />
                  <input
                    type="url"
                    value={activePanel.imageUrl ?? ''}
                    onChange={(e) => updatePanel({ ...activePanel, imageUrl: e.target.value })}
                    placeholder="Banner Image URL (https://...)"
                    className="px-2.5 py-1.5 rounded bg-[#2c1831] border border-pink-200/20 text-xs text-slate-100"
                  />
                  <input
                    type="text"
                    value={activePanel.footerText ?? ''}
                    onChange={(e) => updatePanel({ ...activePanel, footerText: e.target.value })}
                    placeholder="Footer Text"
                    className="px-2.5 py-1.5 rounded bg-[#2c1831] border border-pink-200/20 text-xs text-slate-100"
                  />
                  <input
                    type="url"
                    value={activePanel.footerIconUrl ?? ''}
                    onChange={(e) => updatePanel({ ...activePanel, footerIconUrl: e.target.value })}
                    placeholder="Footer Icon URL (https://...)"
                    className="px-2.5 py-1.5 rounded bg-[#2c1831] border border-pink-200/20 text-xs text-slate-100"
                  />
                  <input
                    type="url"
                    value={activePanel.titleUrl ?? ''}
                    onChange={(e) => updatePanel({ ...activePanel, titleUrl: e.target.value })}
                    placeholder="Title Link URL (https://...)"
                    className="px-2.5 py-1.5 rounded bg-[#2c1831] border border-pink-200/20 text-xs text-slate-100"
                  />
                  <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(activePanel.timestamp)}
                      onChange={(e) => updatePanel({ ...activePanel, timestamp: e.target.checked })}
                    />
                    <span>Show Timestamp</span>
                  </label>
                </div>
              </details>

              <div>
                <label className="block text-xs text-slate-400 mb-1">Embed Description</label>
                <textarea
                  rows={2}
                  value={activePanel.description}
                  onChange={(e) => updatePanel({ ...activePanel, description: e.target.value })}
                  className="w-full px-3 py-2 rounded-2xl bg-[#1e1122] border border-pink-200/20 text-sm text-slate-100 focus:outline-none focus:border-pink-300/65"
                />
              </div>

              <div className="flex flex-wrap items-center gap-6 text-sm">
                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-400">Mode:</span>
                  <button
                    type="button"
                    onClick={() => updatePanel({ ...activePanel, mode: 'buttons' })}
                    className={`px-3 py-1 rounded text-xs font-medium ${
                      activePanel.mode === 'buttons'
                        ? 'bg-[#c93b74] text-white'
                        : 'bg-[#1e1122] text-slate-400 border border-pink-200/20'
                    }`}
                  >
                    Buttons
                  </button>
                  <button
                    type="button"
                    onClick={() => updatePanel({ ...activePanel, mode: 'dropdown' })}
                    className={`px-3 py-1 rounded text-xs font-medium ${
                      activePanel.mode === 'dropdown'
                        ? 'bg-[#c93b74] text-white'
                        : 'bg-[#1e1122] text-slate-400 border border-pink-200/20'
                    }`}
                  >
                    Dropdown Menu
                  </button>
                </div>

                <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={activePanel.exclusive}
                    onChange={(e) => updatePanel({ ...activePanel, exclusive: e.target.checked })}
                    className="rounded border-white/20 bg-[#1e1122]"
                  />
                  <span>Exclusive (1 role from this panel at a time)</span>
                </label>
              </div>

              {/* Entries */}
              <div className="space-y-3 pt-2 border-t border-pink-200/20">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-slate-200">Role Buttons / Options</span>
                  <button
                    type="button"
                    onClick={addEntryToPanel}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-pink-200/20 text-xs font-medium text-slate-200"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Role Option</span>
                  </button>
                </div>

                {activePanel.entries.map((entry) => (
                  <div
                    key={entry.id}
                    className="grid grid-cols-12 gap-2.5 items-center bg-[#1e1122] border border-pink-200/20 rounded-lg p-3"
                  >
                    <div className="col-span-2">
                      <input
                        type="text"
                        value={entry.emoji}
                        onChange={(e) =>
                          updatePanel({
                            ...activePanel,
                            entries: activePanel.entries.map((it) =>
                              it.id === entry.id ? { ...it, emoji: e.target.value } : it
                            ),
                          })
                        }
                        placeholder="Emoji"
                        className="w-full px-2 py-1.5 rounded bg-[#2c1831] border border-pink-200/20 text-center text-sm"
                      />
                    </div>
                    <div className="col-span-3">
                      <input
                        type="text"
                        value={entry.label}
                        onChange={(e) =>
                          updatePanel({
                            ...activePanel,
                            entries: activePanel.entries.map((it) =>
                              it.id === entry.id ? { ...it, label: e.target.value } : it
                            ),
                          })
                        }
                        placeholder="Button Label"
                        className="w-full px-2.5 py-1.5 rounded bg-[#2c1831] border border-pink-200/20 text-xs text-slate-100"
                      />
                    </div>
                    <div className="col-span-4">
                      {liveGuild && liveGuild.roles.length > 0 ? (
                        <select
                          value={entry.roleId}
                          onChange={(e) => {
                            const roleObj = liveGuild.roles.find((r) => r.id === e.target.value);
                            updatePanel({
                              ...activePanel,
                              entries: activePanel.entries.map((it) =>
                                it.id === entry.id
                                  ? {
                                      ...it,
                                      roleId: e.target.value,
                                      roleName: roleObj?.name ?? it.roleName,
                                    }
                                  : it
                              ),
                            });
                          }}
                          className="w-full px-2 py-1.5 rounded bg-[#2c1831] border border-pink-200/20 text-xs text-slate-100"
                        >
                          <option value="">Select Discord role...</option>
                          {liveGuild.roles.map((r) => (
                            <option key={r.id} value={r.id}>
                              @{r.name}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <input
                          type="text"
                          value={entry.roleId}
                          onChange={(e) =>
                            updatePanel({
                              ...activePanel,
                              entries: activePanel.entries.map((it) =>
                                it.id === entry.id ? { ...it, roleId: e.target.value } : it
                              ),
                            })
                          }
                          placeholder="Discord Role ID"
                          className="w-full px-2.5 py-1.5 rounded bg-[#2c1831] border border-pink-200/20 font-mono text-xs text-slate-100"
                        />
                      )}
                    </div>
                    <div className="col-span-2">
                      <select
                        value={entry.style}
                        onChange={(e) =>
                          updatePanel({
                            ...activePanel,
                            entries: activePanel.entries.map((it) =>
                              it.id === entry.id ? { ...it, style: e.target.value as ButtonVariant } : it
                            ),
                          })
                        }
                        className="w-full px-2 py-1.5 rounded bg-[#2c1831] border border-pink-200/20 text-xs text-slate-100"
                      >
                        <option value="Primary">Blurple</option>
                        <option value="Secondary">Gray</option>
                        <option value="Success">Green</option>
                        <option value="Danger">Red</option>
                      </select>
                    </div>
                    <div className="col-span-1 flex justify-end">
                      <button
                        type="button"
                        aria-label="Remove role option"
                        onClick={() =>
                          updatePanel({
                            ...activePanel,
                            entries: activePanel.entries.filter((it) => it.id !== entry.id),
                          })
                        }
                        className="p-1.5 text-slate-400 hover:text-red-400 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between pt-4 border-t border-pink-200/20">
                <button
                  type="button"
                  onClick={() => deletePanel(activePanel.id)}
                  className="text-xs text-red-400 hover:text-red-300"
                >
                  Delete Panel
                </button>
                <button
                  type="button"
                  disabled={!botConnected || publishingId === activePanel.id}
                  onClick={() => handlePublish(activePanel.id)}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-xs font-medium text-white transition-colors"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>
                    {publishingId === activePanel.id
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
              <div className="text-xs text-slate-400 mb-3">Discord Message Preview</div>
              <DiscordEmbedPreview
                authorName={activePanel.authorName}
                authorIconUrl={activePanel.authorIconUrl}
                title={activePanel.title || 'Choose Your Roles'}
                titleUrl={activePanel.titleUrl}
                description={activePanel.description || 'Click a button below to toggle a role.'}
                color={activePanel.color}
                thumbnailUrl={activePanel.thumbnailUrl}
                imageUrl={activePanel.imageUrl}
                footerText={activePanel.footerText}
                footerIconUrl={activePanel.footerIconUrl}
                timestamp={activePanel.timestamp}
                fields={activePanel.fields}
                mode={activePanel.mode}
                buttons={activePanel.entries.map((e) => ({
                  id: e.id,
                  label: e.label || e.roleName,
                  emoji: e.emoji,
                  style: e.style,
                }))}
              />
            </div>
          </div>
        ) : null}
      </section>

      {/* Section 2: Personal / Booster Custom Roles & Quick Triggers */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Personal Custom Roles (/customrole) */}
        <section className="cute-card bg-[#2c1831] border border-pink-200/20 rounded-3xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-semibold text-slate-50">Personal Custom Roles (/customrole)</h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Let selected members create their own colored role with <code className="text-pink-200">/customrole</code> (or manage access with <code className="text-pink-200">/customrole-access</code>).
              </p>
            </div>
            <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer shrink-0">
              <input
                type="checkbox"
                checked={config.roleAdder.customRoleCommand.enabled}
                onChange={(e) =>
                  onUpdateConfig({
                    ...config,
                    roleAdder: {
                      ...config.roleAdder,
                      customRoleCommand: {
                        ...config.roleAdder.customRoleCommand,
                        enabled: e.target.checked,
                      },
                    },
                  })
                }
              />
              <span>Enabled</span>
            </label>
          </div>

          <div className="grid grid-cols-2 gap-4 pt-2">
            <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={config.roleAdder.customRoleCommand.boosterOnly}
                onChange={(e) =>
                  onUpdateConfig({
                    ...config,
                    roleAdder: {
                      ...config.roleAdder,
                      customRoleCommand: {
                        ...config.roleAdder.customRoleCommand,
                        boosterOnly: e.target.checked,
                      },
                    },
                  })
                }
              />
              <span>Server Boosters Only</span>
            </label>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Default Color</label>
              <input
                type="text"
                value={config.roleAdder.customRoleCommand.defaultColor}
                onChange={(e) =>
                  onUpdateConfig({
                    ...config,
                    roleAdder: {
                      ...config.roleAdder,
                      customRoleCommand: {
                        ...config.roleAdder.customRoleCommand,
                        defaultColor: e.target.value,
                      },
                    },
                  })
                }
                className="w-full px-2.5 py-1.5 rounded bg-[#1e1122] border border-pink-200/20 font-mono text-xs text-slate-100"
              />
            </div>
          </div>

          {/* Allowed Role(s) to Make a Custom Role */}
          <div className="pt-3 border-t border-pink-200/20 space-y-2.5">
            <div>
              <div className="text-xs font-medium text-slate-300">
                Allowed Role(s) to Create Custom Roles
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5">
                {config.roleAdder.customRoleCommand.allowedRoleIds.length > 0
                  ? 'Only members holding one of these selected role(s) can use /customrole.'
                  : 'No specific roles selected — any member matching the booster setting above can use /customrole.'}
              </p>
            </div>
            <div className="flex gap-2">
              {liveGuild && liveGuild.roles.length > 0 ? (
                <select
                  value={newAllowedRoleId}
                  onChange={(e) => setNewAllowedRoleId(e.target.value)}
                  className="flex-1 px-2.5 py-1.5 rounded-2xl bg-[#1e1122] border border-pink-200/20 text-xs text-slate-100"
                >
                  <option value="">Select a role to allow...</option>
                  {liveGuild.roles.map((r) => (
                    <option key={r.id} value={r.id}>
                      @{r.name}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  value={newAllowedRoleId}
                  onChange={(e) => setNewAllowedRoleId(e.target.value)}
                  placeholder="Enter Discord Role ID"
                  className="flex-1 px-2.5 py-1.5 rounded-2xl bg-[#1e1122] border border-pink-200/20 font-mono text-xs text-slate-100"
                />
              )}
              <button
                type="button"
                onClick={() => {
                  const trimmed = newAllowedRoleId.trim();
                  if (!trimmed || config.roleAdder.customRoleCommand.allowedRoleIds.includes(trimmed)) return;
                  onUpdateConfig({
                    ...config,
                    roleAdder: {
                      ...config.roleAdder,
                      customRoleCommand: {
                        ...config.roleAdder.customRoleCommand,
                        allowedRoleIds: [...config.roleAdder.customRoleCommand.allowedRoleIds, trimmed],
                      },
                    },
                  });
                  setNewAllowedRoleId('');
                }}
                className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-pink-200/20 text-xs font-medium text-slate-200 shrink-0"
              >
                Allow Role
              </button>
            </div>
            {config.roleAdder.customRoleCommand.allowedRoleIds.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {config.roleAdder.customRoleCommand.allowedRoleIds.map((id) => {
                  const roleName = liveGuild?.roles.find((r) => r.id === id)?.name ?? id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() =>
                        onUpdateConfig({
                          ...config,
                          roleAdder: {
                            ...config.roleAdder,
                            customRoleCommand: {
                              ...config.roleAdder.customRoleCommand,
                              allowedRoleIds: config.roleAdder.customRoleCommand.allowedRoleIds.filter(
                                (x) => x !== id
                              ),
                            },
                          },
                        })
                      }
                      className="px-2.5 py-1 rounded bg-[#1e1122] border border-amber-200/30 text-xs text-amber-100 hover:border-red-400/50 hover:text-red-300"
                    >
                      @{roleName} ×
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-pink-200/20 space-y-3">
            <div>
              <div className="text-xs font-medium text-slate-200">
                Create Custom Role for Someone
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Create and assign a colored personal role for any member here, or use{' '}
                <code className="text-pink-200">/customrole name:&lt;name&gt; user:@member</code> in Discord.
              </p>
            </div>
            <form onSubmit={(e) => void handleCreateMemberCustomRole(e)} className="space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label htmlFor="custom-role-target" className="block text-[11px] text-slate-400 mb-1">
                    Member Discord ID or Username
                  </label>
                  <input
                    id="custom-role-target"
                    type="text"
                    value={targetMemberInput}
                    onChange={(e) => setTargetMemberInput(e.target.value)}
                    placeholder="User ID or username"
                    className="w-full px-2.5 py-1.5 rounded-2xl bg-[#1e1122] border border-pink-200/20 text-xs text-slate-100 focus:outline-none focus:border-pink-300/65"
                  />
                </div>
                <div>
                  <label htmlFor="custom-role-name" className="block text-[11px] text-slate-400 mb-1">
                    Custom Role Name
                  </label>
                  <input
                    id="custom-role-name"
                    type="text"
                    value={customRoleName}
                    onChange={(e) => setCustomRoleName(e.target.value)}
                    placeholder="e.g. sugarplum"
                    className="w-full px-2.5 py-1.5 rounded-2xl bg-[#1e1122] border border-pink-200/20 text-xs text-slate-100 focus:outline-none focus:border-pink-300/65"
                  />
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <div className="flex items-center gap-2 flex-1 min-w-[160px]">
                  <input
                    type="color"
                    aria-label="Custom role color picker"
                    value={/^#[0-9a-f]{6}$/i.test(customRoleColor) ? customRoleColor : '#f472b6'}
                    onChange={(e) => setCustomRoleColor(e.target.value)}
                    className="h-8 w-10 rounded bg-transparent border border-pink-200/20 cursor-pointer shrink-0"
                  />
                  <input
                    type="text"
                    aria-label="Custom role hex color"
                    value={customRoleColor}
                    onChange={(e) => setCustomRoleColor(e.target.value)}
                    placeholder="#f472b6"
                    className="w-full px-2.5 py-1.5 rounded-2xl bg-[#1e1122] border border-pink-200/20 font-mono text-xs text-slate-100"
                  />
                </div>
                <button
                  type="submit"
                  disabled={
                    !botConnected ||
                    creatingCustomRole ||
                    !targetMemberInput.trim() ||
                    !customRoleName.trim()
                  }
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#c93b74] hover:bg-[#dc4e88] disabled:opacity-40 text-xs font-medium text-white transition-colors whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>
                    {creatingCustomRole
                      ? 'Creating...'
                      : botConnected
                        ? 'Create & Give Role'
                        : 'Bot Offline'}
                  </span>
                </button>
              </div>
            </form>
          </div>

          <div className="pt-3 border-t border-pink-200/20">
            <div className="text-xs font-medium text-slate-300 mb-2">Active Personal Roles ({customRoles.length})</div>
            {customRoles.length === 0 ? (
              <p className="text-xs text-slate-500">No personal custom roles created yet.</p>
            ) : (
              <div className="space-y-1.5">
                {customRoles.map((cr) => (
                  <div key={cr.ownerId} className="flex items-center justify-between gap-2 text-xs bg-[#1e1122] px-3 py-2 rounded-lg">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-3 h-3 rounded-sm shrink-0"
                        style={{ backgroundColor: cr.color }}
                      />
                      <span className="font-medium text-slate-200 truncate">{cr.name}</span>
                      <span className="text-slate-500 truncate">· {cr.ownerTag}</span>
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0">
                      <span className="font-mono tabular-nums text-slate-400">{cr.color}</span>
                      <button
                        type="button"
                        aria-label={`Delete custom role for ${cr.ownerTag}`}
                        disabled={deletingOwnerId === cr.ownerId}
                        onClick={() => void handleRemoveCustomRole(cr.ownerId)}
                        className="p-1 text-slate-400 hover:text-red-400 disabled:opacity-40 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Quick Role Triggers + Join Autoroles */}
        <section className="cute-card bg-[#2c1831] border border-pink-200/20 rounded-3xl p-6 space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-semibold text-slate-50">Quick Role Commands (/quickrole)</h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Create trigger names like <code className="text-pink-200">vip</code> to run via <code className="text-pink-200">/quickrole</code>.
              </p>
            </div>
            <button
              type="button"
              onClick={addQuickTrigger}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-pink-200/20 text-xs font-medium text-slate-200"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Trigger</span>
            </button>
          </div>

          <div className="space-y-2.5">
            {config.roleAdder.quickTriggers.map((qt) => (
              <div key={qt.id} className="grid grid-cols-12 gap-2 items-center bg-[#1e1122] border border-pink-200/20 rounded-lg p-2.5">
                <div className="col-span-3">
                  <input
                    type="text"
                    value={qt.command}
                    onChange={(e) =>
                      onUpdateConfig({
                        ...config,
                        roleAdder: {
                          ...config.roleAdder,
                          quickTriggers: config.roleAdder.quickTriggers.map((it) =>
                            it.id === qt.id ? { ...it, command: e.target.value.replace(/\s+/g, '') } : it
                          ),
                        },
                      })
                    }
                    placeholder="vip"
                    className="w-full px-2 py-1.5 rounded bg-[#2c1831] border border-pink-200/20 font-mono text-xs text-slate-100"
                  />
                </div>
                <div className="col-span-5">
                  {liveGuild && liveGuild.roles.length > 0 ? (
                    <select
                      value={qt.roleId}
                      onChange={(e) => {
                        const r = liveGuild.roles.find((x) => x.id === e.target.value);
                        onUpdateConfig({
                          ...config,
                          roleAdder: {
                            ...config.roleAdder,
                            quickTriggers: config.roleAdder.quickTriggers.map((it) =>
                              it.id === qt.id
                                ? { ...it, roleId: e.target.value, roleName: r?.name ?? it.roleName }
                                : it
                            ),
                          },
                        });
                      }}
                      className="w-full px-2 py-1.5 rounded bg-[#2c1831] border border-pink-200/20 text-xs text-slate-100"
                    >
                      <option value="">Select role...</option>
                      {liveGuild.roles.map((r) => (
                        <option key={r.id} value={r.id}>
                          @{r.name}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="text"
                      value={qt.roleName}
                      onChange={(e) =>
                        onUpdateConfig({
                          ...config,
                          roleAdder: {
                            ...config.roleAdder,
                            quickTriggers: config.roleAdder.quickTriggers.map((it) =>
                              it.id === qt.id ? { ...it, roleName: e.target.value } : it
                            ),
                          },
                        })
                      }
                      placeholder="Role Name"
                      className="w-full px-2 py-1.5 rounded bg-[#2c1831] border border-pink-200/20 text-xs text-slate-100"
                    />
                  )}
                </div>
                <div className="col-span-3">
                  <select
                    value={qt.mode}
                    onChange={(e) =>
                      onUpdateConfig({
                        ...config,
                        roleAdder: {
                          ...config.roleAdder,
                          quickTriggers: config.roleAdder.quickTriggers.map((it) =>
                            it.id === qt.id ? { ...it, mode: e.target.value as 'toggle' | 'add' | 'remove' } : it
                          ),
                        },
                      })
                    }
                    className="w-full px-2 py-1.5 rounded bg-[#2c1831] border border-pink-200/20 text-xs text-slate-100"
                  >
                    <option value="toggle">Toggle</option>
                    <option value="add">Add</option>
                    <option value="remove">Remove</option>
                  </select>
                </div>
                <div className="col-span-1 flex justify-end">
                  <button
                    type="button"
                    aria-label="Delete trigger"
                    onClick={() =>
                      onUpdateConfig({
                        ...config,
                        roleAdder: {
                          ...config.roleAdder,
                          quickTriggers: config.roleAdder.quickTriggers.filter((it) => it.id !== qt.id),
                        },
                      })
                    }
                    className="p-1 text-slate-400 hover:text-red-400"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Join Autoroles */}
          <div className="pt-4 border-t border-pink-200/20 space-y-2.5">
            <div className="text-xs font-medium text-slate-300">Join Autoroles (Assigned Automatically on Join)</div>
            <div className="flex gap-2">
              {liveGuild && liveGuild.roles.length > 0 ? (
                <select
                  value={newAutoRoleId}
                  onChange={(e) => setNewAutoRoleId(e.target.value)}
                  className="flex-1 px-2.5 py-1.5 rounded-2xl bg-[#1e1122] border border-pink-200/20 text-xs text-slate-100"
                >
                  <option value="">Choose role to auto-assign...</option>
                  {liveGuild.roles.map((r) => (
                    <option key={r.id} value={r.id}>
                      @{r.name}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  value={newAutoRoleId}
                  onChange={(e) => setNewAutoRoleId(e.target.value)}
                  placeholder="Enter Role ID"
                  className="flex-1 px-2.5 py-1.5 rounded-2xl bg-[#1e1122] border border-pink-200/20 font-mono text-xs text-slate-100"
                />
              )}
              <button
                type="button"
                onClick={() => {
                  const trimmed = newAutoRoleId.trim();
                  if (!trimmed || config.welcome.autoRoleIds.includes(trimmed)) return;
                  onUpdateConfig({
                    ...config,
                    welcome: {
                      ...config.welcome,
                      autoRoleIds: [...config.welcome.autoRoleIds, trimmed],
                    },
                  });
                  setNewAutoRoleId('');
                }}
                className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-pink-200/20 text-xs font-medium text-slate-200"
              >
                Add
              </button>
            </div>
            {config.welcome.autoRoleIds.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {config.welcome.autoRoleIds.map((id) => {
                  const roleName = liveGuild?.roles.find((r) => r.id === id)?.name ?? id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() =>
                        onUpdateConfig({
                          ...config,
                          welcome: {
                            ...config.welcome,
                            autoRoleIds: config.welcome.autoRoleIds.filter((x) => x !== id),
                          },
                        })
                      }
                      className="px-2.5 py-1 rounded bg-[#1e1122] border border-pink-200/20 text-xs text-slate-300 hover:border-red-400/50"
                    >
                      @{roleName} ×
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
