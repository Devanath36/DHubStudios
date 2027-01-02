import React, { useEffect, useRef, useState } from 'react';
import { getKolkataDateKey } from '../data/dailyQuotes';

const CLOCK_TIMEZONE = 'Asia/Kolkata';

const DIGIT_SEGMENTS: Record<
  string,
  readonly ('a' | 'b' | 'c' | 'd' | 'e' | 'f' | 'g')[]
> = {
  '0': ['a', 'b', 'c', 'd', 'e', 'f'],
  '1': ['b', 'c'],
  '2': ['a', 'b', 'd', 'e', 'g'],
  '3': ['a', 'b', 'c', 'd', 'g'],
  '4': ['b', 'c', 'f', 'g'],
  '5': ['a', 'c', 'd', 'f', 'g'],
  '6': ['a', 'c', 'd', 'e', 'f', 'g'],
  '7': ['a', 'b', 'c'],
  '8': ['a', 'b', 'c', 'd', 'e', 'f', 'g'],
  '9': ['a', 'b', 'c', 'd', 'f', 'g'],
};

const ALL_SEGMENTS = ['a', 'b', 'c', 'd', 'e', 'f', 'g'] as const;
const HOUR_TICKS = Array.from({ length: 12 }, (_, idx) => idx);

interface KolkataSnapshot {
  hours12: string;
  hourNum12: number;
  minutes: string;
  minuteNum: number;
  seconds: string;
  secondNum: number;
  dayPeriod: 'AM' | 'PM';
  weekday: string;
  monthLong: string;
  dayOfMonth: string;
  year: string;
  dateKey: string;
}

const timeFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: CLOCK_TIMEZONE,
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: true,
});

const dateFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: CLOCK_TIMEZONE,
  weekday: 'long',
  month: 'long',
  day: '2-digit',
  year: 'numeric',
});

function padTwo(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
}

function readKolkataSnapshot(nowMs: number): KolkataSnapshot {
  const dateObj = new Date(nowMs);
  const tParts = timeFormatter.formatToParts(dateObj);
  const dParts = dateFormatter.formatToParts(dateObj);

  const rawHour = tParts.find((p) => p.type === 'hour')?.value ?? '12';
  const normalizedHour = rawHour === '00' ? '12' : rawHour;
  const hourNum12 = Number.parseInt(normalizedHour, 10) || 12;

  const minutes = tParts.find((p) => p.type === 'minute')?.value ?? '00';
  const minuteNum = Number.parseInt(minutes, 10) || 0;

  const seconds = tParts.find((p) => p.type === 'second')?.value ?? '00';
  const secondNum = Number.parseInt(seconds, 10) || 0;

  const dayPeriodRaw = (
    tParts.find((p) => p.type === 'dayPeriod')?.value ?? 'AM'
  ).toUpperCase();
  const dayPeriod: 'AM' | 'PM' = dayPeriodRaw === 'PM' ? 'PM' : 'AM';

  const weekday = (
    dParts.find((p) => p.type === 'weekday')?.value ?? ''
  ).toUpperCase();
  const monthLong = (
    dParts.find((p) => p.type === 'month')?.value ?? ''
  ).toUpperCase();
  const dayOfMonth = dParts.find((p) => p.type === 'day')?.value ?? '01';
  const year = dParts.find((p) => p.type === 'year')?.value ?? '';

  return {
    hours12: padTwo(hourNum12),
    hourNum12,
    minutes,
    minuteNum,
    seconds,
    secondNum,
    dayPeriod,
    weekday,
    monthLong,
    dayOfMonth,
    year,
    dateKey: getKolkataDateKey(dateObj),
  };
}

