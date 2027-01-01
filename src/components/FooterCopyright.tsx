import React from 'react';

interface FooterCopyrightProps {
  variant?: 'glass' | 'workspace' | 'dark' | 'plain';
  compact?: boolean;
  className?: string;
}

export const DHUB_BRAND_NAME = 'D Hub Studio';
export const DHUB_BRAND_CREDIT = 'Personal Technology Workspace';
export const DHUB_TAGLINE = 'INNOVATE';
export const DHUB_INNOVATION_LINE = 'Projects · Knowledge · Innovation';
export const DHUB_COPYRIGHT_TEXT = '© 2027 D Hub Studio. All Rights Reserved.';

export const FooterCopyright: React.FC<FooterCopyrightProps> = ({
  variant = 'workspace',
  compact = false,
  className = '',
}) => {
  const isDark = variant === 'dark';

  const outerStyles =
    variant === 'glass'
      ? compact
        ? 'relative z-10 w-full px-3 sm:px-6 pt-1 pb-3 sm:pt-2 sm:pb-5 flex justify-center shrink-0'
        : 'relative z-10 w-full px-4 sm:px-6 pt-2 pb-5 flex justify-center shrink-0'
      : variant === 'dark'
        ? 'relative z-10 w-full px-4 sm:px-6 pt-3 pb-5 flex justify-center shrink-0'
        : variant === 'plain'
          ? 'w-full px-4 sm:px-6 py-5 flex justify-center shrink-0'
          : 'w-full px-4 sm:px-6 lg:px-8 pt-6 pb-24 lg:pb-8 flex justify-center shrink-0';

  if (variant === 'workspace') {
    return (
      <footer className={`${outerStyles} ${className}`.trim()}>
        <div className="w-full max-w-7xl mx-auto pt-5 border-t border-slate-200/80 dark:border-white/[0.06] flex flex-col sm:flex-row items-center justify-between gap-2 text-center sm:text-left">
          <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-[#929E98]">
            <span className="font-semibold text-slate-900 dark:text-[#F5F7F6] tracking-wide">
              {DHUB_BRAND_NAME}
            </span>
            <span aria-hidden="true" className="text-slate-400 dark:text-[#929E98]/40">
              ·
            </span>
            <span className="font-semibold tracking-[0.18em] text-[#00825A] dark:text-[#00D995]">
              {DHUB_TAGLINE}
            </span>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-[#929E98]/80">
            {DHUB_COPYRIGHT_TEXT}
          </p>
        </div>
      </footer>
    );
  }

  const cardStyles = isDark
    ? 'w-full max-w-sm sm:max-w-md mx-auto rounded-2xl border border-white/10 bg-white/[0.03] backdrop-blur-md px-5 py-4 sm:px-7 sm:py-5 flex flex-col items-center text-center'
    : compact
      ? 'w-full max-w-sm sm:max-w-md mx-auto rounded-2xl border border-slate-200/85 dark:border-white/[0.08] bg-white/85 dark:bg-[#141D19]/85 backdrop-blur-md px-4 py-2.5 sm:px-6 sm:py-3.5 flex flex-col items-center text-center'
      : 'w-full max-w-sm sm:max-w-md mx-auto rounded-2xl border border-slate-200/85 dark:border-white/[0.08] bg-white/85 dark:bg-[#141D19]/85 backdrop-blur-md px-5 py-4 sm:px-7 sm:py-5 flex flex-col items-center text-center';

  return (
    <footer className={`${outerStyles} ${className}`.trim()}>
      <div className={cardStyles}>
        <p
          className={`${
            compact ? 'text-sm sm:text-base' : 'text-base sm:text-lg'
          } font-bold tracking-tight leading-snug ${
            isDark ? 'text-white' : 'text-slate-900 dark:text-[#F5F7F6]'
          }`}
        >
          {DHUB_BRAND_NAME}
        </p>

        <p
          className={`${
            compact ? 'mt-0.5 text-[11px] sm:text-xs' : 'mt-0.5 text-xs sm:text-[13px]'
          } font-medium ${
            isDark ? 'text-slate-300' : 'text-slate-600 dark:text-[#929E98]'
          }`}
        >
          {DHUB_BRAND_CREDIT}
        </p>

        <p
          className={`${
            compact ? 'mt-1.5 sm:mt-2 text-xs sm:text-[13px]' : 'mt-2.5 text-xs sm:text-sm'
          } font-semibold tracking-[0.2em] ${
            isDark ? 'text-[#00D995]' : 'text-[#00825A] dark:text-[#00D995]'
          }`}
        >
          {DHUB_TAGLINE}
        </p>

        <p
          className={`${
            compact ? 'mt-0.5 sm:mt-1 text-[10px] sm:text-[11px]' : 'mt-1 text-[11px] sm:text-xs'
          } font-medium tracking-wide ${
            isDark ? 'text-slate-300' : 'text-slate-500 dark:text-[#929E98]'
          }`}
        >
          {DHUB_INNOVATION_LINE}
        </p>

        <div
          aria-hidden="true"
          className={`${
            compact ? 'my-1.5 sm:my-2.5' : 'my-3'
          } h-px w-full max-w-[240px] mx-auto ${
            isDark ? 'bg-white/15' : 'bg-slate-200/90 dark:bg-white/[0.08]'
          }`}
        />

        <p
          className={`${
            compact ? 'text-[10px] sm:text-[11px]' : 'text-[11px] sm:text-xs'
          } font-medium leading-snug ${
            isDark ? 'text-slate-400' : 'text-slate-500 dark:text-[#929E98]/80'
          }`}
        >
          {DHUB_COPYRIGHT_TEXT}
        </p>
      </div>
    </footer>
  );
};
