export type QuoteCategory =
  | 'Motivation'
  | 'Innovation'
  | 'Creativity'
  | 'Discipline'
  | 'Success'
  | 'Learning'
  | 'Leadership'
  | 'Personal Growth'
  | 'Technology & Engineering';

export interface DailyQuote {
  id: string;
  text: string;
  author: string;
  category: QuoteCategory;
}

/**
 * Curated collection of classic, widely attested quotations with verified attributions.
 */
export const DAILY_QUOTES: DailyQuote[] = [
  {
    id: 'q01',
    text: 'The way to get started is to quit talking and begin doing.',
    author: 'Walt Disney',
    category: 'Motivation',
  },
  {
    id: 'q02',
    text: 'Well begun is half done.',
    author: 'Aristotle',
    category: 'Discipline',
  },
  {
    id: 'q03',
    text: 'It does not matter how slowly you go as long as you do not stop.',
    author: 'Confucius',
    category: 'Discipline',
  },
  {
    id: 'q04',
    text: 'The journey of a thousand miles begins with one step.',
    author: 'Lao Tzu',
    category: 'Personal Growth',
  },
  {
    id: 'q05',
    text: 'Talk is cheap. Show me the code.',
    author: 'Linus Torvalds',
    category: 'Technology & Engineering',
  },
  {
    id: 'q06',
    text: 'Simplicity is the ultimate sophistication.',
    author: 'Leonardo da Vinci',
    category: 'Creativity',
  },
  {
    id: 'q07',
    text: 'Programs must be written for people to read, and only incidentally for machines to execute.',
    author: 'Harold Abelson',
    category: 'Technology & Engineering',
  },
  {
    id: 'q08',
    text: 'Premature optimization is the root of all evil.',
    author: 'Donald Knuth',
    category: 'Technology & Engineering',
  },
  {
    id: 'q09',
    text: 'The best way to predict the future is to invent it.',
    author: 'Alan Kay',
    category: 'Innovation',
  },
  {
    id: 'q10',
    text: 'Innovation distinguishes between a leader and a follower.',
    author: 'Steve Jobs',
    category: 'Innovation',
  },
  {
    id: 'q11',
    text: 'The most damaging phrase in the language is: It has always been done that way.',
    author: 'Grace Hopper',
    category: 'Innovation',
  },
  {
    id: 'q12',
    text: 'If I have seen further it is by standing on the shoulders of giants.',
    author: 'Isaac Newton',
    category: 'Learning',
  },
  {
    id: 'q13',
    text: 'Tell me and I forget. Teach me and I remember. Involve me and I learn.',
    author: 'Benjamin Franklin',
    category: 'Learning',
  },
  {
    id: 'q14',
    text: 'Knowing is not enough; we must apply. Willing is not enough; we must do.',
    author: 'Johann Wolfgang von Goethe',
    category: 'Discipline',
  },
  {
    id: 'q15',
    text: 'Waste no more time arguing about what a good man should be. Be one.',
    author: 'Marcus Aurelius',
    category: 'Discipline',
  },
  {
    id: 'q16',
    text: 'Luck is what happens when preparation meets opportunity.',
    author: 'Seneca',
    category: 'Success',
  },
  {
    id: 'q17',
    text: 'It is not things that upset us, but our judgments about things.',
    author: 'Epictetus',
    category: 'Personal Growth',
  },
  {
    id: 'q18',
    text: 'Genius is one percent inspiration and ninety-nine percent perspiration.',
    author: 'Thomas A. Edison',
    category: 'Success',
  },
  {
    id: 'q19',
    text: 'Nothing in life is to be feared, it is only to be understood. Now is the time to understand more, so that we may fear less.',
    author: 'Marie Curie',
    category: 'Learning',
  },
  {
    id: 'q20',
    text: 'Imagination is more important than knowledge.',
    author: 'Albert Einstein',
    category: 'Creativity',
  },
  {
    id: 'q21',
    text: 'Any sufficiently advanced technology is indistinguishable from magic.',
    author: 'Arthur C. Clarke',
    category: 'Technology & Engineering',
  },
  {
    id: 'q22',
    text: 'The first principle is that you must not fool yourself — and you are the easiest person to fool.',
    author: 'Richard P. Feynman',
    category: 'Learning',
  },
  {
    id: 'q23',
    text: 'Somewhere, something incredible is waiting to be known.',
    author: 'Carl Sagan',
    category: 'Innovation',
  },
  {
    id: 'q24',
    text: 'Do what you can, with what you have, where you are.',
    author: 'Theodore Roosevelt',
    category: 'Motivation',
  },
  {
    id: 'q25',
    text: 'It always seems impossible until it is done.',
    author: 'Nelson Mandela',
    category: 'Motivation',
  },
  {
    id: 'q26',
    text: 'Whether you think you can, or you think you cannot — you are right.',
    author: 'Henry Ford',
    category: 'Motivation',
  },
  {
    id: 'q27',
    text: 'The only person you are destined to become is the person you decide to be.',
    author: 'Ralph Waldo Emerson',
    category: 'Personal Growth',
  },
  {
    id: 'q28',
    text: 'Go confidently in the direction of your dreams. Live the life you have imagined.',
    author: 'Henry David Thoreau',
    category: 'Personal Growth',
  },
  {
    id: 'q29',
    text: 'Act as if what you do makes a difference. It does.',
    author: 'William James',
    category: 'Leadership',
  },
  {
    id: 'q30',
    text: 'A leader is one who knows the way, goes the way, and shows the way.',
    author: 'John C. Maxwell',
    category: 'Leadership',
  },
  {
    id: 'q31',
    text: 'Management is doing things right; leadership is doing the right things.',
    author: 'Peter F. Drucker',
    category: 'Leadership',
  },
  {
    id: 'q32',
    text: 'Success is not final, failure is not fatal: it is the courage to continue that counts.',
    author: 'Winston S. Churchill',
    category: 'Success',
  },
  {
    id: 'q33',
    text: 'The secret of getting ahead is getting started.',
    author: 'Mark Twain',
    category: 'Motivation',
  },
  {
    id: 'q34',
    text: 'Be so good they cannot ignore you.',
    author: 'Steve Martin',
    category: 'Success',
  },
  {
    id: 'q35',
    text: 'Make it work, make it right, make it fast.',
    author: 'Kent Beck',
    category: 'Technology & Engineering',
  },
  {
    id: 'q36',
    text: 'Any fool can write code that a computer can understand. Good programmers write code that humans can understand.',
    author: 'Martin Fowler',
    category: 'Technology & Engineering',
  },
  {
    id: 'q37',
    text: 'First, solve the problem. Then, write the code.',
    author: 'John Johnson',
    category: 'Technology & Engineering',
  },
  {
    id: 'q38',
    text: 'You cannot cross the sea merely by standing and staring at the water.',
    author: 'Rabindranath Tagore',
    category: 'Motivation',
  },
  {
    id: 'q39',
    text: 'Arise, awake, and stop not till the goal is reached.',
    author: 'Swami Vivekananda',
    category: 'Discipline',
  },
  {
    id: 'q40',
    text: 'You have to dream before your dreams can come true.',
    author: 'A. P. J. Abdul Kalam',
    category: 'Innovation',
  },
  {
    id: 'q41',
    text: 'Be the change that you wish to see in the world.',
    author: 'Mahatma Gandhi',
    category: 'Leadership',
  },
  {
    id: 'q42',
    text: 'You cannot use up creativity. The more you use, the more you have.',
    author: 'Maya Angelou',
    category: 'Creativity',
  },
  {
    id: 'q43',
    text: 'Absorb what is useful, discard what is not, add what is uniquely your own.',
    author: 'Bruce Lee',
    category: 'Personal Growth',
  },
  {
    id: 'q44',
    text: 'Knowing yourself is the beginning of all wisdom.',
    author: 'Aristotle',
    category: 'Personal Growth',
  },
  {
    id: 'q45',
    text: 'If you spend too much time thinking about a thing, you will never get it done.',
    author: 'Bruce Lee',
    category: 'Discipline',
  },
  {
    id: 'q46',
    text: 'I have not failed. I have just found 10,000 ways that will not work.',
    author: 'Thomas A. Edison',
    category: 'Success',
  },
  {
    id: 'q47',
    text: 'The best preparation for tomorrow is doing your best today.',
    author: 'H. Jackson Brown Jr.',
    category: 'Discipline',
  },
  {
    id: 'q48',
    text: 'Everything you can imagine is real.',
    author: 'Pablo Picasso',
    category: 'Creativity',
  },
];

