import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, RefreshCw, RotateCw, WifiOff } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import {
  DHUB_BRAND_NAME,
  DHUB_COPYRIGHT_TEXT,
} from './FooterCopyright';
import { DHubLogo } from './DHubLogo';
import {
  CINEMATIC_INIT_MESSAGES,
  CinematicStage,
  STAGE1_LAUNCH_MS,
  STAGE2_ZOOM_IN_MS,
  STAGE4_TRANSITION_MS,
  StartupPhase,
  TOTAL_STARTUP_STEPS,
} from '../utils/startupSequence';

export type SplashStagePhase = StartupPhase;

interface SplashScreenProps {
  cinematicStage: CinematicStage;
  initStepIndex: number; // 0..7
  progress: number;
  statusText: string;
  pendingDataNote?: string | null;
  stagePhase: StartupPhase;
  isOnline?: boolean;
  isStandalonePwa?: boolean;
  errorStepLabel?: string | null;
  errorMessage?: string | null;
  onRetry?: () => void;
  exiting?: boolean;
}

const EASE_CINEMATIC: [number, number, number, number] = [0.22, 1, 0.36, 1];
const EASE_OUT_EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1];
const EASE_ZOOM_THROUGH: [number, number, number, number] = [0.64, 0, 0.24, 1];

interface StarParticle {
  angle: number;
  radius: number; // normalized 0.04..1.0
  speed: number;
  size: number;
  alpha: number;
  color: string;
  glow: boolean;
}

const ORIGINAL_LOGO_VIDEO_SRC =
  '/assets/aistudio/Black_White_and_Green_Modern_Technology_Animated_Logo_2746e81c.mp4';

const PARTICLE_COLORS = [
  'rgba(255, 255, 255,',
  'rgba(6, 222, 111,',
  'rgba(110, 231, 183,',
  'rgba(6, 222, 111,',
];

function createParticles(count: number): StarParticle[] {
  const list: StarParticle[] = [];
  for (let i = 0; i < count; i++) {
    list.push({
      angle: Math.random() * Math.PI * 2,
      radius: 0.05 + Math.random() * 0.92,
      speed: 0.00045 + Math.random() * 0.0014,
      size: 0.8 + Math.random() * 2.2,
      alpha: 0.16 + Math.random() * 0.46,
      color: PARTICLE_COLORS[i % PARTICLE_COLORS.length],
      glow: i % 5 === 0,
    });
  }
  return list;
}

/**
 * Full-viewport DPR-scaled ambient emerald/white particle depth canvas.
 * Radiates across 100vw x 100dvh and accelerates into depth streaks during zoom-in / transition.
 */
