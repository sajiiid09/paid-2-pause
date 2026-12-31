import { AREA_BN } from '../../../shared/areaNames.js';

const BN_DIGITS = '০১২৩৪৫৬৭৮৯';

export function normalizeMessage(text) {
  return String(text || '')
    .replace(/[০-৯]/g, (d) => String(BN_DIGITS.indexOf(d)))
    .replace(/(\d),(?=\d{2,3}\b)/g, '$1')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

const NUM = '(\\d+(?:\\.\\d+)?)\\s*(k\\b|hajar|hazar|thousand|হাজার|sho\\b|শ\\b|শো|শত)?';
const CURRENCY = '(?:৳|tk\\.?|taka|takay|takar|bdt|টাকা\\S*|টাকায়)';
const BUDGET_PATTERNS = [
  new RegExp(`${NUM}\\s*${CURRENCY}`, 'g'),
  new RegExp(`${CURRENCY}\\s*${NUM}`, 'g'),
  new RegExp(`(?:under|below|within|max|maximum|upto|up to|less than|budget(?: is| of| holo| hocche)?|বাজেট)\\s*:?\\s*${NUM}(?!\\s*(?:km|min|people|person|friends|জন|jon))`, 'g'),
  /(\d+(?:\.\d+)?)\s*(k|hajar|hazar|হাজার)(?![\p{L}\p{M}])/gu,
];

function toAmount(num, unit) {
  const n = Number(num);
  if (!unit) return n;
  return /sho|শ/.test(unit) ? n * 100 : n * 1000;
}

const GROUP_PATTERN = /(\d{1,2})\s*(?:of us|people|persons?|ppl|friends?|members?|jon\b|jone|জন|বন্ধু)/;
const PAIR_WORDS = /\b(date|couple|girlfriend|boyfriend|gf|bf|wife|husband|two of us)\b|ডেট|প্রেমিক|দুজন|দুইজন/;
const SOLO_WORDS = /\b(alone|solo|by myself|just me|eka)\b|একা/;
const TOTAL_WORDS = /\b(total|altogether|in all|for all of us|mot|shob mile|sob mile)\b|মোট|সব মিলিয়ে|সবাই মিলে/;
const EACH_WORDS = /\b(each|per person|per head|a head|pp|apiece|jonprot[iy]|protijon)\b|জনপ্রতি|প্রতিজন|প্রত্যেকে|মাথাপিছু/;
const COUNT_WORDS = { two: 2, three: 3, four: 4, five: 5, six: 6 };
// "Lunch for two under 600" and "দুজনের লাঞ্চ" price the whole group unless the message says "each".
const FOR_GROUP = /\bfor (?:the )?(two|three|four|five|six|[2-9]|1\d)\b(?!\s*(?:tk|taka|bdt|k\b|hours?|hrs?|days?|km|min))|(?:দুই?|তিন|চার|পাঁচ|\d{1,2})\s*জনের/;
const FREE_WORDS = /\b(free|no money|without money|broke|zero budget|binamulle)\b|ফ্রি|বিনামূল্যে|বিনা পয়সা|টাকা নেই|টাকা ছাড়া/;

const CATEGORY_WORDS = [
  ['food', /\b(food|eat|eating|lunch|dinner|breakfast|brunch|snacks?|burger|pizza|kacchi|biriyani|biryani|cafe|coffee|restaurant|dessert|cake|steak|sushi|khabar|khabo|khete|khaite|adda|buffet|chinese|thai)\b|খাব|খেতে|খাওয়া|কাচ্চি|বিরিয়ানি|কফি|ক্যাফে|রেস্টুরেন্ট|বার্গার|পিজ্জা|লাঞ্চ|ডিনার|নাস্তা/],
  ['gaming', /\b(gam(?:e|es|ing)|bowling|arcade|laser tag|vr|ps5|billiards?|snooker|karting|trampoline|cinema|movie|khelbo)\b|গেম|বোলিং|সিনেমা|মুভি|বিলিয়ার্ড/],
  ['sports', /\b(sports?|turf|football|cricket|badminton|futsal|swimming|gym|climbing)\b|টার্ফ|ফুটবল|ক্রিকেট|খেলা|ব্যাডমিন্টন/],
  ['creative', /\b(museum|art|pottery|gallery|painting|craft|exhibition|planetarium|library|books?)\b|জাদুঘর|মিউজিয়াম|শিল্প|বই|প্রদর্শনী/],
  ['outdoor', /\b(park|lake|walk|walking|nature|garden|outdoor|outside|open air|riverside|ghurte|sunset|picnic)\b|পার্ক|লেক|হাঁট|প্রকৃতি|বাগান|ঘুরতে|খোলা/],
];

const AREA_ALIASES = {
  Dhanmondi: ['dhanmandi', 'dhanmondhi'],
  'Bashundhara R/A': ['bashundhara', 'bosundhora', 'basundhara', 'বসুন্ধরা'],
  'Old Dhaka': ['puran dhaka', 'puran dhaka', 'old town'],
  Mohakhali: ['mohakhali', 'mohakali'],
  Shahbagh: ['shahbag', 'tsc', 'টিএসসি', 'শাহবাগ'],
  'Pallabi / Mirpur 12': ['pallabi', 'mirpur 12', 'পল্লবী'],
  Diabari: ['diabari', 'diyabari', 'দিয়াবাড়ি'],
  Kuril: ['jamuna future park', 'kuril'],
};

const isWordAt = (text, needle) => {
  const i = text.indexOf(needle);
  if (i < 0) return false;
  // Latin names must start on a word boundary; Banglish and Bangla add suffixes ("banani te", "বনানীতে").
  return i === 0 || !/[a-z]/.test(text[i - 1]) || !/[a-z]/.test(needle[0]);
};

function findPlace(text, areas, campuses) {
  let best = null;
  const consider = (needle, place) => {
    const n = needle.toLowerCase().trim();
    if (n.length < 3 && !/^(du)$/.test(n)) return;
    if (!isWordAt(text, n)) return;
    if (n.length <= 4 && !new RegExp(`(^|[^a-z])${n}([^a-z]|$)`).test(text)) return;
    if (!best || n.length > best.len) best = { ...place, len: n.length };
  };
  for (const a of areas) {
    const place = { label: a.name, lat: a.center_lat, lng: a.center_lng };
    const base = a.name.replace(/\s+\d+$/, '');
    for (const n of [a.name, ...a.name.split('/'), base, AREA_BN[a.name] || a.name, ...(AREA_ALIASES[a.name] || [])]) {
      consider(n, place);
    }
    if (AREA_BN[a.name]) consider(AREA_BN[a.name].replace(/\s*[০-৯0-9]+$/, ''), place);
  }
  for (const c of campuses) {
    const place = { label: c.short_name, lat: c.latitude, lng: c.longitude };
    consider(c.short_name, place);
    consider(c.full_name.replace(/\s*\(.*\)/, ''), place);
  }
  if (/\bbrac(u| university| uni)\b/.test(text)) {
    const c = campuses.find((x) => x.slug === 'brac-university');
    if (c) return { label: c.short_name, lat: c.latitude, lng: c.longitude };
  }
  if (!best) return null;
  return { label: best.label, lat: best.lat, lng: best.lng };
}

/** Reads budget (per person), group size, place, category and "free" from a message in English, বাংলা or Banglish. */
export function parseIntent(message, { areas = [], campuses = [] } = {}) {
  const text = normalizeMessage(message);

  let budget = null;
  for (const pattern of BUDGET_PATTERNS) {
    const amounts = [...text.matchAll(pattern)].map((m) => toAmount(m[1], m[2])).filter((n) => n >= 20 && n <= 200000);
    if (amounts.length) {
      budget = Math.max(...amounts);
      break;
    }
  }

  let group = null;
  const g = text.match(GROUP_PATTERN);
  if (g) {
    group = Number(g[1]) + (/friend|বন্ধু/.test(g[0]) && /\b(with|me and|my)\b/.test(text) ? 1 : 0);
  } else if (PAIR_WORDS.test(text)) group = 2;
  else if (SOLO_WORDS.test(text)) group = 1;
  const forGroup = text.match(FOR_GROUP);
  if (group === null && forGroup?.[1]) group = COUNT_WORDS[forGroup[1]] || Number(forGroup[1]);
  if (group !== null) group = Math.min(30, Math.max(1, group));

  return {
    budget,
    isTotal: !EACH_WORDS.test(text) && (TOTAL_WORDS.test(text) || Boolean(forGroup)),
    group,
    place: findPlace(text, areas, campuses),
    free: budget === null && FREE_WORDS.test(text),
    categories: CATEGORY_WORDS.filter(([, re]) => re.test(text)).map(([key]) => key),
  };
}
