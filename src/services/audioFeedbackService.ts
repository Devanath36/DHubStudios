export type FeedbackSoundType =
  | 'milestone_complete'
  | 'project_created'
  | 'project_updated'
  | 'status_changed'
  | 'idea_created'
  | 'trash_moved'
  | 'restored'
  | 'studio_action'
  | 'studio_export';

export interface AudioFeedbackSettings {
  enabled: boolean;
  volume: number; // 0 to 1
}

const STORAGE_KEY = 'dhub_audio_feedback_settings';

const DEFAULT_SETTINGS: AudioFeedbackSettings = {
  enabled: true,
  volume: 0.35,
};

let sharedCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioCtx) return null;
  try {
    if (!sharedCtx || sharedCtx.state === 'closed') {
      sharedCtx = new AudioCtx();
    }
    if (sharedCtx.state === 'suspended') {
      void sharedCtx.resume().catch(() => undefined);
    }
    return sharedCtx;
  } catch {
    return null;
  }
}

export function loadAudioFeedbackSettings(): AudioFeedbackSettings {
  if (typeof window === 'undefined') return { ...DEFAULT_SETTINGS };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<AudioFeedbackSettings>;
    const enabled =
      typeof parsed.enabled === 'boolean'
        ? parsed.enabled
        : DEFAULT_SETTINGS.enabled;
    const rawVol =
      typeof parsed.volume === 'number' && Number.isFinite(parsed.volume)
        ? parsed.volume
        : DEFAULT_SETTINGS.volume;
    return {
      enabled,
      volume: Math.min(1, Math.max(0, rawVol)),
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveAudioFeedbackSettings(
  next: AudioFeedbackSettings
): AudioFeedbackSettings {
  const clean: AudioFeedbackSettings = {
    enabled: Boolean(next.enabled),
    volume: Math.min(1, Math.max(0, Number.isFinite(next.volume) ? next.volume : 0.35)),
  };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
    } catch {
      // Ignore storage quota / privacy mode failures
    }
  }
  return clean;
}

function scheduleTone(
  ctx: AudioContext,
  freq: number,
  startOffset: number,
  duration: number,
  peakGain: number,
  type: OscillatorType = 'sine',
  endFreq?: number
): void {
  const now = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (endFreq && endFreq !== freq) {
    osc.frequency.exponentialRampToValueAtTime(endFreq, now + duration);
  }

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, peakGain), now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + duration + 0.02);
}

/**
 * Play a subtle, procedurally synthesized audio cue using the Web Audio API.
 * Respects user toggle/volume preference persisted in localStorage.
 */
export function playFeedbackSound(
  sound: FeedbackSoundType,
  overrideSettings?: AudioFeedbackSettings
): void {
  const settings = overrideSettings ?? loadAudioFeedbackSettings();
  if (!settings.enabled || settings.volume <= 0.001) return;

  const ctx = getAudioContext();
  if (!ctx) return;

  const master = settings.volume * 0.22; // Keep feedback intentionally subtle

  try {
    switch (sound) {
      case 'milestone_complete': {
        // Warm ascending major-7th chime
        scheduleTone(ctx, 523.25, 0.0, 0.34, master * 0.9, 'sine'); // C5
        scheduleTone(ctx, 659.25, 0.08, 0.36, master * 0.85, 'sine'); // E5
        scheduleTone(ctx, 783.99, 0.16, 0.42, master * 0.9, 'sine'); // G5
        scheduleTone(ctx, 987.77, 0.24, 0.56, master * 0.95, 'triangle'); // B5
        scheduleTone(ctx, 1046.5, 0.32, 0.72, master * 0.65, 'sine'); // C6
        break;
      }
      case 'project_created': {
        scheduleTone(ctx, 440, 0.0, 0.18, master * 0.75, 'sine');
        scheduleTone(ctx, 587.33, 0.075, 0.26, master * 0.8, 'sine');
        break;
      }
      case 'idea_created': {
        scheduleTone(ctx, 493.88, 0.0, 0.16, master * 0.65, 'sine');
        scheduleTone(ctx, 659.25, 0.07, 0.24, master * 0.7, 'triangle');
        break;
      }
      case 'project_updated': {
        scheduleTone(ctx, 523.25, 0.0, 0.14, master * 0.5, 'sine', 587.33);
        break;
      }
      case 'status_changed': {
        scheduleTone(ctx, 466.16, 0.0, 0.12, master * 0.55, 'triangle', 554.37);
        break;
      }
      case 'trash_moved': {
        scheduleTone(ctx, 349.23, 0.0, 0.14, master * 0.48, 'sine', 261.63);
        break;
      }
      case 'restored': {
        scheduleTone(ctx, 329.63, 0.0, 0.14, master * 0.55, 'sine');
        scheduleTone(ctx, 493.88, 0.07, 0.22, master * 0.6, 'sine');
        break;
      }
      case 'studio_action': {
        scheduleTone(ctx, 698.46, 0.0, 0.09, master * 0.42, 'sine');
        break;
      }
      case 'studio_export': {
        scheduleTone(ctx, 523.25, 0.0, 0.16, master * 0.6, 'sine');
        scheduleTone(ctx, 659.25, 0.06, 0.2, master * 0.65, 'sine');
        scheduleTone(ctx, 783.99, 0.12, 0.34, master * 0.72, 'triangle');
        break;
      }
    }
  } catch {
    // Gracefully ignore audio scheduling errors on restricted browsers
  }
}