const AmbientDepthParticles: React.FC<{
  stage: CinematicStage;
  disabled: boolean;
}> = ({ stage, disabled }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageRef = useRef<CinematicStage>(stage);
  stageRef.current = stage;

  useEffect(() => {
    if (disabled) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const isCompact =
      typeof window !== 'undefined' && window.innerWidth < 768;
    const particles = createParticles(isCompact ? 48 : 88);

    let width = 0;
    let height = 0;
    let maxDist = 0;
    let rafId = 0;
    let lastTime = performance.now();

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      maxDist = Math.hypot(width, height) * 0.56;
    };

    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('orientationchange', resize);

    const draw = (now: number) => {
      const dt = Math.min(50, Math.max(8, now - lastTime));
      lastTime = now;

      const currentStage = stageRef.current;
      const speedMultiplier =
        currentStage === 'transition'
          ? 7.8
          : currentStage === 'zoom_in'
            ? 2.8
            : currentStage === 'initializing'
              ? 1.5
              : 0.95;
      const streakFactor =
        currentStage === 'transition'
          ? 14
          : currentStage === 'zoom_in'
            ? 4.4
            : 1;

      ctx.clearRect(0, 0, width, height);
      const cx = width * 0.5;
      const cy = height * (height < 540 ? 0.36 : 0.42);

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        const prevR = p.radius;
        p.radius += p.speed * speedMultiplier * (dt / 16.67) * (0.45 + p.radius * 1.35);

        if (p.radius > 1.08) {
          p.radius = 0.04 + Math.random() * 0.14;
          p.angle = Math.random() * Math.PI * 2;
          continue;
        }

        const rPx = p.radius * maxDist;
        const x = cx + Math.cos(p.angle) * rPx;
        const y = cy + Math.sin(p.angle) * rPx;

        const edgeFade =
          Math.min(1, p.radius * 4.2) *
          Math.max(0, 1 - Math.max(0, p.radius - 0.74) / 0.34);
        const alpha = p.alpha * edgeFade;
        if (alpha <= 0.01) continue;

        if (streakFactor > 1.5) {
          const tailR =
            Math.max(0.02, prevR - p.speed * streakFactor * 0.72) * maxDist;
          const tx = cx + Math.cos(p.angle) * tailR;
          const ty = cy + Math.sin(p.angle) * tailR;
          ctx.beginPath();
          ctx.moveTo(tx, ty);
          ctx.lineTo(x, y);
          ctx.strokeStyle = `${p.color}${(alpha * 0.9).toFixed(3)})`;
          ctx.lineWidth = p.size * 0.72;
          ctx.lineCap = 'round';
          ctx.stroke();
        } else {
          if (p.glow) {
            const haloR = p.size * 3.8;
            const grad = ctx.createRadialGradient(x, y, 0, x, y, haloR);
            grad.addColorStop(0, `${p.color}${(alpha * 0.55).toFixed(3)})`);
            grad.addColorStop(1, `${p.color}0)`);
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(x, y, haloR, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.beginPath();
          ctx.arc(x, y, p.size * (0.65 + p.radius * 0.72), 0, Math.PI * 2);
          ctx.fillStyle = `${p.color}${alpha.toFixed(3)})`;
          ctx.fill();
        }
      }

      rafId = window.requestAnimationFrame(draw);
    };

    rafId = window.requestAnimationFrame(draw);

    return () => {
      window.removeEventListener('resize', resize);
      window.removeEventListener('orientationchange', resize);
      window.cancelAnimationFrame(rafId);
    };
  }, [disabled]);

  if (disabled) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 opacity-95"
    />
  );
};