const SevenSegmentDigit: React.FC<{ value: string; accent?: boolean }> = React.memo(
  ({ value, accent = false }) => {
    const active = DIGIT_SEGMENTS[value] ?? DIGIT_SEGMENTS['0'];
    return (
      <span className="dh-seg-digit" aria-hidden="true">
        {ALL_SEGMENTS.map((seg) => {
          const isOn = active.includes(seg);
          return (
            <span
              key={seg}
              className={`dh-seg dh-seg-${seg} ${isOn ? 'is-on' : ''} ${
                isOn && accent ? 'is-accent' : ''
              }`}
            />
          );
        })}
      </span>
    );
  }
);

SevenSegmentDigit.displayName = 'SevenSegmentDigit';

const DigitPair: React.FC<{ value: string; label: string; accent?: boolean }> =
  React.memo(({ value, label, accent = false }) => (
    <div className="flex flex-col items-center gap-1.5 shrink-0">
      <div
        className="flex items-center"
        style={{ gap: 'var(--dh-digit-pair-gap)' }}
      >
        <SevenSegmentDigit value={value[0] ?? '0'} accent={accent} />
        <SevenSegmentDigit value={value[1] ?? '0'} accent={accent} />
      </div>
      <span className="text-[9px] font-mono font-semibold tracking-[0.16em] pl-[0.16em] text-[#526158] dark:text-[#A0ADA6] uppercase leading-none">
        {label}
      </span>
    </div>
  ));

DigitPair.displayName = 'DigitPair';

const ColonSeparator: React.FC = React.memo(() => (
  <div className="dh-clock-colon" aria-hidden="true">
    <span className="dh-clock-colon-dot" />
    <span className="dh-clock-colon-dot" />
  </div>
));

ColonSeparator.displayName = 'ColonSeparator';

