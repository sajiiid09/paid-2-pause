const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

export function toBnDigits(input) {
  return String(input).replace(/\d/g, (d) => BN_DIGITS[Number(d)]);
}

export function formatNum(num, lang = 'en') {
  if (num === null || num === undefined || Number.isNaN(Number(num))) return '';
  const formatted = Number(num).toLocaleString('en-IN');
  return lang === 'bn' ? toBnDigits(formatted) : formatted;
}

export function formatTaka(amount, lang = 'en') {
  if (amount === null || amount === undefined || Number.isNaN(Number(amount))) return '';
  return `৳${formatNum(Math.round(Number(amount)), lang)}`;
}

const AREA_BN = {
  'Gulshan 1': 'গুলশান ১',
  'Gulshan 2': 'গুলশান ২',
  Banani: 'বনানী',
  Baridhara: 'বারিধারা',
  'Bashundhara R/A': 'বসুন্ধরা আবাসিক',
  Kuril: 'কুড়িল',
  Badda: 'বাড্ডা',
  'Merul Badda': 'মেরুল বাড্ডা',
  Aftabnagar: 'আফতাবনগর',
  Rampura: 'রামপুরা',
  Mohakhali: 'মহাখালী',
  Tejgaon: 'তেজগাঁও',
  Uttara: 'উত্তরা',
  Diabari: 'দিয়াবাড়ি',
  'Airport / Kurmitola': 'এয়ারপোর্ট / কুর্মিটোলা',
  Nikunja: 'নিকুঞ্জ',
  Khilkhet: 'খিলক্ষেত',
  'Madani Avenue': 'মাদানী এভিনিউ',
  'United City': 'ইউনাইটেড সিটি',
  'Satarkul / Vatara': 'সাতারকুল / ভাটারা',
  Dhanmondi: 'ধানমন্ডি',
  Shahbagh: 'শাহবাগ',
  Farmgate: 'ফার্মগেট',
  Panthapath: 'পান্থপথ',
  'Kawran Bazar': 'কারওয়ান বাজার',
  Hatirjheel: 'হাতিরঝিল',
  Malibagh: 'মালিবাগ',
  Moghbazar: 'মগবাজার',
  'Baily Road': 'বেইলি রোড',
  Segunbagicha: 'সেগুনবাগিচা',
  Ramna: 'রমনা',
  'New Market': 'নিউ মার্কেট',
  Nilkhet: 'নীলক্ষেত',
  'Bijoy Sarani': 'বিজয় সরণি',
  Agargaon: 'আগারগাঁও',
  Mirpur: 'মিরপুর',
  'Pallabi / Mirpur 12': 'পল্লবী / মিরপুর ১২',
  Mohammadpur: 'মোহাম্মদপুর',
  Lalmatia: 'লালমাটিয়া',
  Banasree: 'বনশ্রী',
  Khilgaon: 'খিলগাঁও',
  Wari: 'ওয়ারী',
  'Old Dhaka': 'পুরান ঢাকা',
  Motijheel: 'মতিঝিল',
  Paltan: 'পল্টন',
};

export function translateArea(name, lang = 'en') {
  if (!name || lang !== 'bn') return name || '';
  return AREA_BN[name] || name;
}

const CAT_LABELS = {
  en: {
    all: 'All',
    food: 'Food & Cafe',
    gaming: 'Gaming',
    sports: 'Sports & Turf',
    creative: 'Museums & Art',
    outdoor: 'Parks & Open',
    events: 'Events',
  },
  bn: {
    all: 'সব',
    food: 'খাবার ও ক্যাফে',
    gaming: 'গেমিং',
    sports: 'খেলাধুলা ও টার্ফ',
    creative: 'জাদুঘর ও শিল্প',
    outdoor: 'পার্ক ও খোলা জায়গা',
    events: 'ইভেন্ট',
  },
};

export function translateCategory(cat, lang = 'en') {
  const dict = CAT_LABELS[lang] || CAT_LABELS.en;
  return dict[cat] || cat;
}

export function translatePriceHeadline(venue, lang = 'en') {
  if (!venue) return '';
  if (venue.is_genuinely_free && venue.price_status === 'FREE') {
    return lang === 'bn' ? 'ফ্রি প্রবেশ (৳০)' : 'Free entry (৳0)';
  }
  if (
    (venue.price_status === 'VERIFIED' || venue.price_status === 'PUBLISHED') &&
    venue.computed_min_spend_bdt !== null &&
    venue.computed_min_spend_bdt !== undefined
  ) {
    return lang === 'bn'
      ? `${formatTaka(venue.computed_min_spend_bdt, 'bn')} থেকে শুরু`
      : `From ${formatTaka(venue.computed_min_spend_bdt, 'en')}`;
  }
  if (venue.entry_fee_bdt === 0 && !venue.is_genuinely_free && venue.indicative_min_bdt === null) {
    return lang === 'bn' ? 'প্রবেশ ফ্রি, ভেতরে খরচ আলাদা' : 'Free entry, paid outlets';
  }
  if (venue.indicative_min_bdt !== null && venue.indicative_min_bdt !== undefined) {
    if (venue.indicative_max_bdt && venue.indicative_max_bdt > venue.indicative_min_bdt) {
      return lang === 'bn'
        ? `আনুমানিক ${formatTaka(venue.indicative_min_bdt, 'bn')} থেকে ${formatTaka(venue.indicative_max_bdt, 'bn')}`
        : `About ${formatTaka(venue.indicative_min_bdt, 'en')} to ${formatTaka(venue.indicative_max_bdt, 'en')}`;
    }
    return lang === 'bn'
      ? `আনুমানিক ${formatTaka(venue.indicative_min_bdt, 'bn')}`
      : `About ${formatTaka(venue.indicative_min_bdt, 'en')}`;
  }
  return lang === 'bn' ? 'দাম যাচাই হয়নি' : 'Price unverified';
}

