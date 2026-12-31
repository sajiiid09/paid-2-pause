import { formatNum } from '../i18n/translations.js';

// key: [English, বাংলা]
const S = {
  home: ['Home', 'হোম'], map: ['Map', 'ম্যাপ'], ask: ['Ask AI', 'AI গাইড'], plan: ['Plan', 'প্ল্যান'], saved: ['Saved', 'সেভ করা'],
  settings: ['Settings', 'সেটিংস'], back: ['Back', 'পেছনে'], close: ['Close', 'বন্ধ করুন'], cancel: ['Cancel', 'বাতিল'], done: ['Done', 'হয়ে গেছে'],
  retry: ['Try again', 'আবার চেষ্টা করুন'], next: ['Next', 'পরের ধাপ'], skip: ['Skip for now', 'এখন না'], save: ['Save', 'সেভ'], remove: ['Remove', 'সরান'], del: ['Delete', 'মুছুন'],
  savedOn: ['Saved', 'সেভ হয়েছে'], report: ['Report', 'রিপোর্ট'], share: ['Share', 'শেয়ার'], copied: ['Copied. Paste it anywhere.', 'কপি হয়েছে। যেকোনো জায়গায় পেস্ট করুন।'],
  offline: ['You are offline. Showing what was saved last time.', 'ইন্টারনেট নেই। আগের সেভ করা তথ্য দেখানো হচ্ছে।'],
  loadFail: ['Could not load places. Check your connection.', 'জায়গাগুলো আনা যায়নি। ইন্টারনেট দেখুন।'],
  needNet: ['This needs an internet connection.', 'এর জন্য ইন্টারনেট লাগবে।'],
  // onboarding
  obHello: ['Pause well, spend less.', 'কম খরচে ভালো সময়।'],
  obIntro: ['Find food, fun and free places in Dhaka that fit what you have today.', 'আজ হাতে যা আছে, তাতেই ঢাকায় খাওয়া, ঘোরা আর ফ্রি জায়গা খুঁজুন।'],
  obAge: ['I am 18 or older', 'আমার বয়স ১৮ বা তার বেশি'],
  obTerms: ['Continuing means you accept the', 'এগিয়ে গেলে আপনি মেনে নিচ্ছেন'], and: ['and', 'এবং'],
  obStart: ['Get started', 'শুরু করি'], obBudget: ['What do you usually spend?', 'সাধারণত কত খরচ করেন?'],
  obBudgetSub: ['Per person for one outing, transport included. You can change it any time.', 'একবার বের হলে জনপ্রতি, যাতায়াতসহ। পরে বদলাতে পারবেন।'],
  obArea: ['Where do you usually start from?', 'সাধারণত কোথা থেকে বের হন?'],
  obLoc: ['See what is near you', 'কাছের জায়গা দেখুন'],
  obLocSub: ['Paid2Pause can use your approximate location while the app is open, to work out distance and transport cost. It is never used in the background, and we do not store it.', 'অ্যাপ খোলা থাকা অবস্থায় Paid2Pause আপনার আনুমানিক অবস্থান ব্যবহার করে দূরত্ব আর যাতায়াত খরচ হিসাব করতে পারে। ব্যাকগ্রাউন্ডে কখনো ব্যবহার হয় না, আমরা জমাও রাখি না।'],
  obLocYes: ['Use approximate location', 'আনুমানিক অবস্থান ব্যবহার করুন'],
  locDenied: ['Location is off. Pick an area instead.', 'লোকেশন বন্ধ আছে। একটা এলাকা বেছে নিন।'],
  // home
  pocket: ['What is in your pocket?', 'পকেটে কত আছে?'], perPerson: ['per person', 'জনপ্রতি'], noLimit: ['Any budget', 'যেকোনো বাজেট'],
  people: ['People', 'কতজন'], from: ['Starting from', 'কোথা থেকে'], setStart: ['Set starting point', 'শুরুর জায়গা দিন'],
  fits: ['{n} places fit', '{n}টি জায়গা মেলে'], fitsT: ['{n} places fit, transport included', '{n}টি জায়গা মেলে, যাতায়াতসহ'], seeAll: ['See all', 'সব দেখুন'],
  askHint: ['Ask where to go…', 'কোথায় যাবেন, জিজ্ঞেস করুন…'], askTitle: ['Not sure? Ask the guide', 'ঠিক করতে পারছেন না? গাইডকে বলুন'],
  nearYou: ['Good picks near you', 'কাছের ভালো জায়গা'], goodPicks: ['Good picks for this budget', 'এই বাজেটের ভালো জায়গা'],
  freeTitle: ['Costs nothing to visit', 'ঘুরতে টাকা লাগে না'], campusTitle: ['Around your campus', 'ক্যাম্পাসের আশেপাশে'],
  noneFit: ['Nothing fits this budget yet. Slide it up a little, or try a free place.', 'এই বাজেটে কিছু মেলেনি। একটু বাড়ান, অথবা ফ্রি জায়গা দেখুন।'],
  // place picker
  startTitle: ['Starting point', 'শুরুর জায়গা'], useGps: ['Use my approximate location', 'আমার আনুমানিক অবস্থান'], finding: ['Finding you…', 'খোঁজা হচ্ছে…'], nearMe: ['Near me', 'আমার কাছে'],
  campuses: ['Campuses', 'ক্যাম্পাস'], areas: ['Areas', 'এলাকা'], clearStart: ['No starting point', 'শুরুর জায়গা বাদ দিন'],
  locOffNote: ['Location is switched off in Settings.', 'সেটিংসে লোকেশন বন্ধ করা আছে।'],
  // explore
  search: ['Search places, food, areas', 'জায়গা, খাবার, এলাকা খুঁজুন'], list: ['List', 'লিস্ট'], filters: ['Filters', 'ফিল্টার'], showN: ['Show {n} places', '{n}টি জায়গা দেখুন'],
  reset: ['Reset', 'রিসেট'], kind: ['Type', 'ধরন'], all: ['All', 'সব'], freeOnly: ['Free places only', 'শুধু ফ্রি জায়গা'], inOut: ['Setting', 'পরিবেশ'], indoor: ['Indoor', 'ভেতরে'], outdoor: ['Outdoor', 'বাইরে'],
  within: ['Distance', 'দূরত্ব'], anyDist: ['Any', 'যেকোনো'], sort: ['Sort by', 'সাজান'], sBest: ['Best match', 'সেরা মিল'], sCheap: ['Cheapest', 'কম খরচ'], sNear: ['Closest', 'কাছের'],
  noResults: ['No places match', 'কোনো জায়গা মেলেনি'], noResultsSub: ['Loosen a filter or raise the budget.', 'ফিল্টার কমান বা বাজেট বাড়ান।'],
  budget: ['Budget', 'বাজেট'], km: ['{n} km', '{n} কিমি'], free: ['Free', 'ফ্রি'], transport: ['Transport', 'যাতায়াত'], withRide: ['{n} with transport', 'যাতায়াতসহ {n}'],
  mapOffline: ['The map needs internet. The list still works.', 'ম্যাপের জন্য ইন্টারনেট লাগে। লিস্ট চলবে।'],
  // venue
  directions: ['Directions', 'দিকনির্দেশ'], addPlan: ['Add to plan', 'প্ল্যানে যোগ করুন'], added: ['Added to your plan', 'প্ল্যানে যোগ হয়েছে'], wrongInfo: ['Report wrong info', 'ভুল তথ্য জানান'],
  costTitle: ['What it will cost you', 'আপনার খরচ কত হবে'], atVenue: ['At the venue', 'জায়গায়'], ride: ['Getting there and back', 'যাওয়া-আসা'], totalEach: ['Total per person', 'জনপ্রতি মোট'], groupTotal: ['Group of {n}', '{n} জনের মোট'],
  estNote: ['Transport is an estimate. Check prices with the venue before you go.', 'যাতায়াত খরচ আনুমানিক। যাওয়ার আগে দাম জেনে নিন।'], lastChecked: ['Price checked {d}', 'দাম দেখা হয়েছে {d}'],
  menu: ['Menu', 'মেনু'], activities: ['Activities', 'অ্যাক্টিভিটি'], offers: ['Offers', 'অফার'], hours: ['Hours', 'সময়সূচি'], showAll: ['Show all {n}', 'সব {n}টি দেখুন'], address: ['Address', 'ঠিকানা'], website: ['Website', 'ওয়েবসাইট'], call: ['Call', 'কল করুন'], nearby: ['Close by', 'কাছাকাছি'],
  priceUnknown: ['Price not known', 'দাম জানা নেই'], startsAt: ['Starts at', 'শুরু'],
  reviews: ['What people spent', 'অন্যরা কত খরচ করেছেন'], noReviews: ['No reports yet. Share what you spent.', 'এখনো কেউ লেখেননি। আপনার খরচ জানান।'], avg: ['{n} average', 'গড়ে {n}'],
  writeReview: ['Share what you spent', 'আপনার খরচ জানান'], firstName: ['First name', 'প্রথম নাম'], spentEach: ['Spent per person (৳)', 'জনপ্রতি খরচ (৳)'], note: ['Short note (optional)', 'ছোট মন্তব্য (ঐচ্ছিক)'], rating: ['Rating (optional)', 'রেটিং (ঐচ্ছিক)'],
  agreeRules: ['I accept the terms and review rules', 'আমি শর্ত ও রিভিউয়ের নিয়ম মেনে নিচ্ছি'], readRules: ['Read them', 'পড়ুন'], post: ['Post', 'পোস্ট করুন'], posting: ['Posting…', 'পোস্ট হচ্ছে…'],
  posted: ['Thanks. Your report is live.', 'ধন্যবাদ। আপনার তথ্য দেখানো হচ্ছে।'], pending: ['Thanks. It will appear after a quick check.', 'ধন্যবাদ। যাচাইয়ের পর দেখানো হবে।'],
  oneName: ['Enter one first name, without spaces.', 'শুধু প্রথম নাম লিখুন, ফাঁকা ছাড়া।'], badSpend: ['Enter an amount from 0 to 100,000.', '০ থেকে ১,০০,০০০ এর মধ্যে লিখুন।'],
  block: ['Block author', 'লেখককে ব্লক করুন'], blockedToast: ['Blocked. Their reviews are hidden.', 'ব্লক হয়েছে। তাঁর রিভিউ আর দেখাবে না।'], yours: ['You', 'আপনি'], deleted: ['Deleted', 'মুছে ফেলা হয়েছে'],
  // report
  reportWhy: ['What is wrong?', 'সমস্যা কী?'], details: ['Details (optional)', 'বিস্তারিত (ঐচ্ছিক)'], send: ['Send', 'পাঠান'], sendReport: ['Send report', 'রিপোর্ট পাঠান'], reported: ['Report sent. Thank you.', 'রিপোর্ট পাঠানো হয়েছে। ধন্যবাদ।'],
  reportAiNote: ['This sends us your question and this answer.', 'আপনার প্রশ্ন আর এই উত্তর আমাদের কাছে যাবে।'],
  r_offensive: ['Offensive or abusive', 'আপত্তিকর বা গালিগালাজ'], r_hate: ['Hate or harassment', 'ঘৃণা বা হয়রানি'], r_sexual: ['Sexual content', 'যৌন বিষয়বস্তু'], r_dangerous: ['Dangerous or illegal', 'বিপজ্জনক বা অবৈধ'], r_spam: ['Spam or fake', 'স্প্যাম বা ভুয়া'], r_privacy: ['Shares private information', 'ব্যক্তিগত তথ্য আছে'], r_wrong_info: ['Wrong information', 'ভুল তথ্য'], r_wrong_price: ['Wrong price', 'দাম ভুল'], r_closed: ['Closed or moved', 'বন্ধ বা সরে গেছে'], r_other: ['Something else', 'অন্য কিছু'],
  // ask
  aiConsentTitle: ['Before you ask', 'জিজ্ঞেস করার আগে'],
  aiConsent: ['With AI on, your message, area, budget and group size go to Google Gemini. Google may use them to improve its products, and people at Google may read them. Your exact location is never sent. Please do not type personal or sensitive details.', 'AI চালু থাকলে আপনার বার্তা, এলাকা, বাজেট আর কতজন, তা Google Gemini-তে যায়। Google এগুলো তাদের সেবা উন্নত করতে ব্যবহার করতে পারে, আর Google-এর কর্মীরা পড়তে পারেন। আপনার সঠিক অবস্থান কখনো পাঠানো হয় না। ব্যক্তিগত বা গোপন কিছু লিখবেন না।'],
  aiYes: ['Turn on AI', 'AI চালু করুন'], aiNo: ['Continue without AI', 'AI ছাড়া চালান'],
  askHello: ['Tell me your budget, area or mood.', 'বাজেট, এলাকা বা মুড বলুন।'], askHelloSub: ['I only suggest places in our Dhaka list, with prices we have on record.', 'আমি শুধু আমাদের ঢাকার তালিকা থেকে, জানা দামসহ জায়গা বলি।'],
  q1: ['Lunch for two under ৳600', 'দুজনের লাঞ্চ, ৬০০ টাকার মধ্যে'], q2: ['Free place to sit and talk', 'বসে গল্প করার ফ্রি জায়গা'], q3: ['Something fun for 5 friends, ৳500 each', '৫ বন্ধু মিলে মজার কিছু, জনপ্রতি ৫০০ টাকা'], q4: ['Quiet café to study', 'পড়ার জন্য নিরিবিলি ক্যাফে'],
  thinking: ['Checking places and prices…', 'জায়গা আর দাম দেখছি…'], aiLabel: ['AI answer. Check before you go.', 'AI-এর উত্তর। যাওয়ার আগে যাচাই করুন।'], plainLabel: ['From our list, without AI', 'আমাদের তালিকা থেকে, AI ছাড়া'],
  understood: ['I looked for:', 'যা খুঁজেছি:'], newChat: ['New chat', 'নতুন চ্যাট'], askFail: ['The guide could not answer.', 'গাইড উত্তর দিতে পারেনি।'], message: ['Your message', 'আপনার বার্তা'],
  // plan
  outing: ['Outing', 'আউটিং'], split: ['Split a bill', 'বিল ভাগ'], planEmpty: ['Where first?', 'প্রথমে কোথায়?'], planEmptySub: ['Add up to five stops and see the full cost for everyone.', 'পাঁচটি পর্যন্ত জায়গা যোগ করুন, সবার মোট খরচ দেখুন।'],
  addStop: ['Add a stop', 'জায়গা যোগ করুন'], pickPlace: ['Choose a place', 'জায়গা বাছুন'], yourPrice: ['Your price per person', 'আপনার হিসাবে জনপ্রতি'], returnTrip: ['Include the trip home', 'ফেরার খরচ ধরুন'],
  left: ['{n} left per person', 'জনপ্রতি {n} বাঁচবে'], over: ['{n} over budget per person', 'জনপ্রতি {n} বেশি'], savePlan: ['Save plan', 'প্ল্যান সেভ করুন'], planSaved: ['Plan saved', 'প্ল্যান সেভ হয়েছে'], clear: ['Clear', 'মুছুন'],
  up: ['Move up', 'ওপরে নিন'], fiveMax: ['A plan can have five stops.', 'এক প্ল্যানে পাঁচটি জায়গা রাখা যায়।'], roadKm: ['about {n} km on the road', 'রাস্তায় প্রায় {n} কিমি'], needStart: ['Set a starting point to count the first ride.', 'প্রথম যাত্রার খরচ ধরতে শুরুর জায়গা দিন।'],
  billTotal: ['Bill total (৳)', 'মোট বিল (৳)'], vat: ['VAT not in the bill (%)', 'বিলের বাইরে ভ্যাট (%)'], tip: ['Tip (৳)', 'বকশিশ (৳)'], eachPays: ['Each person pays', 'প্রত্যেকে দেবেন'], roundedUp: ['Rounded up to a whole taka.', 'পুরো টাকায় ওপরের দিকে ধরা।'],
  planName: ['Outing plan', 'আউটিং প্ল্যান'],
  // saved
  places: ['Places', 'জায়গা'], plans: ['Plans', 'প্ল্যান'], chats: ['Chats', 'চ্যাট'], sPlaces: ['Places you save show up here', 'সেভ করা জায়গা এখানে থাকবে'], sPlans: ['Plans you save show up here', 'সেভ করা প্ল্যান এখানে থাকবে'], sChats: ['Your chats with the guide show up here', 'গাইডের সঙ্গে চ্যাট এখানে থাকবে'], onDevice: ['Kept on this device only.', 'শুধু এই ডিভাইসে থাকে।'], browse: ['Browse places', 'জায়গা দেখুন'],
  // settings
  look: ['Look and language', 'ভাষা ও চেহারা'], language: ['Language', 'ভাষা'], theme: ['Theme', 'থিম'], tAuto: ['Auto', 'অটো'], tLight: ['Light', 'লাইট'], tDark: ['Dark', 'ডার্ক'], textSize: ['Text size', 'লেখার আকার'], normal: ['Normal', 'সাধারণ'], large: ['Large', 'বড়'], larger: ['Larger', 'আরও বড়'],
  outingPrefs: ['Your usual outing', 'আপনার সাধারণ আউটিং'], usualBudget: ['Usual budget', 'সাধারণ বাজেট'], usualGroup: ['Usual group', 'সাধারণত কতজন'], interests: ['Interests', 'পছন্দ'],
  locAi: ['Location and AI', 'লোকেশন ও AI'], locSwitch: ['Approximate location', 'আনুমানিক অবস্থান'], locSwitchSub: ['Used only while the app is open', 'শুধু অ্যাপ খোলা থাকলে'], aiSwitch: ['AI answers', 'AI উত্তর'], aiSwitchSub: ['Uses Google Gemini. Off: answers come from our list only.', 'Google Gemini ব্যবহার করে। বন্ধ থাকলে শুধু আমাদের তালিকা থেকে উত্তর।'], replyLen: ['Answer length', 'উত্তরের দৈর্ঘ্য'], short: ['Short', 'ছোট'], detailed: ['Detailed', 'বিস্তারিত'],
  dataPrivacy: ['Data and privacy', 'তথ্য ও গোপনীয়তা'], blockedAuthors: ['Blocked authors', 'ব্লক করা লেখক'], unblock: ['Unblock', 'আনব্লক'], noBlocked: ['You have not blocked anyone.', 'কাউকে ব্লক করেননি।'], clearChats: ['Clear chats', 'চ্যাট মুছুন'], clearData: ['Clear all data', 'সব তথ্য মুছুন'], clearDataAsk: ['This erases your settings, saved places, plans and chats from this device. Reviews you posted stay online, and you will not be able to delete them from here afterwards.', 'এই ডিভাইস থেকে সেটিংস, সেভ করা জায়গা, প্ল্যান আর চ্যাট মুছে যাবে। পোস্ট করা রিভিউ অনলাইনে থাকবে, আর পরে এখান থেকে সেগুলো মোছা যাবে না।'], clearChatsAsk: ['Delete all chats from this device?', 'এই ডিভাইসের সব চ্যাট মুছবেন?'], cleared: ['Cleared', 'মুছে ফেলা হয়েছে'],
  about: ['About', 'অ্যাপ সম্পর্কে'], privacy: ['Privacy policy', 'গোপনীয়তা নীতি'], terms: ['Terms of use', 'ব্যবহারের শর্ত'], support: ['Support', 'সহায়তা'], version: ['Version', 'ভার্সন'], credit: ['Research, concept, data and curation by Mastuba Tabassum Sijdah', 'গবেষণা, ভাবনা, তথ্য ও বাছাই: মাস্তুবা তাবাসসুম সিজদাহ'],
};

const MODES = {
  walk: ['Walk', 'হেঁটে'], bus_metro: ['Metro or bus', 'মেট্রো বা বাস'], rickshaw: ['Rickshaw', 'রিকশা'], two_wheeler: ['Moto ride', 'বাইক রাইড'], cng: ['CNG', 'সিএনজি'], car: ['Car', 'গাড়ি'],
};
export const MODE_IDS = Object.keys(MODES);

export function translator(lang) {
  const i = lang === 'bn' ? 1 : 0;
  const t = (key, vars) => {
    let text = S[key]?.[i] ?? key;
    for (const [k, v] of Object.entries(vars || {})) {
      text = text.replace(`{${k}}`, typeof v === 'number' ? formatNum(v, lang) : v);
    }
    return text;
  };
  t.mode = (id) => MODES[id]?.[i] ?? id;
  return t;
}