export const UnifiedStudioClock: React.FC = React.memo(() => {
  const initialMs = Date.now();
  const initialBase = readKolkataSnapshot(initialMs);
  const initialLocalMs = ((initialMs % 1000) + 1000) % 1000;

  const [baseTime, setBaseTime] = useState(initialBase);
  const [centiseconds, setCentiseconds] = useState<string>(() =>
    padTwo(Math.floor(initialLocalMs / 10))
  );

  const hourHandRef = useRef<SVGLineElement | null>(null);
  const minuteHandRef = useRef<SVGLineElement | null>(null);
  const secondHandRef = useRef<SVGGElement | null>(null);
  const baseTimeRef = useRef(initialBase);

  useEffect(() => {
    let rafId = 0;
    let lastSecondBucket = Math.floor(Date.now() / 1000);
    let lastCsBucket = Math.floor((((Date.now() % 1000) + 1000) % 1000) / 10);

    const applyAnalogAngles = (msOfSecond: number) => {
      const b = baseTimeRef.current;
      const smoothSec = b.secondNum + msOfSecond / 1000;
      const smoothMin = b.minuteNum + smoothSec / 60;
      const smoothHour = (b.hourNum12 % 12) + smoothMin / 60;

      if (hourHandRef.current) {
        hourHandRef.current.setAttribute(
          'transform',
          `rotate(${(smoothHour * 30).toFixed(3)} 100 100)`
        );
      }
      if (minuteHandRef.current) {
        minuteHandRef.current.setAttribute(
          'transform',
          `rotate(${(smoothMin * 6).toFixed(3)} 100 100)`
        );
      }
      if (secondHandRef.current) {
        secondHandRef.current.setAttribute(
          'transform',
          `rotate(${(smoothSec * 6).toFixed(3)} 100 100)`
        );
      }
    };

    applyAnalogAngles(((Date.now() % 1000) + 1000) % 1000);

    const frame = () => {
      const nowMs = Date.now();
      const secondBucket = Math.floor(nowMs / 1000);
      const msOfSecond = ((nowMs % 1000) + 1000) % 1000;
      const csBucket = Math.floor(msOfSecond / 10);

      if (secondBucket !== lastSecondBucket) {
        lastSecondBucket = secondBucket;
        const nextBase = readKolkataSnapshot(nowMs);
        baseTimeRef.current = nextBase;
        setBaseTime(nextBase);
      }

      if (csBucket !== lastCsBucket) {
        lastCsBucket = csBucket;
        setCentiseconds(padTwo(csBucket));
      }

      applyAnalogAngles(msOfSecond);
      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);

    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, []);

  const formattedDateLine = `${baseTime.monthLong} ${baseTime.dayOfMonth}, ${baseTime.year}`;
  const ariaClockText = `${baseTime.hours12}:${baseTime.minutes}:${baseTime.seconds}:${centiseconds} ${baseTime.dayPeriod} IST`;

  return (
    <div
      aria-label="Unified live studio clock"
      className="relative overflow-hidden w-full max-w-[520px] xl:max-w-none xl:w-auto xl:min-w-[475px] rounded-2xl bg-white/95 dark:bg-[#0B110E]/92 border border-[#DCE5DF] dark:border-white/[0.09] px-3.5 py-3.5 sm:px-4 sm:py-4 shadow-[0_8px_24px_rgba(23,35,29,0.06)] dark:shadow-[0_12px_32px_rgba(0,0,0,0.42)]"
    >
      {/* Subtle top emerald accent hairline */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-[#009F70]/75 via-[#00D995]/55 to-transparent"
      />

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3.5 sm:gap-4">
        {/* Digital Clock + Date Stack */}
        <div className="flex-1 min-w-0 flex flex-col gap-2.5">
          {/* Header Row: Live Dot + AM/PM */}
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[10px] font-mono font-semibold uppercase tracking-[0.16em] text-[#526158] dark:text-[#A0ADA6]">
              <span
                aria-hidden="true"
                className="w-1.5 h-1.5 rounded-full bg-[#009F70] dark:bg-[#00D995] shadow-[0_0_8px_rgba(0,217,149,0.65)]"
              />
              Asia/Kolkata · IST
            </span>
            <span className="text-[10px] font-mono font-bold uppercase tracking-[0.12em] px-1.5 py-[2px] rounded bg-[#E1F7EE] dark:bg-[#00D995]/[0.14] text-[#007B56] dark:text-[#00D995] border border-[#BCE6D4] dark:border-[#00D995]/30 leading-tight shrink-0">
              {baseTime.dayPeriod}
            </span>
          </div>

          {/* Seven-Segment LED Well */}
          <div className="dh-clock-frame w-full rounded-xl bg-[#F4F7F5] dark:bg-[#050807] border border-[#DCE5DF] dark:border-white/[0.07] px-2.5 sm:px-3.5 py-2.5 sm:py-3 flex items-center justify-center shadow-inner dark:shadow-[inset_0_2px_14px_rgba(0,0,0,0.72)] overflow-hidden">
            <div
              role="group"
              aria-live="off"
              aria-label={`Current time in Asia/Kolkata: ${ariaClockText}`}
              className="w-full flex items-start justify-center select-none"
            >
              <DigitPair value={baseTime.hours12} label="HR" />
              <ColonSeparator />
              <DigitPair value={baseTime.minutes} label="MIN" />
              <ColonSeparator />
              <DigitPair value={baseTime.seconds} label="SEC" />
              <ColonSeparator />
              <DigitPair value={centiseconds} label="MS" accent />
            </div>
          </div>

          {/* Date Display */}
          <div className="flex flex-wrap items-baseline justify-center sm:justify-start gap-x-2 gap-y-0.5 leading-none">
            <span className="text-[11px] font-bold tracking-[0.14em] text-[#009F70] dark:text-[#00D995] uppercase">
              {baseTime.weekday}
            </span>
            <span
              aria-hidden="true"
              className="text-[#718078] dark:text-white/25 text-[10px]"
            >
              ·
            </span>
            <span className="text-[11px] font-semibold tracking-[0.04em] text-[#17231D] dark:text-[#F5F7F6] font-mono tabular-nums">
              {formattedDateLine}
            </span>
          </div>
        </div>

        {/* Synchronized Compact Analog Clock */}
        <div className="shrink-0 flex items-center justify-center self-center">
          <div className="relative w-24 h-24 sm:w-[104px] sm:h-[104px] xl:w-[112px] xl:h-[112px] rounded-full flex items-center justify-center">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -inset-1.5 rounded-full opacity-30 dark:opacity-50 blur-lg bg-[radial-gradient(circle,rgba(0,217,149,0.22)_0%,transparent_72%)]"
            />
            <svg
              viewBox="0 0 200 200"
              role="img"
              aria-label={`Analog clock synced to ${ariaClockText}`}
              className="relative w-full h-full drop-shadow-[0_4px_12px_rgba(23,35,29,0.08)] dark:drop-shadow-[0_6px_20px_rgba(0,0,0,0.6)]"
            >
              <defs>
                <radialGradient id="dhAnalogFaceDark" cx="50%" cy="42%" r="62%">
                  <stop offset="0%" stopColor="#14201B" />
                  <stop offset="100%" stopColor="#050807" />
                </radialGradient>
                <radialGradient id="dhAnalogFaceLight" cx="50%" cy="38%" r="65%">
                  <stop offset="0%" stopColor="#FFFFFF" />
                  <stop offset="100%" stopColor="#EFF4F1" />
                </radialGradient>
              </defs>

              <circle
                cx="100"
                cy="100"
                r="94"
                className="fill-[#FFFFFF] dark:fill-[#090F0C] stroke-[#DCE5DF] dark:stroke-white/[0.14]"
                strokeWidth="3"
              />
              <circle
                cx="100"
                cy="100"
                r="87"
                className="dh-analog-face stroke-[#009F70]/25 dark:stroke-[#00D995]/25"
                strokeWidth="1.2"
              />

              {HOUR_TICKS.map((idx) => {
                const isCardinal = idx % 3 === 0;
                const angle = idx * 30;
                return (
                  <line
                    key={idx}
                    x1="100"
                    y1={isCardinal ? '17' : '21'}
                    x2="100"
                    y2={isCardinal ? '33' : '29'}
                    transform={`rotate(${angle} 100 100)`}
                    strokeLinecap="round"
                    strokeWidth={isCardinal ? '4' : '2.2'}
                    className={
                      isCardinal
                        ? 'stroke-[#009F70] dark:stroke-[#00D995]'
                        : 'stroke-[#95A69C] dark:stroke-white/35'
                    }
                  />
                );
              })}

              {/* Hour Hand */}
              <line
                ref={hourHandRef}
                x1="100"
                y1="108"
                x2="100"
                y2="54"
                strokeWidth="6"
                strokeLinecap="round"
                className="stroke-[#17231D] dark:stroke-[#F5F7F6]"
              />

              {/* Minute Hand */}
              <line
                ref={minuteHandRef}
                x1="100"
                y1="112"
                x2="100"
                y2="34"
                strokeWidth="4"
                strokeLinecap="round"
                className="stroke-[#3A4B42] dark:stroke-[#DCE5DF]"
              />

              {/* Smoothly Sweeping Second Hand with glowing pulse */}
              <g ref={secondHandRef} className="dh-analog-second-hand">
                <line
                  x1="100"
                  y1="120"
                  x2="100"
                  y2="24"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  className="stroke-[#009F70] dark:stroke-[#00D995]"
                />
                <circle
                  cx="100"
                  cy="28"
                  r="3.2"
                  className="fill-[#009F70] dark:fill-[#00D995]"
                />
              </g>

              <circle
                cx="100"
                cy="100"
                r="6.2"
                className="fill-[#17231D] dark:fill-[#F5F7F6]"
              />
              <circle
                cx="100"
                cy="100"
                r="2.8"
                className="fill-[#009F70] dark:fill-[#00D995]"
              />
            </svg>
          </div>
        </div>
      </div>
    </div>
  );
});

UnifiedStudioClock.displayName = 'UnifiedStudioClock';