export const UI_STRINGS = {
  en: {
    brandName: 'Paid 2 Pause',
    creditPrefix: 'Research, concept, data & curation by',
    creditName: 'Mastuba Tabassum Sijdah',
    navMap: 'Map',
    navList: 'Browse',
    navCalc: 'Split Bill',
    navPlan: 'Planner',
    navCampus: 'Campus',
    navFree: 'Free',
    setStart: 'Start location',
    onboardingTitle: 'Where to next?',
    onboardingSub: 'Set your budget and explore Dhaka on the map.',
    stepWhere: '1. Starting from',
    useGps: 'My GPS',
    detectingGps: 'Locating...',
    moreAreas: 'Pick area',
    stepBudget: '2. Budget per person',
    anyBudget: 'Any budget',
    freeOnly: 'Free (৳0)',
    stepVibe: '3. Category',
    showOnMap: 'Explore map',
    skipToMap: 'Skip',
    setupBtn: 'Quick setup',
    downloadApk: 'Download APK',
    searchPlaceholder: 'Search place or area...',
    placesCount: 'places',
    includeUnverified: 'Show unverified',
    details: 'Details',
    directions: 'Map route',
    perPerson: '/ person',
    groupTotal: 'Group total',
    friends: 'People',
    budgetCap: 'Budget / person',
    pickVenue: 'Choose venue',
    customOnly: 'Custom items only',
    activitiesAndFood: 'Select items',
    addExtra: 'Add custom item',
    itemName: 'Item name',
    priceBdt: 'Price (৳)',
    splitGroup: 'Split across group',
    perPersonUnit: 'Per person',
    optionalItem: 'Optional',
    addBtn: 'Add',
    transport: 'Round-trip ride',
    oneWayKm: 'One-way km',
    overrideFare: 'Custom ৳/person',
    costSummary: 'Per-person total',
    directCharges: 'Individual items',
    sharedCharges: 'Shared slots & ride',
    optionalCharges: 'Optional extras',
    withinBudgetMsg: 'left per person',
    overBudgetMsg: 'over budget per person',
    backToMap: 'Back to map',
    entryCharge: 'Entry ticket',
    freeEntry: 'Free (৳0)',
    noEntryFee: 'None',
    menuTitle: 'Menu',
    activitiesTitle: 'Activities & tickets',
    noPricesNote: 'Menu prices not verified yet.',
    routeTitle: 'Travel estimate',
    pickStartBtn: 'Set start point',
    distance: 'Distance',
    travelTime: 'Est. time',
    roundTripEst: 'Round-trip / person',
    nearbyTitle: 'Nearby',
    addStop: 'Add stop',
    returnTrip: 'Include return ride',
    verifiedSub: 'Official / free items',
    estimatedSub: 'Estimated items & ride',
    campusTitle: 'Campus hangouts',
    useCampusStart: 'Set as my start',
    radiusLabel: 'Radius',
    freePageTitle: 'Free places in Dhaka',
    freePageSub: 'Parks, lakes, walkways, and open reading rooms with ৳0 entry.',
    locModalTitle: 'Choose starting point',
    locPrivacyShort: 'One-time browser GPS check. Never tracked or saved.',
    clearLocation: 'Clear location',
    campusesLabel: 'Universities',
    areasLabel: 'Neighborhoods',
    sortBest: 'Best match',
    sortCheap: 'Cheapest',
    sortClose: 'Closest',
    sortVerified: 'Verified first',
    resetFilters: 'Reset',
    noMatches: 'No places matched. Try raising your budget or enabling unverified places.',
    statusVerified: 'Verified',
    statusPublished: 'Official',
    statusFree: 'Free',
    statusEstimated: 'Estimate',
    statusUnknown: 'Unverified',
  },
  bn: {
    brandName: 'পেইড টু পজ',
    creditPrefix: 'গবেষণা, ধারণা, ডেটা ও কিউরেশন:',
    creditName: 'মাস্তুবা তাবাসসুম সিজদাহ',
    navMap: 'ম্যাপ',
    navList: 'তালিকা',
    navCalc: 'বিল হিসাব',
    navPlan: 'প্ল্যানার',
    navCampus: 'ক্যাম্পাস',
    navFree: 'ফ্রি জায়গা',
    setStart: 'শুরুর স্থান',
    onboardingTitle: 'কোথায় ঘুরতে যাবেন?',
    onboardingSub: 'বাজেট বেছে নিন আর ম্যাপে ঢাকার জায়গা দেখুন।',
    stepWhere: '১. কোথা থেকে যাবেন',
    useGps: 'আমার লোকেশন',
    detectingGps: 'খোঁজা হচ্ছে...',
    moreAreas: 'এলাকা বাছুন',
    stepBudget: '২. জনপ্রতি বাজেট',
    anyBudget: 'যেকোনো বাজেট',
    freeOnly: 'ফ্রি (৳০)',
    stepVibe: '৩. ধরন',
    showOnMap: 'ম্যাপে দেখুন',
    skipToMap: 'স্কিপ',
    setupBtn: 'বাজেট সেটআপ',
    downloadApk: 'APK ডাউনলোড',
    searchPlaceholder: 'জায়গা বা এলাকা খুঁজুন...',
    placesCount: 'টি জায়গা',
    includeUnverified: 'অযাচাইকৃত সহ',
    details: 'বিস্তারিত',
    directions: 'ডিরেকশন',
    perPerson: '/ জন',
    groupTotal: 'মোট গ্রুপ খরচ',
    friends: 'জনসংখ্যা',
    budgetCap: 'জনপ্রতি বাজেট',
    pickVenue: 'জায়গা বাছুন',
    customOnly: 'নিজের মতো হিসাব',
    activitiesAndFood: 'আইটেম বাছুন',
    addExtra: 'অতিরিক্ত খরচ যোগ করুন',
    itemName: 'আইটেমের নাম',
    priceBdt: 'দাম (৳)',
    splitGroup: 'গ্রুপে ভাগ হবে',
    perPersonUnit: 'জনপ্রতি',
    optionalItem: 'ঐচ্ছিক',
    addBtn: 'যোগ করুন',
    transport: 'যাতায়াত (আসা-যাওয়া)',
    oneWayKm: 'দূরত্ব (কি.মি.)',
    overrideFare: 'নিজের ভাড়া ৳/জন',
    costSummary: 'জনপ্রতি মোট খরচ',
    directCharges: 'জনপ্রতি আইটেম',
    sharedCharges: 'শেয়ার্ড স্লট ও গাড়ি',
    optionalCharges: 'ঐচ্ছিক খরচ',
    withinBudgetMsg: 'জনপ্রতি বাকি থাকবে',
    overBudgetMsg: 'জনপ্রতি বাজেটের বেশি',
    backToMap: 'ম্যাপে ফিরুন',
    entryCharge: 'প্রবেশ টিকেট',
    freeEntry: 'ফ্রি (৳০)',
    noEntryFee: 'নেই',
    menuTitle: 'মেনু',
    activitiesTitle: 'অ্যাক্টিভিটি ও টিকেট',
    noPricesNote: 'এই জায়গার মেনুর দাম এখনো যাচাই করা হয়নি।',
    routeTitle: 'যাতায়াত হিসাব',
    pickStartBtn: 'শুরুর স্থান দিন',
    distance: 'দূরত্ব',
    travelTime: 'আনুমানিক সময়',
    roundTripEst: 'আসা-যাওয়া / জন',
    nearbyTitle: 'কাছাকাছি জায়গা',
    addStop: 'গন্তব্য যোগ করুন',
    returnTrip: 'ফেরার ভাড়া সহ',
    verifiedSub: 'অফিশিয়াল / ফ্রি খরচ',
    estimatedSub: 'আনুমানিক ও যাতায়াত খরচ',
    campusTitle: 'ক্যাম্পাস আড্ডা',
    useCampusStart: 'এখান থেকে শুরু করুন',
    radiusLabel: 'দূরত্ব সীমা',
    freePageTitle: 'ঢাকায় ফ্রি ঘোরার জায়গা',
    freePageSub: 'পার্ক, লেক, হাঁটার পথ এবং উন্মুক্ত বই পড়ার জায়গা (প্রবেশ ৳০)।',
    locModalTitle: 'শুরুর স্থান বেছে নিন',
    locPrivacyShort: 'শুধু দূরত্ব মাপতে একবার লোকেশন নেওয়া হয়। কোথাও সেভ করা হয় না।',
    clearLocation: 'লোকেশন মুছুন',
    campusesLabel: 'বিশ্ববিদ্যালয় ক্যাম্পাস',
    areasLabel: 'ঢাকার এলাকা',
    sortBest: 'সেরা মিল',
    sortCheap: 'কম দাম আগে',
    sortClose: 'কাছের জায়গা আগে',
    sortVerified: 'যাচাইকৃত আগে',
    resetFilters: 'রিসেট',
    noMatches: 'কোনো জায়গা পাওয়া যায়নি। বাজেট বাড়িয়ে দেখুন।',
    statusVerified: 'যাচাইকৃত',
    statusPublished: 'অফিশিয়াল',
    statusFree: 'ফ্রি',
    statusEstimated: 'আনুমানিক',
    statusUnknown: 'অযাচাইকৃত',
  },
};
