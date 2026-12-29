import React from 'react';
import type { ButtonVariant } from '../types/bot';

export interface DiscordEmbedPreviewProps {
  messageContent?: string;
  authorName?: string;
  authorIconUrl?: string;
  title?: string;
  titleUrl?: string;
  description?: string;
  color?: string;
  thumbnailUrl?: string;
  imageUrl?: string;
  footerText?: string;
  footerIconUrl?: string;
  timestamp?: boolean;
  fields?: Array<{ name: string; value: string; inline?: boolean }>;
  mode?: 'buttons' | 'dropdown';
  buttons?: Array<{ id: string; label: string; emoji?: string; style: ButtonVariant }>;
}

const BUTTON_STYLES: Record<ButtonVariant, string> = {
  Primary: 'bg-[#5865F2] text-white',
  Secondary: 'bg-[#4E5058] text-white',
  Success: 'bg-[#248046] text-white',
  Danger: 'bg-[#DA373C] text-white',
};

function safeHttpUrl(raw?: string): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    return undefined;
  }
  return undefined;
}

export function DiscordEmbedPreview({
  messageContent,
  authorName,
  authorIconUrl,
  title,
  titleUrl,
  description,
  color = '#6366f1',
  thumbnailUrl,
  imageUrl,
  footerText,
  footerIconUrl,
  timestamp,
  fields = [],
  mode = 'buttons',
  buttons = [],
}: DiscordEmbedPreviewProps) {
  const safeAuthorIcon = safeHttpUrl(authorIconUrl);
  const safeTitleUrl = safeHttpUrl(titleUrl);
  const safeThumb = safeHttpUrl(thumbnailUrl);
  const safeImage = safeHttpUrl(imageUrl);
  const safeFooterIcon = safeHttpUrl(footerIconUrl);

  const hasEmbedBody = Boolean(
    authorName || title || description || safeThumb || safeImage || footerText || timestamp || fields.length > 0
  );

  return (
    <div className="flex items-start gap-3">
      <div className="w-9 h-9 rounded-full bg-rose-500 flex items-center justify-center text-xs font-semibold text-white shrink-0">
        AW
      </div>
      <div className="min-w-0 flex-1 space-y-2">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium text-white">VelvetBot</span>
          <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-[#5865F2] text-white">
            APP
          </span>
          <span className="text-xs text-slate-400">Today</span>
        </div>

        {messageContent && (
          <p className="text-sm text-[#DBDEE1] whitespace-pre-wrap leading-relaxed">
            {messageContent}
          </p>
        )}

        {hasEmbedBody && (
          <div
            className="bg-[#2B2D31] rounded-md p-4 border border-white/5 max-w-lg space-y-3"
            style={{ boxShadow: `inset 3px 0 0 ${color || '#6366f1'}` }}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0 flex-1 space-y-2">
                {authorName && (
                  <div className="flex items-center gap-2">
                    {safeAuthorIcon && (
                      <img
                        src={safeAuthorIcon}
                        alt=""
                        referrerPolicy="no-referrer"
                        className="w-5 h-5 rounded-full object-cover shrink-0"
                      />
                    )}
                    <span className="text-xs font-semibold text-white truncate">{authorName}</span>
                  </div>
                )}

                {title && (
                  <div>
                    {safeTitleUrl ? (
                      <a
                        href={safeTitleUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-sm font-semibold text-[#00A8FC] hover:underline"
                      >
                        {title}
                      </a>
                    ) : (
                      <div className="text-sm font-semibold text-white">{title}</div>
                    )}
                  </div>
                )}

                {description && (
                  <p className="text-xs text-[#DBDEE1] whitespace-pre-wrap leading-relaxed">
                    {description}
                  </p>
                )}

                {fields.length > 0 && (
                  <div className="grid grid-cols-12 gap-x-3 gap-y-2.5 pt-1">
                    {fields.map((f, idx) => (
                      <div key={idx} className={f.inline ? 'col-span-4' : 'col-span-12'}>
                        <div className="text-xs font-semibold text-white truncate">
                          {f.name || '\u200b'}
                        </div>
                        <div className="text-xs text-[#B5BAC1] whitespace-pre-wrap break-words mt-0.5">
                          {f.value || '\u200b'}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {safeThumb && (
                <img
                  src={safeThumb}
                  alt="Embed thumbnail"
                  referrerPolicy="no-referrer"
                  className="w-16 h-16 rounded-md object-cover shrink-0 bg-black/20"
                />
              )}
            </div>

            {safeImage && (
              <img
                src={safeImage}
                alt="Embed banner"
                referrerPolicy="no-referrer"
                className="w-full max-h-64 rounded-md object-cover bg-black/20"
              />
            )}

            {(footerText || timestamp) && (
              <div className="flex items-center gap-2 text-[11px] text-[#949BA4] pt-0.5">
                {safeFooterIcon && (
                  <img
                    src={safeFooterIcon}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="w-4 h-4 rounded-full object-cover shrink-0"
                  />
                )}
                <span>
                  {[footerText, timestamp ? 'Today at 12:00 PM' : ''].filter(Boolean).join(' · ')}
                </span>
              </div>
            )}
          </div>
        )}

        {buttons.length > 0 && (
          mode === 'dropdown' ? (
            <div className="bg-[#1E1F22] border border-white/10 rounded px-3 py-2 text-xs text-slate-400 flex items-center justify-between max-w-lg">
              <span>Choose roles to add or remove...</span>
              <span>▾</span>
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              {buttons.map((b) => (
                <span
                  key={b.id}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium ${BUTTON_STYLES[b.style]}`}
                >
                  {b.emoji && <span>{b.emoji}</span>}
                  <span>{b.label}</span>
                </span>
              ))}
            </div>
          )
        )}
      </div>
    </div>
  );
}
