import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Quote } from 'lucide-react';
import {
  DailyQuote,
  getKolkataDateKey,
  getOrSelectDailyQuote,
} from '../data/dailyQuotes';

const EASE_SMOOTH: [number, number, number, number] = [0.16, 1, 0.3, 1];

export const DailyInspirationCard: React.FC = () => {
  const [dateKey, setDateKey] = useState<string>(() => getKolkataDateKey());
  const [quote, setQuote] = useState<DailyQuote>(() =>
    getOrSelectDailyQuote(getKolkataDateKey())
  );

  // Check every 30s for midnight rollover in Asia/Kolkata so the quote transitions smoothly
  useEffect(() => {
    const intervalId = window.setInterval(() => {
      const nextKey = getKolkataDateKey();
      if (nextKey !== dateKey) {
        setDateKey(nextKey);
        setQuote(getOrSelectDailyQuote(nextKey));
      }
    }, 30_000);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [dateKey]);

  return (
    <section
      aria-label="Daily Inspiration"
      className="dh-glass relative overflow-hidden rounded-2xl border border-[#DCE5DF] dark:border-white/[0.08] px-5 py-4 sm:px-6 sm:py-5"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-14 -right-10 w-44 h-44 rounded-full blur-3xl opacity-15 dark:opacity-20 bg-[radial-gradient(circle,#00D995_0%,transparent_72%)]"
      />

      <AnimatePresence mode="wait" initial>
        <motion.figure
          key={`${dateKey}-${quote.id}`}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -12 }}
          transition={{ duration: 0.45, ease: EASE_SMOOTH }}
          className="relative flex flex-col sm:flex-row sm:items-start gap-3.5 sm:gap-4"
        >
          <span
            aria-hidden="true"
            className="w-9 h-9 rounded-xl bg-[#E1F7EE] dark:bg-[#00D995]/[0.12] border border-[#C7ECDC] dark:border-[#00D995]/20 flex items-center justify-center shrink-0"
          >
            <Quote className="w-4 h-4 text-[#009F70] dark:text-[#00D995]" />
          </span>

          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[10px] font-mono font-bold uppercase tracking-[0.18em] text-[#009F70] dark:text-[#00D995]">
                Daily Inspiration
              </span>
              <span className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#718078] dark:text-[#84928B]">
                {quote.category}
              </span>
            </div>

            <blockquote className="text-sm sm:text-[15px] font-medium leading-relaxed text-[#17231D] dark:text-[#F5F7F6] max-w-4xl">
              &ldquo;{quote.text}&rdquo;
            </blockquote>

            <figcaption className="text-xs font-semibold tracking-wide text-[#526158] dark:text-[#A0ADA6]">
              — {quote.author}
            </figcaption>
          </div>
        </motion.figure>
      </AnimatePresence>
    </section>
  );
};
