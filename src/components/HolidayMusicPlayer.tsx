import React from 'react';
import { Disc3, Pause, Play, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { CoquetteBow } from './CuteDecor';

export const HOLIDAY_SONG_SRC =
  '/assets/aistudio/Mariah_Carey__-_All_I_Want_For_Christmas_Is_You_dcac4b2c.mp3';

// Timestamp for "Oh! All the lights are shining so brightly everywhere"
export const HOLIDAY_SONG_LYRIC_START_SEC = 146.5;

export interface HolidayAudioState {
  isPlaying: boolean;
  isMuted: boolean;
  currentTime: number;
  duration: number;
  waitingForGesture: boolean;
  onTogglePlay: () => void;
  onReplayLyric: () => void;
  onToggleMute: () => void;
  onSeek: (seconds: number) => void;
}

function formatClock(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '2:26';
  const mins = Math.floor(sec / 60);
  const secs = Math.floor(sec % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function HolidayMusicPlayer({
  audio,
  compact = false,
}: {
  audio: HolidayAudioState;
  compact?: boolean;
}) {
  const displayTime = audio.currentTime > 0 ? audio.currentTime : HOLIDAY_SONG_LYRIC_START_SEC;
  const maxDuration = audio.duration > 0 ? audio.duration : 241;

  if (compact) {
    return (
      <div className="cute-card bg-[#2c1831]/95 border border-pink-200/20 rounded-3xl px-4 py-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-full bg-pink-300/15 border border-pink-200/35 flex items-center justify-center text-pink-200 shrink-0">
            <Disc3 className={`w-5 h-5 ${audio.isPlaying ? 'disc-spin' : ''}`} />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-bold text-[#fff4f8] truncate">
              All I Want For Christmas Is You
            </div>
            <div className="text-[11px] text-[#f2c6da]/80 truncate">
              &ldquo;Oh the lights are shining...&rdquo; · {formatClock(displayTime)}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={audio.onReplayLyric}
            title='Jump to "Oh the lights are shining"'
            className="p-2 rounded-2xl bg-[#1e1122] hover:bg-white/10 border border-pink-200/20 text-pink-200 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={audio.onTogglePlay}
            aria-label={audio.isPlaying ? 'Pause song' : 'Play song'}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-[#c93b74] hover:bg-[#dc4e88] text-white text-xs font-bold transition-colors whitespace-nowrap"
          >
            {audio.isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{audio.isPlaying ? 'Pause' : 'Play'}</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="relative bg-[#1e1122]/90 border border-pink-200/20 rounded-3xl p-3.5 pt-4 space-y-2.5">
      <div className="absolute -top-2.5 right-3">
        <CoquetteBow className="w-7 h-5" />
      </div>
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="w-9 h-9 rounded-full bg-pink-300/15 border border-pink-200/35 flex items-center justify-center text-pink-200 shrink-0">
          <Disc3 className={`w-4 h-4 ${audio.isPlaying ? 'disc-spin' : ''}`} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-xs font-bold text-[#fff4f8] truncate">
            All I Want For Christmas Is You
          </div>
          <div className="text-[11px] text-[#f2c6da]/80 truncate">
            Mariah Carey · &ldquo;Oh the lights...&rdquo;
          </div>
        </div>
      </div>

      <div className="space-y-1">
        <input
          type="range"
          min={0}
          max={maxDuration}
          step={0.5}
          value={Math.min(displayTime, maxDuration)}
          onChange={(e) => audio.onSeek(Number(e.target.value))}
          aria-label="Song progress"
          className="w-full h-1.5 accent-pink-300 bg-white/10 rounded-full cursor-pointer"
        />
        <div className="flex items-center justify-between text-[10px] font-mono tabular-nums text-[#f2c6da]/70">
          <span>{formatClock(displayTime)}</span>
          <span>{formatClock(maxDuration)}</span>
        </div>
      </div>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={audio.onTogglePlay}
          className="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-2xl bg-[#c93b74] hover:bg-[#dc4e88] text-white text-xs font-bold transition-colors whitespace-nowrap"
        >
          {audio.isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          <span>{audio.isPlaying ? 'Pause' : 'Play Song'}</span>
        </button>
        <button
          type="button"
          onClick={audio.onReplayLyric}
          title='Jump to "Oh the lights are shining"'
          className="p-1.5 rounded-2xl bg-[#2c1831] hover:bg-white/10 border border-pink-200/20 text-pink-200 transition-colors"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={audio.onToggleMute}
          aria-label={audio.isMuted ? 'Unmute song' : 'Mute song'}
          className="p-1.5 rounded-2xl bg-[#2c1831] hover:bg-white/10 border border-pink-200/20 text-pink-200 transition-colors"
        >
          {audio.isMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
        </button>
      </div>
    </div>
  );
}