export const SplashScreen: React.FC<SplashScreenProps> = ({
  cinematicStage,
  initStepIndex,
  progress,
  statusText,
  pendingDataNote = null,
  stagePhase,
  isOnline = true,
  isStandalonePwa = false,
  errorStepLabel = null,
  errorMessage = null,
  onRetry,
  exiting = false,
}) => {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [videoError, setVideoError] = useState(false);

  const clamped = Math.min(100, Math.max(0, Math.round(progress)));
  const isError = stagePhase === 'error';
  const isTransitioning =
    !isError && (cinematicStage === 'transition' || exiting);
  const isLaunchStage = !isError && cinematicStage === 'launch';
  const isZoomInStage = !isError && cinematicStage === 'zoom_in';
  const isInitializingStage = !isError && cinematicStage === 'initializing';
  const showInitPanel = !isError && isInitializingStage;

  useEffect(() => {
    const vid = videoRef.current;
    if (!vid) return;
    if (prefersReducedMotion) {
      vid.pause();
      return;
    }
    const playPromise = vid.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        // Autoplay may be deferred silently by browser policy; frame remains visible
      });
    }
  }, [prefersReducedMotion]);

  const boundedStepIndex = Math.min(
    CINEMATIC_INIT_MESSAGES.length - 1,
    Math.max(0, initStepIndex)
  );
  const displayStepNumber = boundedStepIndex + 1;

  // Responsive smooth cinematic zoom — never distorts proportions
  const getEmblemTarget = () => {
    if (isError) {
      return { opacity: 1, scale: 0.94, y: 0 };
    }
    if (prefersReducedMotion) {
      return { opacity: isTransitioning ? 0 : 1, scale: 1, y: 0 };
    }
    if (isTransitioning) {
      return { opacity: 0, scale: 8.2, y: 0 };
    }
    if (isLaunchStage) {
      return { opacity: 1, scale: 1, y: 0 };
    }
    if (isZoomInStage) {
      return { opacity: 1, scale: 1.07, y: 0 };
    }
    return { opacity: 1, scale: 1.02, y: 0 };
  };

  const getEmblemTransition = () => {
    if (prefersReducedMotion) {
      return { duration: 0.22, ease: EASE_OUT_EXPO };
    }
    if (isTransitioning) {
      return {
        scale: { duration: STAGE4_TRANSITION_MS / 1000, ease: EASE_ZOOM_THROUGH },
        opacity: {
          duration: (STAGE4_TRANSITION_MS * 0.56) / 1000,
          delay: (STAGE4_TRANSITION_MS * 0.36) / 1000,
          ease: [0.4, 0, 1, 1] as [number, number, number, number],
        },
      };
    }
    if (isLaunchStage) {
      return { duration: (STAGE1_LAUNCH_MS * 0.78) / 1000, ease: EASE_CINEMATIC };
    }
    if (isZoomInStage) {
      return { duration: (STAGE2_ZOOM_IN_MS * 0.92) / 1000, ease: EASE_CINEMATIC };
    }
    return { duration: 0.65, ease: EASE_OUT_EXPO };
  };

  return (
    <motion.div
      key="dhub-cinematic-splash"
      initial={{ opacity: 1 }}
      animate={isTransitioning ? { opacity: 0 } : { opacity: 1 }}
      transition={
        isTransitioning
          ? prefersReducedMotion
            ? { duration: 0.28, ease: EASE_OUT_EXPO }
            : {
                duration: (STAGE4_TRANSITION_MS * 0.52) / 1000,
                delay: (STAGE4_TRANSITION_MS * 0.44) / 1000,
                ease: [0.4, 0, 0.2, 1],
              }
          : { duration: 0.2 }
      }
      className={`fixed inset-0 z-50 w-[100vw] h-[100dvh] min-h-[100dvh] flex flex-col items-center justify-between pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))] overflow-hidden select-none bg-[#010403] text-slate-100 ${
        isTransitioning ? 'pointer-events-none' : ''
      }`}
      role={isError ? 'alertdialog' : 'status'}
      aria-live="polite"
      aria-busy={!isError && !isTransitioning}
      aria-label="Launching DH Studio"
    >
      {/* Full-viewport dark cinematic atmosphere with volumetric emerald & white glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      >
        {/* Deep ambient emerald core extending edge-to-edge */}
        <motion.div
          initial={false}
          animate={{
            opacity: isError
              ? 0.42
              : isTransitioning
                ? 0.94
                : isZoomInStage
                  ? 0.88
                  : isInitializingStage
                    ? 0.78
                    : 0.68,
            scale: isTransitioning ? 2.2 : isZoomInStage ? 1.18 : 1,
          }}
          transition={{
            duration: isTransitioning ? STAGE4_TRANSITION_MS / 1000 : 1.4,
            ease: EASE_CINEMATIC,
          }}
          className="absolute inset-0"
          style={{
            background: isError
              ? 'radial-gradient(ellipse 72% 58% at 50% 42%, rgba(239, 68, 68, 0.16) 0%, rgba(12, 16, 15, 0.45) 48%, #010403 86%)'
              : 'radial-gradient(ellipse 78% 66% at 50% 42%, rgba(6, 222, 111, 0.19) 0%, rgba(16, 185, 129, 0.08) 32%, rgba(255, 255, 255, 0.025) 54%, #010403 86%)',
          }}
        />

        {/* Wide soft horizon light beam spanning full viewport width */}
        {!isError && (
          <div
            className="dhub-splash-horizon-beam absolute left-1/2 top-[42%] w-[130vw] h-[clamp(180px,34dvh,380px)] blur-3xl"
            style={{
              transform: 'translate(-50%, -50%)',
              background:
                'radial-gradient(ellipse 50% 30% at 50% 50%, rgba(6, 222, 111, 0.16) 0%, rgba(110, 231, 183, 0.06) 45%, transparent 78%)',
            }}
          />
        )}

        {/* Full-screen expansive orbital light arcs (NOT boxes — atmospheric depth rings) */}
        {!isError && (
          <>
            <div
              className="dhub-splash-orbital-slow absolute left-1/2 top-[42%] w-[min(92vw,74dvh)] h-[min(92vw,74dvh)] rounded-full border border-[#06de6f]/[0.09]"
              style={{
                transform: 'translate(-50%, -50%)',
                borderTopColor: 'rgba(6, 222, 111, 0.24)',
                borderRightColor: 'rgba(255, 255, 255, 0.12)',
              }}
            />
            <div
              className="dhub-splash-orbital-reverse absolute left-1/2 top-[42%] w-[min(126vw,106dvh)] h-[min(126vw,106dvh)] rounded-full border border-white/[0.045]"
              style={{
                transform: 'translate(-50%, -50%)',
                borderBottomColor: 'rgba(6, 222, 111, 0.15)',
                borderLeftColor: 'rgba(110, 231, 183, 0.09)',
              }}
            />
          </>
        )}

        {/* Soft edge vignette grounding the dark cinema look */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 84% 78% at 50% 45%, transparent 45%, rgba(0, 0, 0, 0.62) 100%)',
          }}
        />
      </div>

      {/* Full-viewport emerald & white depth particles */}
      <AmbientDepthParticles
        stage={cinematicStage}
        disabled={prefersReducedMotion || isError}
      />

      {/* Flexible top spacer (collapses gracefully on landscape phones) */}
      <div aria-hidden="true" className="flex-1 min-h-0 max-h-[6dvh]" />

      {/* Center Unboxed Full-Viewport Stage — no card, no border, no square thumbnail */}
      <div className="relative flex flex-col items-center justify-center text-center w-full max-w-[min(94vw,960px)] shrink-0">
        {/* Large Responsive Hero Logo Footprint (exact visible circle diameter, zero square container) */}
        <div className="dhub-hero-ring-slot relative flex items-center justify-center overflow-visible">
          {/* Diffuse volumetric halo blooming seamlessly behind the logo */}
          <motion.div
            aria-hidden="true"
            initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.72 }}
            animate={
              isError
                ? { opacity: 0.4, scale: 1 }
                : isTransitioning
                  ? { opacity: 0, scale: 3.4 }
                  : isZoomInStage
                    ? { opacity: 0.88, scale: 1.24 }
                    : isInitializingStage
                      ? { opacity: 0.76, scale: 1.14 }
                      : { opacity: 0.64, scale: 1.0 }
            }
            transition={{
              duration: isTransitioning
                ? (STAGE4_TRANSITION_MS * 0.7) / 1000
                : 1.2,
              ease: EASE_CINEMATIC,
            }}
            className="pointer-events-none absolute -inset-[28%] rounded-full blur-3xl"
            style={{
              background: isError
                ? 'radial-gradient(circle, rgba(239, 68, 68, 0.32) 0%, transparent 68%)'
                : 'radial-gradient(circle, rgba(6, 222, 111, 0.36) 0%, rgba(255, 255, 255, 0.1) 42%, transparent 72%)',
            }}
          />

          {/* Original Animated Logo Video — oversized seamless screen-blend, preserves 1:1 proportions */}
          <motion.div
            initial={
              prefersReducedMotion
                ? { opacity: 1, scale: 1, y: 0 }
                : { opacity: 0, scale: 0.82, y: 10 }
            }
            animate={getEmblemTarget()}
            transition={getEmblemTransition()}
            style={{
              transformOrigin: 'center center',
              willChange: 'transform, opacity',
            }}
            className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[154%] h-[154%] flex items-center justify-center mix-blend-screen"
          >
            {!videoError ? (
              <video
                ref={videoRef}
                src={ORIGINAL_LOGO_VIDEO_SRC}
                autoPlay={!prefersReducedMotion}
                muted
                loop
                playsInline
                preload="auto"
                aria-label="DH Studio animated logo"
                onError={() => setVideoError(true)}
                className="w-full h-full object-contain pointer-events-none"
                style={{
                  maskImage:
                    'radial-gradient(circle closest-side at 50% 50%, black 66%, rgba(0, 0, 0, 0.72) 77%, rgba(0, 0, 0, 0.14) 90%, transparent 100%)',
                  WebkitMaskImage:
                    'radial-gradient(circle closest-side at 50% 50%, black 66%, rgba(0, 0, 0, 0.72) 77%, rgba(0, 0, 0, 0.14) 90%, transparent 100%)',
                }}
              />
            ) : (
              <div className="flex items-center justify-center w-[48%] h-[48%]">
                <DHubLogo iconClassName="w-full h-full drop-shadow-[0_0_48px_rgba(6,222,111,0.45)]" />
              </div>
            )}
          </motion.div>
        </div>

        {/* Final Branding Lockup: DH STUDIO / INNOVATE */}
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
          animate={
            isTransitioning
              ? { opacity: 0, y: -12, scale: 1.05 }
              : isZoomInStage
                ? { opacity: 1, y: 0, scale: 1.015 }
                : { opacity: 1, y: 0, scale: 1 }
          }
          transition={{
            duration: isTransitioning ? 0.34 : 0.74,
            delay: isLaunchStage && !prefersReducedMotion ? 0.2 : 0,
            ease: EASE_CINEMATIC,
          }}
          className="dhub-splash-lockup relative z-10 mt-3 sm:mt-4 md:mt-5 flex flex-col items-center"
        >
          <h1 className="dhub-splash-brand-title font-bold tracking-[0.24em] pl-[0.24em] text-white uppercase leading-tight drop-shadow-[0_0_24px_rgba(255,255,255,0.22)]">
            DH Studio
          </h1>

          {/* Single-word glowing green & white futuristic tagline with fade-in + light sweep */}
          <motion.p
            initial={
              prefersReducedMotion
                ? { opacity: 1, y: 0 }
                : { opacity: 0, y: 8 }
            }
            animate={
              isTransitioning
                ? { opacity: 0, y: -6 }
                : { opacity: 1, y: 0 }
            }
            transition={{
              duration: isTransitioning ? 0.28 : 0.95,
              delay: isLaunchStage && !prefersReducedMotion ? 0.5 : 0,
              ease: EASE_CINEMATIC,
            }}
            className="dhub-splash-brand-tagline mt-2 sm:mt-2.5 font-semibold tracking-[0.5em] pl-[0.5em] uppercase leading-none dhub-innovate-tagline"
          >
            Innovate
          </motion.p>
        </motion.div>

        {/* Stage 3: Sequential Initialization Status & Progress (real readiness gates) */}
        {!isError && (
          <motion.div
            initial={false}
            animate={
              showInitPanel
                ? { opacity: 1, y: 0 }
                : { opacity: 0, y: 12 }
            }
            transition={{
              duration: isTransitioning ? 0.24 : 0.48,
              ease: EASE_OUT_EXPO,
            }}
            aria-hidden={!showInitPanel}
            className="dhub-splash-init-block relative z-10 mt-6 sm:mt-8 md:mt-10 w-full max-w-[min(88vw,440px)] space-y-2.5 sm:space-y-3"
          >
            {/* Active Sequential Message */}
            <div className="min-h-[1.5rem] flex flex-col items-center justify-center overflow-hidden">
              <motion.p
                key={statusText}
                initial={
                  prefersReducedMotion ? { opacity: 1 } : { opacity: 0.15, y: 5 }
                }
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.18, ease: EASE_OUT_EXPO }}
                className="text-[13.5px] sm:text-[15px] font-medium tracking-[0.015em] text-slate-100"
              >
                {statusText}
              </motion.p>
            </div>

            {/* Sleek Hairline Linear Progress Bar + 8 Precision Markers */}
            <div
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={clamped}
              aria-valuetext={`${statusText} (${clamped}%)`}
              aria-label="Application initialization progress"
              className="space-y-2"
            >
              <div className="relative h-[3px] w-full rounded-full overflow-hidden bg-white/10">
                <motion.div
                  initial={false}
                  animate={{ scaleX: Math.max(0.02, clamped / 100) }}
                  transition={{
                    duration: prefersReducedMotion ? 0 : 0.42,
                    ease: EASE_OUT_EXPO,
                  }}
                  className="absolute inset-0 origin-left bg-gradient-to-r from-[#06de6f] via-emerald-300 to-white"
                />
                {!prefersReducedMotion && showInitPanel && (
                  <div className="absolute inset-0 dhub-splash-segment-sheen opacity-70" />
                )}
              </div>

              <div className="grid grid-cols-8 gap-1.5 sm:gap-2" aria-hidden="true">
                {CINEMATIC_INIT_MESSAGES.map((msg, idx) => {
                  const active = idx === boundedStepIndex;
                  const done = idx < boundedStepIndex || isTransitioning;
                  return (
                    <div
                      key={msg}
                      className={`h-[2px] rounded-full transition-colors duration-300 ${
                        done
                          ? 'bg-[#06de6f]/85'
                          : active
                            ? 'bg-white'
                            : 'bg-white/12'
                      }`}
                    />
                  );
                })}
              </div>
            </div>

            {/* Quiet unboxed step metadata (tabular numerals) */}
            <div className="flex items-center justify-center gap-2 text-xs text-slate-400 tabular-nums">
              <span>
                {displayStepNumber} of {TOTAL_STARTUP_STEPS}
              </span>
              <span aria-hidden="true" className="text-slate-600">
                ·
              </span>
              <span className="font-mono font-medium text-slate-200">
                {clamped}%
              </span>
              {!isOnline && (
                <>
                  <span aria-hidden="true" className="text-slate-600">
                    ·
                  </span>
                  <span className="inline-flex items-center gap-1 text-amber-400">
                    <WifiOff className="w-3 h-3" />
                    Offline
                  </span>
                </>
              )}
              {isStandalonePwa && isOnline && (
                <>
                  <span aria-hidden="true" className="text-slate-600">
                    ·
                  </span>
                  <span>App</span>
                </>
              )}
            </div>

            {/* Honest sub-caption when real backend data is still syncing past nominal hold */}
            {pendingDataNote && (
              <motion.p
                key={pendingDataNote}
                initial={{ opacity: 0, y: 3 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, ease: EASE_OUT_EXPO }}
                className="text-[11.5px] text-slate-400/90"
              >
                {pendingDataNote}
              </motion.p>
            )}
          </motion.div>
        )}

        {/* Dark Cinematic Error & Retry Card */}
        {isError && (
          <motion.div
            initial={
              prefersReducedMotion ? false : { opacity: 0, y: 12, scale: 0.98 }
            }
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.3, ease: EASE_OUT_EXPO }}
            className="relative z-10 mt-6 w-full max-w-sm rounded-2xl bg-zinc-950/90 border border-red-500/35 p-5 text-left shadow-2xl space-y-4"
          >
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-red-500/15 text-red-400 flex items-center justify-center shrink-0">
                <AlertCircle className="w-5 h-5" />
              </div>
              <div className="min-w-0 space-y-1">
                <h2 className="text-sm font-semibold text-white">
                  Unable to finish startup
                </h2>
                {errorStepLabel && (
                  <p className="text-xs font-medium text-red-400">
                    Failed during: {errorStepLabel}
                  </p>
                )}
                <p className="text-xs text-slate-300 leading-relaxed">
                  {errorMessage ||
                    'Could not initialize your workspace services. Please check your connection and try again.'}
                </p>
                {!isOnline && (
                  <p className="text-xs text-amber-400 inline-flex items-center gap-1.5 pt-1">
                    <WifiOff className="w-3.5 h-3.5 shrink-0" />
                    You appear to be offline. Reconnect and tap Retry.
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              {onRetry && (
                <button
                  type="button"
                  onClick={onRetry}
                  className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-slate-950 bg-[#06de6f] hover:bg-[#34f595] rounded-xl transition-colors cursor-pointer"
                >
                  <RotateCw className="w-4 h-4" />
                  <span>Retry</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-sm font-medium text-slate-200 bg-zinc-900 hover:bg-zinc-800 rounded-xl transition-colors cursor-pointer whitespace-nowrap"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Reload</span>
              </button>
            </div>
          </motion.div>
        )}
      </div>

      {/* Flexible bottom spacer */}
      <div aria-hidden="true" className="flex-1 min-h-0 max-h-[5dvh]" />

      {/* Minimal grounded brand footer */}
      <motion.footer
        initial={false}
        animate={{ opacity: isTransitioning ? 0 : 1 }}
        transition={{ duration: 0.25 }}
        className="relative z-10 pt-2 text-center shrink-0"
      >
        <p className="text-[11px] font-medium tracking-[0.02em] text-slate-500">
          {DHUB_COPYRIGHT_TEXT} {DHUB_BRAND_NAME}
        </p>
      </motion.footer>
    </motion.div>
  );
};