const DAILY_QUOTE_STORAGE_KEY = 'dh_studio_daily_quote_v1';
const RECENT_HISTORY_LIMIT = 14;

interface StoredDailyQuoteState {
  dateKey: string;
  quoteId: string;
  recentIds: string[];
}

function hashDateKey(dateKey: string): number {
  let hash = 2166136261;
  for (let i = 0; i < dateKey.length; i++) {
    hash ^= dateKey.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash);
}

/**
 * Formats YYYY-MM-DD for a Date inside Asia/Kolkata so quote rollover happens at midnight IST.
 */
export function getKolkataDateKey(date: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);

  const y = parts.find((p) => p.type === 'year')?.value ?? '2027';
  const m = parts.find((p) => p.type === 'month')?.value ?? '01';
  const d = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${y}-${m}-${d}`;
}

export function getOrSelectDailyQuote(dateKey: string): DailyQuote {
  const byId = new Map(DAILY_QUOTES.map((q) => [q.id, q]));

  let stored: StoredDailyQuoteState | null = null;
  try {
    const raw = window.localStorage.getItem(DAILY_QUOTE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<StoredDailyQuoteState>;
      if (
        parsed &&
        typeof parsed.dateKey === 'string' &&
        typeof parsed.quoteId === 'string' &&
        Array.isArray(parsed.recentIds)
      ) {
        stored = {
          dateKey: parsed.dateKey,
          quoteId: parsed.quoteId,
          recentIds: parsed.recentIds.filter((id): id is string => typeof id === 'string'),
        };
      }
    }
  } catch {
    stored = null;
  }

  // Same calendar day: return the persisted quote consistently
  if (stored && stored.dateKey === dateKey) {
    const match = byId.get(stored.quoteId);
    if (match) return match;
  }

  // Day changed (or first visit): choose a deterministic quote avoiding recent repeats
  const recentSet = new Set(stored?.recentIds ?? []);
  const eligible = DAILY_QUOTES.filter((q) => !recentSet.has(q.id));
  const pool = eligible.length > 0 ? eligible : DAILY_QUOTES;
  const chosen = pool[hashDateKey(dateKey) % pool.length];

  const nextRecent = [
    chosen.id,
    ...(stored?.recentIds ?? []).filter((id) => id !== chosen.id),
  ].slice(0, RECENT_HISTORY_LIMIT);

  try {
    window.localStorage.setItem(
      DAILY_QUOTE_STORAGE_KEY,
      JSON.stringify({
        dateKey,
        quoteId: chosen.id,
        recentIds: nextRecent,
      } satisfies StoredDailyQuoteState)
    );
  } catch {
    // Ignore storage quota errors
  }

  return chosen;
}
