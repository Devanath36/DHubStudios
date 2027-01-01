import React, { useEffect, useRef } from 'react';
import { AlertCircle, RefreshCw, RotateCw, WifiOff } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import {
  DHUB_BRAND_CREDIT,
  DHUB_BRAND_NAME,
  DHUB_COPYRIGHT_TEXT,
  DHUB_TAGLINE,
} from './FooterCopyright';
import {
  SPLASH_EXIT_DURATION_MS,
  STARTUP_STEPS,
  StartupPhase,
  StartupStepId,
  TOTAL_STARTUP_STEPS,
  getStartupStep,
} from '../utils/startupSequence';

export type SplashStagePhase = StartupPhase;

interface SplashScreenProps {
  progress: number;
  currentStepId: StartupStepId;
  statusText: string;
  stagePhase: StartupPhase;
  isOnline?: boolean;
  isStandalonePwa?: boolean;
  errorStepLabel?: string | null;
  errorMessage?: string | null;
  onRetry?: () => void;
  onLogoAnimationComplete?: () => void;
  exiting?: boolean;
}

const EASE_OUT_EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1];
const HALO_RADIUS = 64;
const HALO_CIRCUMFERENCE = 2 * Math.PI * HALO_RADIUS;

export const SplashScreen: React.FC<SplashScreenProps> = ({
  progress,
  currentStepId,
  statusText,
  stagePhase,
  isOnline = true,
  isStandalonePwa = false,
  errorStepLabel = null,
  errorMessage = null,
  onRetry,
  onLogoAnimationComplete,
  exiting = false,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const logoNotifiedRef = useRef(false);

  const clamped = Math.min(100, Math.max(0, Math.round(progress)));
  const isError = stagePhase === 'error';
  const isReady = stagePhase === 'transitioning' || stagePhase === 'ready';
  const currentStep = getStartupStep(currentStepId);

  const notifyLogoDone = () => {
    if (logoNotifiedRef.current) return;
    logoNotifiedRef.current = true;
    onLogoAnimationComplete?.();
  };

  useEffect(() => {
    if (prefersReducedMotion) {
      notifyLogoDone();
    }
    // Failsafe so a backgrounded tab never stalls the readiness gate
    const fallback = window.setTimeout(notifyLogoDone, 750);
    return () => window.clearTimeout(fallback);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefersReducedMotion]);

  const strokeDashoffset =
    HALO_CIRCUMFERENCE * (1 - Math.max(0.03, clamped / 100));

  return (
    <motion.div
      key="dhub-splash-screen"
      initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, scale: 1 }}
      animate={
        exiting
          ? prefersReducedMotion
            ? { opacity: 0 }
            : { opacity: 0, scale: 1.055 }
          : { opacity: 1, scale: 1 }
      }
      transition={{
        duration: exiting ? SPLASH_EXIT_DURATION_MS / 1000 : 0.25,
        ease: EASE_OUT_EXPO,
      }}
      className={`fixed inset-0 z-50 min-h-[100dvh] w-full flex flex-col items-center justify-between px-6 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))] overflow-hidden select-none bg-slate-50 dark:bg-[#020617] text-slate-900 dark:text-slate-100 ${
        exiting ? 'pointer-events-none' : ''
      }`}
      role={isError ? 'alertdialog' : 'status'}
      aria-live="polite"
      aria-busy={!isError && !isReady}
      aria-label="Launching D Hub Studios"
    >
      {/* Subtle architectural radial glow matching D Hub indigo + teal brand tokens */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div
          className="absolute inset-0 opacity-90 dark:opacity-100"
          style={{
            background:
              'radial-gradient(ellipse 68% 52% at 50% 42%, rgba(79, 70, 229, 0.10) 0%, rgba(45, 212, 191, 0.06) 44%, transparent 74%)',
          }}
        />
        <div
          className="absolute inset-0 hidden dark:block"
          style={{
            background:
              'radial-gradient(ellipse 64% 48% at 50% 42%, rgba(99, 102, 241, 0.18) 0%, rgba(45, 212, 191, 0.08) 46%, transparent 76%)',
          }}
        />
        {/* Quiet radially masked dot texture */}
        <div
          className="absolute inset-0 opacity-[0.42] dark:opacity-[0.22]"
          style={{
            backgroundImage:
              'radial-gradient(currentColor 0.85px, transparent 0.85px)',
            backgroundSize: '28px 28px',
            color: 'rgba(100, 116, 139, 0.28)',
            maskImage:
              'radial-gradient(ellipse 56% 52% at 50% 44%, black 18%, transparent 82%)',
            WebkitMaskImage:
              'radial-gradient(ellipse 56% 52% at 50% 44%, black 18%, transparent 82%)',
          }}
        />
      </div>

      {/* Top breathing spacer */}
      <div aria-hidden="true" className="h-4 shrink-0" />

      {/* Center Snapchat-inspired Brand Focal Stage */}
      <div className="relative z-10 flex flex-col items-center text-center w-full max-w-md my-auto">
        {/* Emblem + Real Progress Halo */}
        <div className="relative w-36 h-36 sm:w-40 sm:h-40 flex items-center justify-center mb-7">
          {/* Ambient halo behind logo mark */}
          <motion.div
            aria-hidden="true"
            initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.72 }}
            animate={
              isError
                ? { opacity: 0.45, scale: 1 }
                : { opacity: 0.85, scale: isReady ? 1.12 : 1 }
            }
            transition={{ duration: 0.55, ease: EASE_OUT_EXPO }}
            className="absolute inset-3 rounded-full blur-2xl"
            style={{
              background: isError
                ? 'radial-gradient(circle, rgba(239, 68, 68, 0.28) 0%, transparent 72%)'
                : 'radial-gradient(circle, rgba(79, 70, 229, 0.26) 0%, rgba(45, 212, 191, 0.16) 52%, transparent 76%)',
            }}
          />

          {/* Precision Circular Progress Ring driven strictly by real startup steps */}
          <svg
            viewBox="0 0 148 148"
            fill="none"
            aria-hidden="true"
            className="absolute inset-0 w-full h-full -rotate-90"
          >
            <circle
              cx="74"
              cy="74"
              r={HALO_RADIUS}
              strokeWidth="2"
              className="stroke-slate-200 dark:stroke-slate-800"
            />
            <motion.circle
              cx="74"
              cy="74"
              r={HALO_RADIUS}
              strokeWidth="2.5"
              strokeLinecap="round"
              stroke={isError ? '#EF4444' : 'url(#dhubSplashHaloGrad)'}
              strokeDasharray={HALO_CIRCUMFERENCE}
              initial={false}
              animate={{ strokeDashoffset }}
              transition={{
                duration: prefersReducedMotion ? 0 : 0.35,
                ease: EASE_OUT_EXPO,
              }}
            />
            <defs>
              <linearGradient
                id="dhubSplashHaloGrad"
                x1="10"
                y1="10"
                x2="138"
                y2="138"
                gradientUnits="userSpaceOnUse"
              >
                <stop stopColor="#4F46E5" />
                <stop offset="0.65" stopColor="#6366F1" />
                <stop offset="1" stopColor="#2DD4BF" />
              </linearGradient>
            </defs>
          </svg>

          {/* Animated DH Studio Architectural Emblem */}
          <motion.div
            initial={
              prefersReducedMotion
                ? { opacity: 1, scale: 1 }
                : { opacity: 0, scale: 0.72, y: 10 }
            }
            animate={
              isReady && !prefersReducedMotion
                ? { opacity: 1, scale: [1, 1.045, 1], y: 0 }
                : { opacity: 1, scale: 1, y: 0 }
            }
            transition={
              isReady
                ? { duration: 0.34, ease: EASE_OUT_EXPO }
                : {
                    type: 'spring',
                    stiffness: 260,
                    damping: 22,
                    mass: 0.85,
                  }
            }
            onAnimationComplete={() => {
              if (!isReady) notifyLogoDone();
            }}
            className={`relative w-[88px] h-[88px] sm:w-24 sm:h-24 rounded-[24px] bg-slate-900 dark:bg-[#0B1222] border shadow-[0_20px_48px_-16px_rgba(15,23,42,0.38)] dark:shadow-[0_20px_54px_-14px_rgba(79,70,229,0.32)] flex items-center justify-center overflow-hidden ${
              isError
                ? 'border-red-400/60 dark:border-red-500/50'
                : 'border-slate-700/70 dark:border-slate-700/80'
            }`}
          >
            {/* Subtle one-shot light sweep on logo reveal */}
            {!prefersReducedMotion && !isError && (
              <motion.div
                aria-hidden="true"
                initial={{ x: '-140%', opacity: 0 }}
                animate={{ x: '260%', opacity: [0, 0.45, 0] }}
                transition={{
                  duration: 0.95,
                  delay: 0.18,
                  ease: EASE_OUT_EXPO,
                }}
                className="pointer-events-none absolute inset-y-0 left-0 w-10 skew-x-[-20deg] bg-gradient-to-r from-transparent via-white/40 to-transparent"
              />
            )}

            <svg
              viewBox="0 0 64 64"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
              className="relative z-10 w-14 h-14 sm:w-16 sm:h-16"
            >
              <motion.path
                d="M19 17.5H31.5C40.0604 17.5 46.5 23.6284 46.5 32C46.5 40.3716 40.0604 46.5 31.5 46.5H19V17.5Z"
                stroke="#FFFFFF"
                strokeWidth="4.5"
                strokeLinejoin="round"
                initial={
                  prefersReducedMotion ? { pathLength: 1 } : { pathLength: 0 }
                }
                animate={{ pathLength: 1 }}
                transition={{
                  duration: prefersReducedMotion ? 0 : 0.48,
                  delay: prefersReducedMotion ? 0 : 0.05,
                  ease: EASE_OUT_EXPO,
                }}
              />
              <motion.path
                d="M27.5 26V38"
                stroke="#FFFFFF"
                strokeWidth="4"
                strokeLinecap="round"
                initial={
                  prefersReducedMotion
                    ? { pathLength: 1, opacity: 1 }
                    : { pathLength: 0, opacity: 0 }
                }
                animate={{ pathLength: 1, opacity: 1 }}
                transition={{
                  duration: prefersReducedMotion ? 0 : 0.3,
                  delay: prefersReducedMotion ? 0 : 0.22,
                  ease: EASE_OUT_EXPO,
                }}
              />
              <motion.circle
                cx="35.5"
                cy="32"
                r="3.6"
                fill={isError ? '#EF4444' : '#2DD4BF'}
                initial={
                  prefersReducedMotion
                    ? { scale: 1, opacity: 1 }
                    : { scale: 0, opacity: 0 }
                }
                animate={{ scale: 1, opacity: 1 }}
                transition={{
                  type: 'spring',
                  stiffness: 420,
                  damping: 20,
                  delay: prefersReducedMotion ? 0 : 0.28,
                }}
                style={{ transformOrigin: '35.5px 32px' }}
              />
            </svg>
          </motion.div>
        </div>

        {/* Brand Identity Reveal */}
        <motion.h1
          initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.42, delay: 0.08, ease: EASE_OUT_EXPO }}
          className="text-2xl sm:text-[28px] font-bold tracking-tight text-slate-900 dark:text-white leading-tight"
        >
          {DHUB_BRAND_NAME}
        </motion.h1>

        <motion.p
          initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.42, delay: 0.14, ease: EASE_OUT_EXPO }}
          className="mt-2 flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 text-xs sm:text-[13px] font-medium text-slate-500 dark:text-slate-400"
        >
          <span>{DHUB_BRAND_CREDIT}</span>
          <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
            ·
          </span>
          <span className="text-slate-700 dark:text-slate-300">
            {DHUB_TAGLINE}
          </span>
        </motion.p>

        {/* Live Initialization Status or Retry Error Card */}
        {!isError ? (
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.36, delay: 0.16, ease: EASE_OUT_EXPO }}
            className="mt-10 w-full max-w-[300px] sm:max-w-xs space-y-3"
          >
            {/* Live single-line status message synced immediately to real startup steps */}
            <div className="h-5 flex items-center justify-center overflow-hidden">
              <motion.p
                key={statusText}
                initial={
                  prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 5 }
                }
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.16, ease: EASE_OUT_EXPO }}
                className="text-[13px] font-medium text-slate-700 dark:text-slate-200 truncate"
              >
                {statusText}
              </motion.p>
            </div>

            {/* 8-Step Real Startup Progress Rail */}
            <div
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={clamped}
              aria-valuetext={`${statusText} (${clamped}%)`}
              aria-label="Application startup progress"
              className="grid grid-cols-8 gap-1.5"
            >
              {STARTUP_STEPS.map((step) => {
                const isDone =
                  isReady || step.index < currentStep.index;
                const isActive =
                  !isReady && step.index === currentStep.index;

                return (
                  <div
                    key={step.id}
                    className="relative h-1 rounded-full overflow-hidden bg-slate-200 dark:bg-slate-800"
                  >
                    {isDone && (
                      <motion.div
                        initial={
                          prefersReducedMotion
                            ? { scaleX: 1 }
                            : { scaleX: 0 }
                        }
                        animate={{ scaleX: 1 }}
                        transition={{ duration: 0.22, ease: EASE_OUT_EXPO }}
                        className="absolute inset-0 origin-left bg-gradient-to-r from-indigo-600 to-teal-400"
                      />
                    )}
                    {isActive && (
                      <div
                        className={`absolute inset-0 bg-indigo-500/45 dark:bg-indigo-400/35 ${
                          prefersReducedMotion
                            ? ''
                            : 'dhub-splash-segment-sheen'
                        }`}
                      />
                    )}
                  </div>
                );
              })}
            </div>

            {/* Clean unboxed step caption */}
            <div className="flex items-center justify-center gap-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              <span>
                Step {isReady ? TOTAL_STARTUP_STEPS : currentStep.index} of{' '}
                {TOTAL_STARTUP_STEPS}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono font-medium text-slate-700 dark:text-slate-300">
                {clamped}%
              </span>
              {!isOnline && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400">
                    <WifiOff className="w-3 h-3" />
                    Offline
                  </span>
                </>
              )}
              {isStandalonePwa && isOnline && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>App</span>
                </>
              )}
            </div>
          </motion.div>
        ) : (
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.28, ease: EASE_OUT_EXPO }}
            className="mt-8 w-full max-w-sm rounded-2xl bg-white dark:bg-slate-900 border border-red-200 dark:border-red-900/60 p-5 text-left shadow-sm space-y-4"
          >
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-red-50 dark:bg-red-950/60 text-red-600 dark:text-red-400 flex items-center justify-center shrink-0">
                <AlertCircle className="w-5 h-5" />
              </div>
              <div className="min-w-0 space-y-1">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Unable to finish startup
                </h2>
                {errorStepLabel && (
                  <p className="text-xs font-medium text-red-600 dark:text-red-400">
                    Failed during: {errorStepLabel}
                  </p>
                )}
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {errorMessage ||
                    'Could not initialize your workspace services. Please check your connection and try again.'}
                </p>
                {!isOnline && (
                  <p className="text-xs text-amber-700 dark:text-amber-400 inline-flex items-center gap-1.5 pt-1">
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
                  className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl transition-colors cursor-pointer"
                >
                  <RotateCw className="w-4 h-4" />
                  <span>Retry</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl transition-colors cursor-pointer whitespace-nowrap"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Reload</span>
              </button>
            </div>
          </motion.div>
        )}
      </div>

      {/* Minimal grounded brand footer */}
      <footer className="relative z-10 pt-4 text-center">
        <p className="text-[11px] font-medium text-slate-400 dark:text-slate-500">
          {DHUB_COPYRIGHT_TEXT} {DHUB_BRAND_NAME}
        </p>
      </footer>
    </motion.div>
  );
};
