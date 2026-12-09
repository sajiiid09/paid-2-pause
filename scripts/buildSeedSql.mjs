import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  CSV_TEMPLATES,
  parseCsv,
  serializeCsv,
  normalizePriceStatus,
} from '../shared/csvSchemas.js';
import { CATEGORY_GROUPS, PRICE_STATUSES } from '../shared/constants.js';
import { computeVenueSpendSummary } from '../shared/pricingEngine.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

function slugify(str) {
  return String(str || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

function sqlVal(v) {
  if (v === null || v === undefined || v === '') return 'NULL';
  if (typeof v === 'number') return Number.isFinite(v) ? String(v) : 'NULL';
  if (typeof v === 'boolean') return v ? '1' : '0';
  return `'${String(v).replace(/'/g, "''")}'`;
}

// ----------------------------------------------------------------------------
// 1. All Priority 1, 2, and 3 Dhaka Areas (Section 3 + seed venue neighborhoods)
// ----------------------------------------------------------------------------
const DHAKA_AREAS = [
  // Priority 1: North Dhaka
  { id: 'AREA-GULSHAN-1', name: 'Gulshan 1', tier: 1, zone: 'North Dhaka', lat: 23.7806, lng: 90.4168 },
  { id: 'AREA-GULSHAN-2', name: 'Gulshan 2', tier: 1, zone: 'North Dhaka', lat: 23.7947, lng: 90.4143 },
  { id: 'AREA-BANANI', name: 'Banani', tier: 1, zone: 'North Dhaka', lat: 23.7937, lng: 90.4066 },
  { id: 'AREA-BARIDHARA', name: 'Baridhara', tier: 1, zone: 'North Dhaka', lat: 23.8035, lng: 90.4203 },
  { id: 'AREA-BASHUNDHARA', name: 'Bashundhara R/A', tier: 1, zone: 'North Dhaka', lat: 23.8191, lng: 90.4326 },
  { id: 'AREA-KURIL', name: 'Kuril', tier: 1, zone: 'North Dhaka', lat: 23.8215, lng: 90.4219 },
  { id: 'AREA-BADDA', name: 'Badda', tier: 1, zone: 'North Dhaka', lat: 23.7805, lng: 90.4267 },
  { id: 'AREA-MERUL-BADDA', name: 'Merul Badda', tier: 1, zone: 'North Dhaka', lat: 23.7715, lng: 90.4252 },
  { id: 'AREA-AFTABNAGAR', name: 'Aftabnagar', tier: 1, zone: 'North Dhaka', lat: 23.7676, lng: 90.4382 },
  { id: 'AREA-RAMPURA', name: 'Rampura', tier: 1, zone: 'North Dhaka', lat: 23.7612, lng: 90.4218 },
  { id: 'AREA-MOHAKHALI', name: 'Mohakhali', tier: 1, zone: 'North Dhaka', lat: 23.7778, lng: 90.4051 },
  { id: 'AREA-TEJGAON', name: 'Tejgaon', tier: 1, zone: 'North Dhaka', lat: 23.7639, lng: 90.4005 },
  { id: 'AREA-UTTARA', name: 'Uttara', tier: 1, zone: 'North Dhaka', lat: 23.8759, lng: 90.3795 },
  { id: 'AREA-DIABARI', name: 'Diabari', tier: 1, zone: 'North Dhaka', lat: 23.8772, lng: 90.3558 },
  { id: 'AREA-AIRPORT', name: 'Airport / Kurmitola', tier: 1, zone: 'North Dhaka', lat: 23.8433, lng: 90.4025 },
  { id: 'AREA-NIKUNJA', name: 'Nikunja', tier: 1, zone: 'North Dhaka', lat: 23.8305, lng: 90.4173 },
  { id: 'AREA-KHILKHET', name: 'Khilkhet', tier: 1, zone: 'North Dhaka', lat: 23.8318, lng: 90.4251 },
  { id: 'AREA-MADANI-AVE', name: 'Madani Avenue', tier: 1, zone: 'North Dhaka', lat: 23.7975, lng: 90.4496 },
  { id: 'AREA-UNITED-CITY', name: 'United City', tier: 1, zone: 'North Dhaka', lat: 23.7982, lng: 90.4498 },
  { id: 'AREA-SATARKUL', name: 'Satarkul / Vatara', tier: 1, zone: 'North Dhaka', lat: 23.7963, lng: 90.4595 },

  // Priority 2: Central and South-Central Dhaka
  { id: 'AREA-DHANMONDI', name: 'Dhanmondi', tier: 2, zone: 'Central Dhaka', lat: 23.7465, lng: 90.3760 },
  { id: 'AREA-SHAHBAGH', name: 'Shahbagh', tier: 2, zone: 'Central Dhaka', lat: 23.7381, lng: 90.3958 },
  { id: 'AREA-FARMGATE', name: 'Farmgate', tier: 2, zone: 'Central Dhaka', lat: 23.7561, lng: 90.3872 },
  { id: 'AREA-PANTHAPATH', name: 'Panthapath', tier: 2, zone: 'Central Dhaka', lat: 23.7512, lng: 90.3905 },
  { id: 'AREA-KAWRAN-BAZAR', name: 'Kawran Bazar', tier: 2, zone: 'Central Dhaka', lat: 23.7516, lng: 90.3943 },
  { id: 'AREA-HATIRJHEEL', name: 'Hatirjheel', tier: 2, zone: 'Central Dhaka', lat: 23.7694, lng: 90.4142 },
  { id: 'AREA-MALIBAGH', name: 'Malibagh', tier: 2, zone: 'Central Dhaka', lat: 23.7501, lng: 90.4126 },
  { id: 'AREA-MOGHBAZAR', name: 'Moghbazar', tier: 2, zone: 'Central Dhaka', lat: 23.7494, lng: 90.4034 },
  { id: 'AREA-BAILY-ROAD', name: 'Baily Road', tier: 2, zone: 'Central Dhaka', lat: 23.7418, lng: 90.4098 },
  { id: 'AREA-SEGUNBAGICHA', name: 'Segunbagicha', tier: 2, zone: 'Central Dhaka', lat: 23.7347, lng: 90.4057 },
  { id: 'AREA-RAMNA', name: 'Ramna', tier: 2, zone: 'Central Dhaka', lat: 23.7376, lng: 90.4018 },
  { id: 'AREA-NEW-MARKET', name: 'New Market', tier: 2, zone: 'Central Dhaka', lat: 23.7331, lng: 90.3838 },
  { id: 'AREA-NILKHET', name: 'Nilkhet', tier: 2, zone: 'Central Dhaka', lat: 23.7318, lng: 90.3867 },
  { id: 'AREA-BIJOY-SARANI', name: 'Bijoy Sarani', tier: 2, zone: 'Central Dhaka', lat: 23.7641, lng: 90.3894 },
  { id: 'AREA-AGARGAON', name: 'Agargaon', tier: 2, zone: 'Central Dhaka', lat: 23.7776, lng: 90.3772 },

  // Priority 3: Other Dhaka Areas
  { id: 'AREA-MIRPUR', name: 'Mirpur', tier: 3, zone: 'West & North-West Dhaka', lat: 23.8071, lng: 90.3686 },
  { id: 'AREA-PALLABI', name: 'Pallabi / Mirpur 12', tier: 3, zone: 'West & North-West Dhaka', lat: 23.8286, lng: 90.3654 },
  { id: 'AREA-MOHAMMADPUR', name: 'Mohammadpur', tier: 3, zone: 'West Dhaka', lat: 23.7658, lng: 90.3584 },
  { id: 'AREA-LALMATIA', name: 'Lalmatia', tier: 3, zone: 'West Dhaka', lat: 23.7571, lng: 90.3682 },
  { id: 'AREA-BANASREE', name: 'Banasree', tier: 3, zone: 'East Dhaka', lat: 23.7619, lng: 90.4331 },
  { id: 'AREA-KHILGAON', name: 'Khilgaon', tier: 3, zone: 'East Dhaka', lat: 23.7514, lng: 90.4254 },
  { id: 'AREA-WARI', name: 'Wari', tier: 3, zone: 'South Dhaka', lat: 23.7176, lng: 90.4178 },
  { id: 'AREA-OLD-DHAKA', name: 'Old Dhaka', tier: 3, zone: 'South Dhaka', lat: 23.7088, lng: 90.4060 },
  { id: 'AREA-MOTIJHEEL', name: 'Motijheel', tier: 3, zone: 'South-Central Dhaka', lat: 23.7330, lng: 90.4172 },
  { id: 'AREA-PALTAN', name: 'Paltan', tier: 3, zone: 'South-Central Dhaka', lat: 23.7362, lng: 90.4125 },
];

// ----------------------------------------------------------------------------
// 2. Initial 8 Dhaka University Campuses (Section 2 & 8.6)
// ----------------------------------------------------------------------------
const CAMPUSES = [
  {
    id: 'CAMPUS-BRACU',
    slug: 'brac-university',
    short_name: 'BRACU',
    full_name: 'BRAC University (Merul Badda Campus)',
    area_id: 'AREA-MERUL-BADDA',
    lat: 23.7726,
    lng: 90.4254,
    radius_km: 3.5,
    hangout_notes: 'Close to Hatirjheel walkways, Aftabnagar cafés, Rampura eateries, and Gulshan 1.',
    transport_notes: 'Pragati Sarani bus corridor, Hatirjheel water taxi (Merul Badda terminal), and short rickshaw hops to Aftabnagar/Banasree.',
  },
  {
    id: 'CAMPUS-NSU',
    slug: 'nsu',
    short_name: 'NSU',
    full_name: 'North South University',
    area_id: 'AREA-BASHUNDHARA',
    lat: 23.8151,
    lng: 90.4255,
    radius_km: 3.0,
    hangout_notes: 'Surrounded by Bashundhara Gate/Block C cafés, Jamuna Future Park, gaming lounges, and football turfs.',
    transport_notes: 'Internal Bashundhara rickshaws (৳30–৳60) and Kuril/Pragati Sarani bus links.',
  },
  {
    id: 'CAMPUS-IUB',
    slug: 'iub',
    short_name: 'IUB',
    full_name: 'Independent University, Bangladesh',
    area_id: 'AREA-BASHUNDHARA',
    lat: 23.8165,
    lng: 90.4278,
    radius_km: 3.0,
    hangout_notes: 'Adjacent to NSU in Bashundhara Block B; walking/rickshaw access to Block C food alleys, Checkpoint, and Jamuna Future Park.',
    transport_notes: 'Internal Bashundhara rickshaws and Kuril Bishwa Road transit hub.',
  },
  {
    id: 'CAMPUS-AIUB',
    slug: 'aiub',
    short_name: 'AIUB',
    full_name: 'American International University-Bangladesh',
    area_id: 'AREA-KURIL',
    lat: 23.8221,
    lng: 90.4274,
    radius_km: 3.5,
    hangout_notes: 'Minutes from Jamuna Future Park, Bashundhara R/A cafés, and Nikunja student eateries.',
    transport_notes: 'Kuril Flyover bus & train links plus rickshaw access into Bashundhara.',
  },
  {
    id: 'CAMPUS-EWU',
    slug: 'ewu',
    short_name: 'EWU',
    full_name: 'East West University',
    area_id: 'AREA-AFTABNAGAR',
    lat: 23.7685,
    lng: 90.4290,
    radius_km: 3.5,
    hangout_notes: 'Aftabnagar Eastern Housing cafés, Banasree burger/kacchi spots, Merul Badda, and Hatirjheel lakeside.',
    transport_notes: 'Rampura Bridge bus corridor and Hatirjheel water taxi.',
  },
  {
    id: 'CAMPUS-UIU',
    slug: 'uiu',
    short_name: 'UIU',
    full_name: 'United International University',
    area_id: 'AREA-UNITED-CITY',
    lat: 23.7979,
    lng: 90.4497,
    radius_km: 4.0,
    hangout_notes: 'Right beside Chef’s Table Courtside, GoKart Courtside, Clay Station, and Madani Avenue open spaces.',
    transport_notes: 'UIU shuttle / 100 Feet Madani Avenue auto-rickshaws connecting to Natun Bazar (Gulshan 2).',
  },
  {
    id: 'CAMPUS-DU',
    slug: 'university-of-dhaka',
    short_name: 'DU',
    full_name: 'University of Dhaka',
    area_id: 'AREA-SHAHBAGH',
    lat: 23.7340,
    lng: 90.3928,
    radius_km: 3.0,
    hangout_notes: 'TSC, Suhrawardy Udyan, Ramna Park, National Museum, Shahbagh book cafés, Nilkhet/New Market, and Old Dhaka biryani runs.',
    transport_notes: 'MRT Line-6 (Shahbagh & Dhaka University Metro Stations) + rickshaws.',
  },
  {
    id: 'CAMPUS-AUST',
    slug: 'aust',
    short_name: 'AUST',
    full_name: 'Ahsanullah University of Science and Technology',
    area_id: 'AREA-TEJGAON',
    lat: 23.7638,
    lng: 90.4066,
    radius_km: 3.5,
    hangout_notes: 'Close to The Garage Food Court (Tejgaon), Hatirjheel lakeside walkways, Bijoy Sarani museums, and Mohakhali SKS Tower.',
    transport_notes: 'Tejgaon Link Road, Nabisco/Satrasta bus corridor, and Hatirjheel FDC terminal.',
  },
];

function matchArea(rawAreaText) {
  const s = String(rawAreaText || '').toLowerCase();
  if (s.includes('gulshan 2')) return DHAKA_AREAS.find((a) => a.id === 'AREA-GULSHAN-2');
  if (s.includes('gulshan 1') || s === 'gulshan') return DHAKA_AREAS.find((a) => a.id === 'AREA-GULSHAN-1');
  if (s.includes('banani')) return DHAKA_AREAS.find((a) => a.id === 'AREA-BANANI');
  if (s.includes('baridhara')) return DHAKA_AREAS.find((a) => a.id === 'AREA-BARIDHARA');
  if (s.includes('bashundhara city') || s.includes('panthapath')) return DHAKA_AREAS.find((a) => a.id === 'AREA-PANTHAPATH');
  if (s.includes('bashundhara')) return DHAKA_AREAS.find((a) => a.id === 'AREA-BASHUNDHARA');
  if (s.includes('kuril') || s.includes('jamuna future')) return DHAKA_AREAS.find((a) => a.id === 'AREA-KURIL');
  if (s.includes('merul badda')) return DHAKA_AREAS.find((a) => a.id === 'AREA-MERUL-BADDA');
  if (s.includes('badda')) return DHAKA_AREAS.find((a) => a.id === 'AREA-BADDA');
  if (s.includes('aftabnagar')) return DHAKA_AREAS.find((a) => a.id === 'AREA-AFTABNAGAR');
  if (s.includes('banasree')) return DHAKA_AREAS.find((a) => a.id === 'AREA-BANASREE');
  if (s.includes('rampura')) return DHAKA_AREAS.find((a) => a.id === 'AREA-RAMPURA');
  if (s.includes('mohakhali')) return DHAKA_AREAS.find((a) => a.id === 'AREA-MOHAKHALI');
  if (s.includes('hatirjheel')) return DHAKA_AREAS.find((a) => a.id === 'AREA-HATIRJHEEL');
  if (s.includes('tejgaon')) return DHAKA_AREAS.find((a) => a.id === 'AREA-TEJGAON');
  if (s.includes('diabari') || s.includes('sector 15')) return DHAKA_AREAS.find((a) => a.id === 'AREA-DIABARI');
  if (s.includes('uttara')) return DHAKA_AREAS.find((a) => a.id === 'AREA-UTTARA');
  if (s.includes('united city')) return DHAKA_AREAS.find((a) => a.id === 'AREA-UNITED-CITY');
  if (s.includes('madani') || s.includes('courtside')) return DHAKA_AREAS.find((a) => a.id === 'AREA-MADANI-AVE');
  if (s.includes('satarkul') || s.includes('vatara')) return DHAKA_AREAS.find((a) => a.id === 'AREA-SATARKUL');
  if (s.includes('dhanmondi')) return DHAKA_AREAS.find((a) => a.id === 'AREA-DHANMONDI');
  if (s.includes('shahbag')) return DHAKA_AREAS.find((a) => a.id === 'AREA-SHAHBAGH');
  if (s.includes('bijoy sarani')) return DHAKA_AREAS.find((a) => a.id === 'AREA-BIJOY-SARANI');
  if (s.includes('agargaon')) return DHAKA_AREAS.find((a) => a.id === 'AREA-AGARGAON');
  if (s.includes('ramna')) return DHAKA_AREAS.find((a) => a.id === 'AREA-RAMNA');
  if (s.includes('segunbagicha')) return DHAKA_AREAS.find((a) => a.id === 'AREA-SEGUNBAGICHA');
  if (s.includes('baily') || s.includes('bailey')) return DHAKA_AREAS.find((a) => a.id === 'AREA-BAILY-ROAD');
  if (s.includes('pallabi') || s.includes('mirpur 12')) return DHAKA_AREAS.find((a) => a.id === 'AREA-PALLABI');
  if (s.includes('mirpur')) return DHAKA_AREAS.find((a) => a.id === 'AREA-MIRPUR');
  if (s.includes('mohammadpur')) return DHAKA_AREAS.find((a) => a.id === 'AREA-MOHAMMADPUR');
  if (s.includes('lalmatia')) return DHAKA_AREAS.find((a) => a.id === 'AREA-LALMATIA');
  if (s.includes('khilgaon')) return DHAKA_AREAS.find((a) => a.id === 'AREA-KHILGAON');
  if (s.includes('old dhaka') || s.includes('kumartoli') || s.includes('nazira') || s.includes('johnson')) {
    return DHAKA_AREAS.find((a) => a.id === 'AREA-OLD-DHAKA');
  }
  if (s.includes('nilkhet')) return DHAKA_AREAS.find((a) => a.id === 'AREA-NILKHET');
  if (s.includes('new market')) return DHAKA_AREAS.find((a) => a.id === 'AREA-NEW-MARKET');
  if (s.includes('wari')) return DHAKA_AREAS.find((a) => a.id === 'AREA-WARI');
  return DHAKA_AREAS.find((a) => a.id === 'AREA-GULSHAN-1');
}

function mapSeedCategory(venueType, tags = '') {
  const t = `${venueType} ${tags}`.toLowerCase();
  if (t.includes('public_park') || t.includes('public_space') || t.includes('shopping_mall')) return 'outdoor';
  if (t.includes('museum') || t.includes('workshop') || t.includes('cultural') || t.includes('planetarium')) return 'creative';
  if (t.includes('sports') || t.includes('turf') || t.includes('climbing')) return 'sports';
  if (t.includes('recreation') || t.includes('gaming') || t.includes('cinema') || t.includes('amusement')) return 'gaming';
  return 'food';
}

// Deterministic slight coordinate jitter around area centroid ONLY when exact street coords aren't set,
// tagged explicitly with coord_precision = 'area_centroid' so map pins don't stack identically on 1 pixel.
function deterministicOffset(idStr, scale = 0.0035) {
  let hash = 0;
  for (let i = 0; i < idStr.length; i += 1) {
    hash = (hash * 31 + idStr.charCodeAt(i)) % 10000;
  }
  const angle = ((hash % 360) * Math.PI) / 180;
  const radius = ((hash % 100) / 100) * scale;
  return {
    dLat: Number((Math.sin(angle) * radius).toFixed(5)),
    dLng: Number((Math.cos(angle) * radius).toFixed(5)),
  };
}

// ----------------------------------------------------------------------------
// 3. Phase 1 Enrichments on Existing Seed Venues (from verified public research)
// ----------------------------------------------------------------------------
const SEED_ENRICHMENTS = {
  'PTP-067': {
    address: 'House 1/F, Road 2, Block C, Bashundhara R/A, Dhaka',
    website: 'https://www.checkpoint.place/',
    description: 'Multi-zone indoor recreation, PS5/PC/VR gaming lounge, billiards, table tennis, 50-seat private theatre, gym, swimming pool, and rooftop café.',
    suitable_group_min: 2,
    suitable_group_max: 12,
    estimated_duration_min: 150,
  },
  'PTP-068': {
    address: 'Courtside, United City, Madani Avenue, Dhaka 1212',
    indoor_outdoor: 'outdoor',
    description: 'Outdoor go-karting track at Courtside near UIU offering single 3-lap and multi-lap racing packages.',
    suitable_group_min: 1,
    suitable_group_max: 10,
  },
  'PTP-069': {
    address: 'Courtside, United City, Madani Avenue, Dhaka 1212',
    price_status: PRICE_STATUSES.ESTIMATED,
    indicative_min_bdt: 500,
    indicative_max_bdt: 2200,
    description: 'Hands-on pottery, wheel-throwing, and pick-and-paint ceramic art studio at Courtside.',
    source_url: 'https://www.localoy.app/',
  },
  'PTP-071': {
    // Seed CSV explicitly notes: "location conflicts; do not publish until verified"
    publication_status: 'candidate_pending_review',
  },
  'PTP-078': {
    address: 'Shahbagh, Dhaka 1000',
    latitude: 23.7375,
    longitude: 90.3945,
    coord_precision: 'exact',
    website: 'https://nationalmuseumticket.gov.bd/',
    opening_hours: 'Sat–Wed 10:30–17:30, Fri 15:00–20:00 (Thu closed)',
    opening_hours_source: 'https://nationalmuseumticket.gov.bd/',
    price_status: PRICE_STATUSES.PUBLISHED,
    computed_min_spend_bdt: 42,
    description: 'National Museum of Bangladesh featuring natural history, ethnography, classical art, and liberation history galleries.',
  },
  'PTP-079': {
    address: 'Bijoy Sarani, Tejgaon, Dhaka 1215',
    latitude: 23.7634,
    longitude: 90.3891,
    coord_precision: 'exact',
    website: 'https://www.bangladeshmilitarymuseum.org/visit',
    price_status: PRICE_STATUSES.PUBLISHED,
    computed_min_spend_bdt: 150,
    indoor_outdoor: 'both',
    description: 'Modernised military history museum at Bijoy Sarani with indoor galleries and outdoor aircraft/armour displays.',
  },
  'PTP-080': {
    address: 'Ramna, Dhaka 1000',
    latitude: 23.7376,
    longitude: 90.4018,
    coord_precision: 'exact',
    price_status: PRICE_STATUSES.FREE,
    is_genuinely_free: 1,
    entry_fee_bdt: 0,
    computed_min_spend_bdt: 0,
    indoor_outdoor: 'outdoor',
    description: 'Historic 68-acre shaded public park and lake in central Dhaka with free walking trails.',
  },
  'PTP-081': {
    address: 'Hatirjheel Lakefront, Tejgaon / Rampura / Gulshan, Dhaka',
    latitude: 23.7694,
    longitude: 90.4142,
    coord_precision: 'exact',
    price_status: PRICE_STATUSES.FREE,
    is_genuinely_free: 1,
    entry_fee_bdt: 0,
    computed_min_spend_bdt: 0,
    indoor_outdoor: 'outdoor',
    description: 'Scenic waterfront bridges, amphitheatre, and breezy evening promenades. Walkway entry is free; water taxi and lakeside cafés are paid separately.',
  },
  'PTP-082': {
    address: 'Dhanmondi Road 8 / Rabindra Sarobar, Dhanmondi, Dhaka',
    latitude: 23.7461,
    longitude: 90.3778,
    coord_precision: 'exact',
    price_status: PRICE_STATUSES.FREE,
    is_genuinely_free: 1,
    entry_fee_bdt: 0,
    computed_min_spend_bdt: 0,
    indoor_outdoor: 'outdoor',
    description: 'Iconic tree-lined public lakeside walkways and hangout steps across Dhanmondi. Walking access is free; boating and snacks are optional.',
  },
  'PTP-083': {
    address: 'Kumartoli, Islampur, Old Dhaka 1100',
    latitude: 23.7086,
    longitude: 90.4060,
    coord_precision: 'exact',
    website: 'https://ahsanmanzilticket.gov.bd/',
    price_status: PRICE_STATUSES.PUBLISHED,
    entry_fee_bdt: 40,
    computed_min_spend_bdt: 40,
    indoor_outdoor: 'both',
    source_url: 'https://ahsanmanzilticket.gov.bd/',
    last_verified: '2026-11-26',
    description: 'Historic Pink Palace riverfront museum on the Buriganga. Official Bangladeshi adult entry ৳40; child (3–12) ৳20.',
  },
  'PTP-084': {
    address: 'Bijoy Sarani Ave, Tejgaon, Dhaka 1215',
    latitude: 23.7652,
    longitude: 90.3887,
    coord_precision: 'exact',
    price_status: PRICE_STATUSES.PUBLISHED,
    entry_fee_bdt: 30,
    computed_min_spend_bdt: 30,
    last_verified: '2026-11-26',
    description: 'Planetarium dome shows, 5D simulator, VR exhibits, and science grounds at Bijoy Sarani. General grounds entry ৳30; planetarium show ৳100.',
  },
  'PTP-085': {
    address: 'Plot F-11/A & F-11/B, Civic Sector, Agargaon, Dhaka 1207',
    latitude: 23.7760,
    longitude: 90.3702,
    coord_precision: 'exact',
    price_status: PRICE_STATUSES.PUBLISHED,
    entry_fee_bdt: 50,
    computed_min_spend_bdt: 50,
    last_verified: '2026-11-26',
    description: 'Purpose-built museum in Agargaon chronicling the 1971 Liberation War through archival galleries. Bangladeshi adult ticket ৳50; child/student ৳20.',
  },
};

// ----------------------------------------------------------------------------
// 4. Additional Phase 1 Researched Dhaka Venues (PTP-093 to PTP-125)
// Covering remaining Section 5 venues + all 8 campuses + free parks
// ----------------------------------------------------------------------------
const ADDITIONAL_VENUES = [
  {
    venue_id: 'PTP-093',
    name: "Chef's Table Courtside",
    category: 'food',
    subcategory: 'Food courts;Outdoor hangout',
    area: 'United City',
    address: 'United City, Madani Avenue (adjacent to UIU), Dhaka 1212',
    latitude: 23.7984,
    longitude: 90.4492,
    coord_precision: 'exact',
    indoor_outdoor: 'both',
    price_status: PRICE_STATUSES.UNKNOWN,
    entry_fee_bdt: 0,
    is_genuinely_free: 0,
    description: 'Open-air and indoor multi-brand food court and activity complex next to UIU on Madani Avenue. Free walk-in access; individual vendor menus vary.',
    source: 'https://united.com.bd/',
    last_verified: '2026-11-26',
    publication_status: 'published',
  },
  {
    venue_id: 'PTP-094',
    name: "Chef's Table - Gulshan 1",
    category: 'food',
    subcategory: 'Food courts',
    area: 'Gulshan 1',
    address: 'Gulshan 1, Dhaka 1212',
    coord_precision: 'area_centroid',
    indoor_outdoor: 'indoor',
    price_status: PRICE_STATUSES.UNKNOWN,
    entry_fee_bdt: 0,
    is_genuinely_free: 0,
    description: 'Multi-vendor culinary court in Gulshan 1; individual food stall menus require separate item verification.',
    source: 'Section 5 seed research',
    last_verified: '2026-11-26',
    publication_status: 'published',
  },
  {
    venue_id: 'PTP-095',
    name: "Chef's Table - Dhanmondi",
    category: 'food',
    subcategory: 'Food courts',
    area: 'Dhanmondi',
    address: 'Satmasjid Road / Dhanmondi, Dhaka 1209',
    coord_precision: 'area_centroid',
    indoor_outdoor: 'indoor',
    price_status: PRICE_STATUSES.UNKNOWN,
    entry_fee_bdt: 0,
    is_genuinely_free: 0,
    description: 'Neighborhood multi-kitchen food court in Dhanmondi popular with students and families; outlet prices vary.',
    source: 'https://united.com.bd/',
    last_verified: '2026-11-26',
    publication_status: 'published',
  },
  {
    venue_id: 'PTP-096',
    name: 'The Garage Food Court',
    category: 'food',
    subcategory: 'Food courts;Student hangout',
    area: 'Tejgaon',
    address: '222 Bir Uttam Mir Shawkat Sarak (Tejgaon-Gulshan Link Road), Dhaka 1208',
    latitude: 23.7679,
    longitude: 90.4068,
    coord_precision: 'exact',
    indoor_outdoor: 'both',
    price_status: PRICE_STATUSES.UNKNOWN,
    entry_fee_bdt: 0,
    is_genuinely_free: 0,
    description: 'Industrial-themed food court opposite Shanta Western Tower near AUST and Hatirjheel. Free entry; individual stall prices need confirmation.',
    source: 'https://www.tbsnews.net/',
    last_verified: '2026-11-26',
    publication_status: 'published',
  },
  {
    venue_id: 'PTP-097',
    name: 'The Rage House',
    category: 'gaming',
    subcategory: 'Rage rooms;Indoor entertainment',
    area: 'Dhanmondi',
    address: '10th Floor, Rupayan ZR Plaza, Road 9/A, Satmasjid Road, Dhanmondi, Dhaka',
    latitude: 23.7441,
    longitude: 90.3726,
    coord_precision: 'street',
    indoor_outdoor: 'indoor',
    price_status: PRICE_STATUSES.ESTIMATED,
    indicative_min_bdt: 600,
    indicative_max_bdt: 1600,
    suitable_group_min: 1,
    suitable_group_max: 6,
    estimated_duration_min: 30,
    description: 'Smash/rage room experience in Dhanmondi with protective gear and breakable glass/electronics packages for solo visitors and small groups.',
    source: 'https://www.tbsnews.net/',
    last_verified: '2026-11-26',
    publication_status: 'published',
  },
  {
    venue_id: 'PTP-098',
    name: 'Playfinity',
    category: 'gaming',
    subcategory: 'Arcade games;Indoor amusement parks',
    area: 'Gulshan 1',
    address: 'Hena Suvastu Skyline, Gulshan Avenue, Dhaka 1212',
    latitude: 23.7862,
    longitude: 90.4158,
    coord_precision: 'street',
    indoor_outdoor: 'indoor',
    price_status: PRICE_STATUSES.UNKNOWN,
    description: 'Indoor interactive arcade and family/youth entertainment zone on Gulshan Avenue. Activity credit packages require current venue confirmation.',
    source: 'https://www.thedailystar.net/',
    last_verified: '2026-11-26',
    publication_status: 'published',
  },
  {
    venue_id: 'PTP-099',
    name: 'SAGA Gaming & Cafe',
    category: 'gaming',
    subcategory: 'PC gaming;PS5 gaming;Gaming cafés',
    area: 'Pallabi / Mirpur 12',
    address: 'Shagufta New Road, near Mirpur-12 DOHS Gate, Pallabi, Dhaka',
    latitude: 23.8298,
    longitude: 90.3672,
    coord_precision: 'street',
    indoor_outdoor: 'indoor',
    price_status: PRICE_STATUSES.UNKNOWN,
    description: 'PC and console gaming lounge with café seating near Mirpur 12 DOHS Gate. Hourly rig and controller rates need confirmation.',
    source: 'Public directory listing',
    last_verified: '2026-11-26',
    publication_status: 'published',
  },
  {
    venue_id: 'PTP-100',
    name: 'National Museum of Science and Technology (NMST)',
    category: 'creative',
    subcategory: 'Science museums;Exhibitions',
    area: 'Agargaon',
    address: 'Agargaon, Sher-e-Bangla Nagar, Dhaka 1207',
    latitude: 23.7782,
    longitude: 90.3768,
    coord_precision: 'exact',
    indoor_outdoor: 'indoor',
    price_status: PRICE_STATUSES.ESTIMATED,
    indicative_min_bdt: 20,
    indicative_max_bdt: 80,
    description: 'Hands-on physics, biology, space, and IT galleries in Agargaon; secondary reports list ৳20 gallery entry plus nominal ৳20–৳40 4D/VR show tickets.',
    source: 'Secondary public guide (verify at counter)',
    last_verified: '2026-11-26',
    publication_status: 'published',
  },
  {
    venue_id: 'PTP-101',
    name: 'Suhrawardy Udyan & Swadhinata Stambha',
    category: 'outdoor',
    subcategory: 'Parks;Historical landmarks',
    area: 'Shahbagh',
    address: 'Shahbagh / Dhaka University adjacent, Dhaka 1000',
    latitude: 23.7336,
    longitude: 90.3968,
    coord_precision: 'exact',
    indoor_outdoor: 'outdoor',
    price_status: PRICE_STATUSES.FREE,
    is_genuinely_free: 1,
    entry_fee_bdt: 0,
    computed_min_spend_bdt: 0,
    description: 'Expansive historic public park beside Dhaka University featuring the Glass Tower (Swadhinata Stambha) and Shikha Chirantan. Park entry is free; underground museum has nominal fee.',
    source: 'Public heritage park record',
    last_verified: '2026-11-26',
    publication_status: 'published',
  },
  {
    venue_id: 'PTP-102',
    name: 'Bangladesh Shilpakala Academy',
    category: 'creative',
    subcategory: 'Theatre;Art galleries;Cultural performances',
    area: 'Segunbagicha',
    address: '145 Segunbagicha Rd, Ramna, Dhaka 1000',
    latitude: 23.7351,
    longitude: 90.4052,
    coord_precision: 'exact',
    indoor_outdoor: 'both',
    price_status: PRICE_STATUSES.UNKNOWN,
    description: 'National hub for stage drama, fine art exhibitions, and music festivals. Many public art exhibitions are free while theatre shows are ticketed per troupe.',
    source: 'https://shilpakala.gov.bd/',
    last_verified: '2026-11-26',
    publication_status: 'published',
  },
  {
    venue_id: 'PTP-103',
    name: 'Bengal Boi',
    category: 'creative',
    subcategory: 'Book cafés;Libraries with public access',
    area: 'Dhanmondi',
    address: 'Lalmatia / Road 27 (New 16), Dhanmondi, Dhaka',
    latitude: 23.7550,
    longitude: 90.3712,
    coord_precision: 'street',
    indoor_outdoor: 'both',
    price_status: PRICE_STATUSES.FREE,
    is_genuinely_free: 1,
    entry_fee_bdt: 0,
    computed_min_spend_bdt: 0,
    description: 'Quiet community book space and open reading room by Bengal Foundation. Browsing and sitting to read are free; optional café beverages available.',
    source: 'https://bengalfoundation.org/',
    last_verified: '2026-11-26',
    publication_status: 'published',
  },
  {
    venue_id: 'PTP-104',
    name: 'Pathak Shamabesh Centre',
    category: 'creative',
    subcategory: 'Book cafés;Libraries with public access',
    area: 'Shahbagh',
    address: 'Shahbagh / Katabon Literary Corridor, Dhaka 1000',
    latitude: 23.7385,
    longitude: 90.3941,
    coord_precision: 'street',
    indoor_outdoor: 'indoor',
    price_status: PRICE_STATUSES.FREE,
    is_genuinely_free: 1,
    entry_fee_bdt: 0,
    computed_min_spend_bdt: 0,
    description: 'Beloved Shahbagh bookstore and literary lounge where students and readers can browse curated shelves freely.',
    source: 'https://pathakshamabesh.com/',
    last_verified: '2026-11-26',
    publication_status: 'published',
  },
  {
    venue_id: 'PTP-105',
    name: 'Diabari Lake & Bottola Walkway',
    category: 'outdoor',
    subcategory: 'Lakes;Walking trails;Street food',
    area: 'Diabari',
    address: 'Sector 15–16, Diabari (near Uttara North Metro Station), Uttara, Dhaka',
    latitude: 23.8772,
    longitude: 90.3558,
    coord_precision: 'exact',
    indoor_outdoor: 'outdoor',
    price_status: PRICE_STATUSES.FREE,
    is_genuinely_free: 1,
    entry_fee_bdt: 0,
    computed_min_spend_bdt: 0,
    description: 'Open-air lakeside promenade and sunset bridges in Diabari easily reached by MRT Line-6. Walking is free; paddle boats and Bottola fuchka/tea stalls are optional.',
    source: 'Public park & transit guide',
    last_verified: '2026-11-26',
    publication_status: 'published',
  },
  {
    venue_id: 'PTP-106',
    name: 'Justice Shahabuddin Ahmed Park',
    category: 'outdoor',
    subcategory: 'Parks;Walking trails;Open spaces',
    area: 'Gulshan 2',
    address: 'Road 83–87, Gulshan 2, Dhaka 1212',
    latitude: 23.7978,
    longitude: 90.4126,
    coord_precision: 'exact',
    indoor_outdoor: 'outdoor',
    price_status: PRICE_STATUSES.FREE,
    is_genuinely_free: 1,
    entry_fee_bdt: 0,
    computed_min_spend_bdt: 0,
    description: 'Landscaped modern urban park in Gulshan 2 with wooden lakeside decks, jogging track, and open seating at zero entry cost.',
    source: 'DNCC public park record',
    last_verified: '2026-11-26',
    publication_status: 'published',
  },
  {
    venue_id: 'PTP-107',
    name: 'TSC & Curzon Hall Grounds (DU)',
    category: 'outdoor',
    subcategory: 'Historical landmarks;Free cultural activities',
    area: 'Shahbagh',
    address: 'University of Dhaka Campus, Nilkhet–Shahbagh Rd, Dhaka 1000',
    latitude: 23.7324,
    longitude: 90.3956,
    coord_precision: 'exact',
    indoor_outdoor: 'outdoor',
    price_status: PRICE_STATUSES.FREE,
    is_genuinely_free: 1,
    entry_fee_bdt: 0,
    computed_min_spend_bdt: 0,
    description: 'Dhaka’s classic student hangout circuit spanning TSC lawn tea stalls (৳10–৳20 optional) and historic red-brick Curzon Hall botanical courtyard.',
    source: 'Public university landmark',
    last_verified: '2026-11-26',
    publication_status: 'published',
  },
  {
    venue_id: 'PTP-108',
    name: 'Awake Coffee Roasters - Banani',
    category: 'food',
    subcategory: 'Coffee shops;Cafés',
    area: 'Banani',
    address: 'Banani, Dhaka 1213',
    coord_precision: 'area_centroid',
    indoor_outdoor: 'indoor',
    price_status: PRICE_STATUSES.UNKNOWN,
    description: 'Specialty coffee shop in Banani popular for study/work sessions and espresso drinks. Current menu prices awaiting confirmation.',
    source: 'Section 5 seed research',
    last_verified: '2026-11-26',
    publication_status: 'published',
  },
  {
    venue_id: 'PTP-109',
    name: 'The Grandeur',
    category: 'food',
    subcategory: 'Restaurants;Premium dining',
    area: 'Gulshan 2',
    address: 'Gulshan, Dhaka 1212',
    coord_precision: 'area_centroid',
    indoor_outdoor: 'indoor',
    price_status: PRICE_STATUSES.UNKNOWN,
    description: 'Upscale dining venue in Gulshan; full menu and VAT/service charge details require verification.',
    source: 'Section 5 seed research',
    last_verified: '2026-11-26',
    publication_status: 'published',
  },
  {
    venue_id: 'PTP-110',
    name: 'Extra Crispy',
    category: 'food',
    subcategory: 'Fast food;Burger restaurants',
    area: 'Gulshan 1',
    address: 'Gulshan, Dhaka 1212',
    coord_precision: 'area_centroid',
    indoor_outdoor: 'indoor',
    price_status: PRICE_STATUSES.UNKNOWN,
    description: 'Fried chicken and burger spot in Gulshan; current combo and item prices awaiting menu verification.',
    source: 'Section 5 seed research',
    last_verified: '2026-11-26',
    publication_status: 'published',
  },
  {
    venue_id: 'PTP-111',
    name: 'MOJA Korean Fusion Restaurant',
    category: 'food',
    subcategory: 'Korean restaurants',
    area: 'Gulshan 2',
    address: 'Gulshan, Dhaka 1212',
    coord_precision: 'area_centroid',
    indoor_outdoor: 'indoor',
    price_status: PRICE_STATUSES.UNKNOWN,
    description: 'Korean fusion dining in Gulshan; current platter and corndog/ramen prices awaiting menu verification.',
    source: 'Section 5 seed research',
    last_verified: '2026-11-26',
    publication_status: 'published',
  },
  {
    venue_id: 'PTP-112',
    name: 'The Bakehouse',
    category: 'food',
    subcategory: 'Bakeries;Cafés',
    area: 'Banani',
    address: 'Banani, Dhaka 1213',
    coord_precision: 'area_centroid',
    indoor_outdoor: 'indoor',
    price_status: PRICE_STATUSES.UNKNOWN,
    description: 'Bakery and brunch café in Banani; current pastry and coffee menu awaiting confirmation.',
    source: 'Section 5 seed research',
    last_verified: '2026-11-26',
    publication_status: 'published',
  },
  {
    venue_id: 'PTP-113',
    name: 'Arabika Restaurant',
    category: 'food',
    subcategory: 'Restaurants;BBQ and grill',
    area: 'Bashundhara R/A',
    address: 'Bashundhara R/A, Dhaka 1229',
    coord_precision: 'area_centroid',
    indoor_outdoor: 'indoor',
    price_status: PRICE_STATUSES.UNKNOWN,
    description: 'Middle Eastern / mandi and grill restaurant in Bashundhara R/A popular with NSU/IUB groups; menu prices awaiting confirmation.',
    source: 'Section 5 seed research',
    last_verified: '2026-11-26',
    publication_status: 'published',
  },
  {
    venue_id: 'PTP-114',
    name: 'Taste One',
    category: 'food',
    subcategory: 'Restaurants;Affordable student restaurants',
    area: 'Satarkul / Vatara',
    address: 'Vatara / Madani Ave corridor, Dhaka 1212',
    coord_precision: 'area_centroid',
    indoor_outdoor: 'indoor',
    price_status: PRICE_STATUSES.UNKNOWN,
    description: 'Restaurant in the Vatara neighborhood near Madani Avenue; menu prices require confirmation.',
    source: 'Section 5 seed research',
    last_verified: '2026-11-26',
    publication_status: 'published',
  },
  {
    venue_id: 'PTP-115',
    name: 'Virgo Lounge',
    category: 'food',
    subcategory: 'Restaurants;Rooftop restaurants',
    area: 'Uttara',
    address: 'Uttara, Dhaka 1230',
    coord_precision: 'area_centroid',
    indoor_outdoor: 'indoor',
    price_status: PRICE_STATUSES.UNKNOWN,
    description: 'Lounge and dining spot in Uttara; current menu prices awaiting confirmation.',
    source: 'Section 5 seed research',
    last_verified: '2026-11-26',
    publication_status: 'published',
  },
  {
    venue_id: 'PTP-116',
    name: 'The Game Room',
    category: 'gaming',
    subcategory: 'Gaming lounges;PS5 gaming;Billiards',
    area: 'Merul Badda',
    address: 'Badda / Rampura corridor (near BRACU/EWU), Dhaka',
    coord_precision: 'area_centroid',
    indoor_outdoor: 'indoor',
    price_status: PRICE_STATUSES.UNKNOWN,
    description: 'Neighborhood console and tabletop gaming hangout in the Badda/Rampura student belt; hourly rates awaiting confirmation.',
    source: 'Section 5 seed research',
    last_verified: '2026-11-26',
    publication_status: 'published',
  },
  {
    venue_id: 'PTP-117',
    name: 'Most Wanted Gaming Cafe',
    category: 'gaming',
    subcategory: 'Gaming cafés;PC gaming',
    area: 'Bashundhara R/A',
    address: 'Bashundhara R/A (branch verification pending), Dhaka',
    coord_precision: 'area_centroid',
    indoor_outdoor: 'indoor',
    price_status: PRICE_STATUSES.UNKNOWN,
    description: 'Gaming café listed across Bashundhara/Banasree directories; exact active branch and hourly PC/console pricing pending confirmation.',
    source: 'Section 5 seed research',
    last_verified: '2026-11-26',
    publication_status: 'candidate_pending_review',
  },
  {
    venue_id: 'PTP-118',
    name: 'Joystick Gaming Mania',
    category: 'gaming',
    subcategory: 'Gaming lounges',
    area: 'Dhanmondi',
    address: 'Exact Dhaka street address pending verification',
    coord_precision: 'missing',
    latitude: null,
    longitude: null,
    indoor_outdoor: 'indoor',
    price_status: PRICE_STATUSES.UNKNOWN,
    description: 'Seed research lead; held in admin review queue until exact active Dhaka branch address and hourly pricing are confirmed.',
    source: 'Section 5 seed research',
    last_verified: '2026-11-26',
    publication_status: 'candidate_pending_review',
  },
  {
    venue_id: 'PTP-119',
    name: 'Raven Billiard & Gaming Zone',
    category: 'gaming',
    subcategory: 'Billiards;Snooker;Gaming lounges',
    area: 'Mirpur',
    address: 'Exact Dhaka street address pending verification',
    coord_precision: 'missing',
    latitude: null,
    longitude: null,
    indoor_outdoor: 'indoor',
    price_status: PRICE_STATUSES.UNKNOWN,
    description: 'Seed research lead; held in admin review queue until exact active Dhaka address and table rates are confirmed.',
    source: 'Section 5 seed research',
    last_verified: '2026-11-26',
    publication_status: 'candidate_pending_review',
  },
  {
    venue_id: 'PTP-120',
    name: 'Chillox - Bashundhara R/A',
    category: 'food',
    subcategory: 'Burger restaurants;Affordable student restaurants',
    area: 'Bashundhara R/A',
    address: 'Block C, Bashundhara R/A (near NSU/IUB Pocket Gate), Dhaka',
    latitude: 23.8148,
    longitude: 90.4272,
    coord_precision: 'street',
    indoor_outdoor: 'indoor',
    price_status: PRICE_STATUSES.ESTIMATED,
    indicative_min_bdt: 190,
    indicative_max_bdt: 480,
    description: 'High-traffic student burger hangout near NSU and IUB gates serving beef and chicken burgers, fries, and shakes.',
    source: 'https://bdfoodblog.com/',
    last_verified: '2026-11-26',
    publication_status: 'published',
  },
  {
    venue_id: 'PTP-121',
    name: 'Kacchi Bhai - Baily Road',
    category: 'food',
    subcategory: 'Kacchi and biryani;Bengali restaurants',
    area: 'Baily Road',
    address: 'Natok Sarani (New Baily Road), Dhaka 1000',
    latitude: 23.7419,
    longitude: 90.4103,
    coord_precision: 'street',
    indoor_outdoor: 'indoor',
    price_status: PRICE_STATUSES.PUBLISHED,
    description: 'Popular Baily Road branch of Kacchi Bhai offering 1:1 student plates and 1:3 / 1:5 group sharing platters.',
    source: 'https://kacchibhai.com/',
    last_verified: '2026-11-26',
    publication_status: 'published',
  },
  {
    venue_id: 'PTP-122',
    name: 'Kacchi Bhai - Mirpur 10',
    category: 'food',
    subcategory: 'Kacchi and biryani;Bengali restaurants',
    area: 'Mirpur',
    address: 'Mirpur 10 Roundabout Corridor, Dhaka 1216',
    latitude: 23.8069,
    longitude: 90.3688,
    coord_precision: 'street',
    indoor_outdoor: 'indoor',
    price_status: PRICE_STATUSES.PUBLISHED,
    description: 'Busy Mirpur branch near MRT Mirpur-10 station serving traditional basmati mutton kacchi and group platters.',
    source: 'https://kacchibhai.com/',
    last_verified: '2026-11-26',
    publication_status: 'published',
  },
  {
    venue_id: 'PTP-123',
    name: 'Chillox - Khilgaon Taltola',
    category: 'food',
    subcategory: 'Burger restaurants;Affordable student restaurants',
    area: 'Khilgaon',
    address: 'Shahid Baki Road, Taltola, Khilgaon, Dhaka 1219',
    latitude: 23.7521,
    longitude: 90.4258,
    coord_precision: 'street',
    indoor_outdoor: 'indoor',
    price_status: PRICE_STATUSES.ESTIMATED,
    indicative_min_bdt: 190,
    indicative_max_bdt: 480,
    description: 'Khilgaon Taltola food-strip burger spot popular for budget evening hangouts.',
    source: 'https://bdfoodblog.com/',
    last_verified: '2026-11-26',
    publication_status: 'published',
  },
  {
    venue_id: 'PTP-124',
    name: 'Beauty Lacchi & Faluda',
    category: 'food',
    subcategory: 'Juice bars;Dessert shops;Street food',
    area: 'Old Dhaka',
    address: 'Johnson Road, Ray Shaheb Bazar, Old Dhaka 1100',
    latitude: 23.7112,
    longitude: 90.4108,
    coord_precision: 'street',
    indoor_outdoor: 'indoor',
    price_status: PRICE_STATUSES.ESTIMATED,
    indicative_min_bdt: 60,
    indicative_max_bdt: 150,
    description: 'Centuries-old Old Dhaka institution famous for sweet/salted lacchi, lemon juice, and faluda on ultra-tight student budgets.',
    source: 'Public Old Dhaka food heritage guide',
    last_verified: '2026-11-26',
    publication_status: 'published',
  },
  {
    venue_id: 'PTP-125',
    name: 'Crimson Cup Coffee - Dhanmondi',
    category: 'food',
    subcategory: 'Coffee shops;Cafés',
    area: 'Dhanmondi',
    address: 'Satmasjid Road, Dhanmondi, Dhaka 1209',
    latitude: 23.7452,
    longitude: 90.3732,
    coord_precision: 'street',
    indoor_outdoor: 'indoor',
    price_status: PRICE_STATUSES.UNKNOWN,
    description: 'Popular American-brand coffeehouse on Satmasjid Road for group chats and iced mochas; current menu prices awaiting confirmation.',
    source: 'Public directory listing',
    last_verified: '2026-11-26',
    publication_status: 'published',
  },
];

// ----------------------------------------------------------------------------
// 5. Researched Menu Items & Activities (Strictly Source-Attributed, Zero Invention)
// ----------------------------------------------------------------------------
const RESEARCHED_MENU_ITEMS = [
  // Beyond Buffet - Gulshan 2 (PTP-036, official site published)
  { item_id: 'MENU-001', venue_id: 'PTP-036', item_name: 'Multi-Cuisine Lunch Buffet', category: 'Buffet', item_role: 'primary_meal', price: 1450, serving_size: '1 person (unlimited)', included_people: 1, vat_included: 1, description: 'Lunch buffet, VAT included per official site; recheck seasonal changes', price_status: 'PUBLISHED', source: 'https://beyondbuffetbd.com/', last_verified: '2026-11-26' },
  { item_id: 'MENU-002', venue_id: 'PTP-036', item_name: 'Multi-Cuisine Dinner Buffet', category: 'Buffet', item_role: 'primary_meal', price: 1750, serving_size: '1 person (unlimited)', included_people: 1, vat_included: 1, description: 'Dinner buffet, VAT included per official site; recheck seasonal changes', price_status: 'PUBLISHED', source: 'https://beyondbuffetbd.com/', last_verified: '2026-11-26' },

  // Sultan's Dine - Gulshan (PTP-031)
  { item_id: 'MENU-003', venue_id: 'PTP-031', item_name: 'Basmati Mutton Kacchi (Half / Student)', category: 'Kacchi', item_role: 'primary_meal', price: 350, serving_size: '1 person', included_people: 1, vat_included: 1, description: 'Published half-plate range from ৳330–৳380', price_status: 'ESTIMATED', source: 'https://sultansdinebd.com/', last_verified: '2026-11-26' },
  { item_id: 'MENU-004', venue_id: 'PTP-031', item_name: 'Basmati Mutton Kacchi (1:1)', category: 'Kacchi', item_role: 'primary_meal', price: 535, serving_size: '1 person', included_people: 1, vat_included: 1, description: 'Standard 1:1 dine-in/delivery published rate', price_status: 'ESTIMATED', source: 'https://sultansdinebd.com/', last_verified: '2026-11-26' },
  { item_id: 'MENU-005', venue_id: 'PTP-031', item_name: 'Basmati Mutton Kacchi (1:3 Group)', category: 'Kacchi Platter', item_role: 'sharing_platter', price: 1459, serving_size: '3 persons', included_people: 3, vat_included: 1, description: 'Shareable 3-person Basmati Kacchi portion', price_status: 'ESTIMATED', source: 'https://sultansdinebd.com/', last_verified: '2026-11-26' },

  // Kacchi Bhai - Uttara (PTP-063), Baily Road (PTP-121), Mirpur 10 (PTP-122)
  ...['PTP-063', 'PTP-121', 'PTP-122'].flatMap((vId, idx) => [
    { item_id: `MENU-KB-${idx + 1}A`, venue_id: vId, item_name: 'Basmati Kacchi (1:1)', category: 'Kacchi', item_role: 'primary_meal', price: 330, serving_size: '1 person', included_people: 1, vat_included: 1, description: 'Traditional slow-cooked Basmati Mutton Kacchi (1:1)', price_status: 'PUBLISHED', source: 'https://kacchibhai.com/', last_verified: '2026-11-26' },
    { item_id: `MENU-KB-${idx + 1}B`, venue_id: vId, item_name: 'Special Mutton Tehari (1:1)', category: 'Tehari', item_role: 'primary_meal', price: 270, serving_size: '1 person', included_people: 1, vat_included: 1, description: 'Single-person Mutton Tehari plate', price_status: 'PUBLISHED', source: 'https://kacchibhai.com/', last_verified: '2026-11-26' },
    { item_id: `MENU-KB-${idx + 1}C`, venue_id: vId, item_name: 'Basmati Kacchi (1:3 Shareable)', category: 'Group Platter', item_role: 'sharing_platter', price: 980, serving_size: '3 persons', included_people: 3, vat_included: 1, description: 'Great value 3-friend shareable kacchi portion (~৳327/person)', price_status: 'PUBLISHED', source: 'https://kacchibhai.com/', last_verified: '2026-11-26' },
    { item_id: `MENU-KB-${idx + 1}D`, venue_id: vId, item_name: 'Borhani (Glass)', category: 'Beverage', item_role: 'addon_only', price: 70, serving_size: '1 glass', included_people: 1, vat_included: 1, description: 'Spiced yogurt drink add-on (excluded from base meal floor)', price_status: 'PUBLISHED', source: 'https://kacchibhai.com/', last_verified: '2026-11-26' },
  ]),

  // North End Coffee Roasters (PTP-003 & PTP-008)
  ...['PTP-003', 'PTP-008'].flatMap((vId, idx) => [
    { item_id: `MENU-NE-${idx + 1}A`, venue_id: vId, item_name: 'Americano / Espresso', category: 'Coffee', item_role: 'beverage', price: 190, serving_size: '1 cup', included_people: 1, vat_included: 1, description: 'Published specialty espresso/americano starting tier', price_status: 'ESTIMATED', source: 'https://northendcoffeesales.com/', last_verified: '2026-11-26' },
    { item_id: `MENU-NE-${idx + 1}B`, venue_id: vId, item_name: 'Cappuccino / Cafe Latte', category: 'Coffee', item_role: 'beverage', price: 280, serving_size: '1 cup', included_people: 1, vat_included: 1, description: 'Artisan milk coffee', price_status: 'ESTIMATED', source: 'https://northendcoffeesales.com/', last_verified: '2026-11-26' },
    { item_id: `MENU-NE-${idx + 1}C`, venue_id: vId, item_name: 'Fudge Brownie / Cinnamon Roll', category: 'Bakery', item_role: 'light_bite', price: 220, serving_size: '1 piece', included_people: 1, vat_included: 1, description: 'Fresh bakery item', price_status: 'ESTIMATED', source: 'https://northendcoffeesales.com/', last_verified: '2026-11-26' },
  ]),

  // Chillox - Dhanmondi (PTP-041), Bashundhara (PTP-120), Khilgaon (PTP-123)
  ...['PTP-041', 'PTP-120', 'PTP-123'].flatMap((vId, idx) => [
    { item_id: `MENU-CH-${idx + 1}A`, venue_id: vId, item_name: 'Classic Chicken / Beef Burger', category: 'Burgers', item_role: 'primary_meal', price: 195, serving_size: '1 person', included_people: 1, vat_included: 1, description: 'Indicative base burger price from public menu guides', price_status: 'ESTIMATED', source: 'https://bdfoodblog.com/', last_verified: '2026-11-26' },
    { item_id: `MENU-CH-${idx + 1}B`, venue_id: vId, item_name: 'Smokey BBQ Cheese Burger', category: 'Burgers', item_role: 'primary_meal', price: 265, serving_size: '1 person', included_people: 1, vat_included: 1, description: 'Popular mid-tier burger', price_status: 'ESTIMATED', source: 'https://bdfoodblog.com/', last_verified: '2026-11-26' },
    { item_id: `MENU-CH-${idx + 1}C`, venue_id: vId, item_name: 'Double Decker Burger', category: 'Burgers', item_role: 'primary_meal', price: 340, serving_size: '1 person', included_people: 1, vat_included: 1, description: 'Double patty burger', price_status: 'ESTIMATED', source: 'https://bdfoodblog.com/', last_verified: '2026-11-26' },
  ]),

  // Pizzaburg Gulshan (PTP-001)
  { item_id: 'MENU-PB-1A', venue_id: 'PTP-001', item_name: 'Juicy Bomb Burger', category: 'Burgers', item_role: 'primary_meal', price: 199, serving_size: '1 person', included_people: 1, vat_included: 1, description: 'Indicative item price from Foodee/public menu guides', price_status: 'ESTIMATED', source: 'https://foodee.bd/dhaka/gulshan', last_verified: '2026-11-26' },
  { item_id: 'MENU-PB-1B', venue_id: 'PTP-001', item_name: 'Medium Stuffed Crust Pizza (8–10")', category: 'Pizza', item_role: 'sharing_platter', price: 695, serving_size: '2–3 persons', included_people: 2, vat_included: 1, description: 'Shareable pizza for 2–3 friends', price_status: 'ESTIMATED', source: 'https://foodee.bd/dhaka/gulshan', last_verified: '2026-11-26' },

  // Takeout Panthapath (PTP-043) & Uttara (PTP-062)
  ...['PTP-043', 'PTP-062'].flatMap((vId, idx) => [
    { item_id: `MENU-TO-${idx + 1}A`, venue_id: vId, item_name: 'Beef Cheese Delight Burger', category: 'Burgers', item_role: 'primary_meal', price: 335, serving_size: '1 person', included_people: 1, vat_included: 1, description: 'Signature smash burger', price_status: 'ESTIMATED', source: 'https://bdtakeout.com/', last_verified: '2026-11-26' },
    { item_id: `MENU-TO-${idx + 1}B`, venue_id: vId, item_name: 'Cheese Loaded Fries (Shareable)', category: 'Sides', item_role: 'light_bite', price: 240, serving_size: '2 persons', included_people: 2, vat_included: 1, description: 'Shareable loaded fries', price_status: 'ESTIMATED', source: 'https://bdtakeout.com/', last_verified: '2026-11-26' },
  ]),

  // Star Kabab Dhanmondi Road 2 (PTP-042)
  { item_id: 'MENU-SK-1A', venue_id: 'PTP-042', item_name: 'Mutton Kacchi Biryani (Standard)', category: 'Biryani', item_role: 'primary_meal', price: 270, serving_size: '1 person', included_people: 1, vat_included: 1, description: 'Classic Star Kabab mutton kacchi', price_status: 'ESTIMATED', source: 'Public menu guide', last_verified: '2026-11-26' },
  { item_id: 'MENU-SK-1B', venue_id: 'PTP-042', item_name: 'Beef Seekh / Chicken Reshmi Kebab + 2 Paratha', category: 'Kebab', item_role: 'primary_meal', price: 210, serving_size: '1 person', included_people: 1, vat_included: 1, description: 'Charcoal kebab stick with two parathas', price_status: 'ESTIMATED', source: 'Public menu guide', last_verified: '2026-11-26' },
];

const ADDITIONAL_ACTIVITIES = [
  // Ahsan Manzil (PTP-083)
  { activity_id: 'ACT-AM-01', venue_id: 'PTP-083', activity_name: 'Museum Entry (Bangladeshi Adult)', pricing_unit: 'per_person', min_price: 40, max_price: 40, minimum_people: 1, maximum_people: 20, duration_minutes: 90, mandatory_fee: 0, equipment_fee: 0, price_status: 'PUBLISHED', source: 'https://ahsanmanzilticket.gov.bd/', last_verified: '2026-11-26' },
  { activity_id: 'ACT-AM-02', venue_id: 'PTP-083', activity_name: 'Museum Entry (Child 3–12 yrs)', pricing_unit: 'per_person', min_price: 20, max_price: 20, minimum_people: 1, maximum_people: 20, duration_minutes: 90, mandatory_fee: 0, equipment_fee: 0, price_status: 'PUBLISHED', source: 'https://ahsanmanzilticket.gov.bd/', last_verified: '2026-11-26' },

  // Liberation War Museum (PTP-085)
  { activity_id: 'ACT-LWM-01', venue_id: 'PTP-085', activity_name: 'Gallery Admission (Bangladeshi Adult)', pricing_unit: 'per_person', min_price: 50, max_price: 50, minimum_people: 1, maximum_people: 20, duration_minutes: 90, mandatory_fee: 0, equipment_fee: 0, price_status: 'PUBLISHED', source: 'Published museum admission schedule', last_verified: '2026-11-26' },
  { activity_id: 'ACT-LWM-02', venue_id: 'PTP-085', activity_name: 'Gallery Admission (Child / Student)', pricing_unit: 'per_person', min_price: 20, max_price: 20, minimum_people: 1, maximum_people: 20, duration_minutes: 90, mandatory_fee: 0, equipment_fee: 0, price_status: 'PUBLISHED', source: 'Published museum admission schedule', last_verified: '2026-11-26' },

  // Novo Theatre (PTP-084)
  { activity_id: 'ACT-NT-01', venue_id: 'PTP-084', activity_name: 'General Grounds & Exhibits Entry', pricing_unit: 'per_person', min_price: 30, max_price: 30, minimum_people: 1, maximum_people: 20, duration_minutes: 60, mandatory_fee: 0, equipment_fee: 0, price_status: 'PUBLISHED', source: 'Published Novo Theatre ticket schedule', last_verified: '2026-11-26' },
  { activity_id: 'ACT-NT-02', venue_id: 'PTP-084', activity_name: 'Planetarium Dome Space Show', pricing_unit: 'per_person', min_price: 100, max_price: 100, minimum_people: 1, maximum_people: 20, duration_minutes: 45, mandatory_fee: 30, equipment_fee: 0, price_status: 'PUBLISHED', source: 'Published Novo Theatre ticket schedule', last_verified: '2026-11-26' },
  { activity_id: 'ACT-NT-03', venue_id: 'PTP-084', activity_name: '5D Simulator / VR Ride', pricing_unit: 'per_person', min_price: 50, max_price: 50, minimum_people: 1, maximum_people: 10, duration_minutes: 20, mandatory_fee: 30, equipment_fee: 0, price_status: 'PUBLISHED', source: 'Published Novo Theatre ticket schedule', last_verified: '2026-11-26' },

  // NMST Agargaon (PTP-100)
  { activity_id: 'ACT-NMST-01', venue_id: 'PTP-100', activity_name: 'Science Galleries Entry', pricing_unit: 'per_person', min_price: 20, max_price: 20, minimum_people: 1, maximum_people: 20, duration_minutes: 90, mandatory_fee: 0, equipment_fee: 0, price_status: 'ESTIMATED', source: 'Secondary public guide', last_verified: '2026-11-26' },
  { activity_id: 'ACT-NMST-02', venue_id: 'PTP-100', activity_name: '4D / VR Show Add-on', pricing_unit: 'per_person', min_price: 20, max_price: 40, minimum_people: 1, maximum_people: 10, duration_minutes: 20, mandatory_fee: 20, equipment_fee: 0, price_status: 'ESTIMATED', source: 'Secondary public guide', last_verified: '2026-11-26' },

  // Clay Station Dhaka (PTP-069)
  { activity_id: 'ACT-CS-01', venue_id: 'PTP-069', activity_name: 'Freehand Clay Play / Pick & Paint (1 hr)', pricing_unit: 'per_person', min_price: 500, max_price: 800, minimum_people: 1, maximum_people: 8, duration_minutes: 60, mandatory_fee: 0, equipment_fee: 0, price_status: 'ESTIMATED', source: 'https://www.tbsnews.net/', last_verified: '2026-11-26' },
  { activity_id: 'ACT-CS-02', venue_id: 'PTP-069', activity_name: 'Wheel-Throwing Guided Pottery Session', pricing_unit: 'per_person', min_price: 800, max_price: 2200, minimum_people: 1, maximum_people: 6, duration_minutes: 90, mandatory_fee: 0, equipment_fee: 0, price_status: 'ESTIMATED', source: 'https://www.localoy.app/', last_verified: '2026-11-26' },

  // The Rage House Dhanmondi (PTP-097)
  { activity_id: 'ACT-RH-01', venue_id: 'PTP-097', activity_name: 'Solo Smash Package (10 min)', pricing_unit: 'per_person', min_price: 600, max_price: 600, minimum_people: 1, maximum_people: 1, duration_minutes: 15, mandatory_fee: 0, equipment_fee: 0, price_status: 'ESTIMATED', source: 'https://www.tbsnews.net/', last_verified: '2026-11-26' },
  { activity_id: 'ACT-RH-02', venue_id: 'PTP-097', activity_name: 'Duo Smash Package (2 People · 15 min)', pricing_unit: 'per_group', min_price: 1099, max_price: 1099, minimum_people: 2, maximum_people: 2, duration_minutes: 20, mandatory_fee: 0, equipment_fee: 0, price_status: 'ESTIMATED', source: 'https://www.tbsnews.net/', last_verified: '2026-11-26' },
  { activity_id: 'ACT-RH-03', venue_id: 'PTP-097', activity_name: 'Trio TV Smash Package (3 People · 20 min)', pricing_unit: 'per_group', min_price: 1600, max_price: 1600, minimum_people: 3, maximum_people: 3, duration_minutes: 25, mandatory_fee: 0, equipment_fee: 0, price_status: 'ESTIMATED', source: 'https://www.tbsnews.net/', last_verified: '2026-11-26' },

  // Free Outdoor Parks & Cultural Spaces
  { activity_id: 'ACT-FREE-01', venue_id: 'PTP-082', activity_name: 'Lakeside Walk & Rabindra Sarobar Steps', pricing_unit: 'free', min_price: 0, max_price: 0, minimum_people: 1, maximum_people: 20, duration_minutes: 90, mandatory_fee: 0, equipment_fee: 0, price_status: 'FREE', source: 'Public park access', last_verified: '2026-11-26' },
  { activity_id: 'ACT-FREE-02', venue_id: 'PTP-101', activity_name: 'Park Grounds & Independence Glass Tower Walk', pricing_unit: 'free', min_price: 0, max_price: 0, minimum_people: 1, maximum_people: 20, duration_minutes: 90, mandatory_fee: 0, equipment_fee: 0, price_status: 'FREE', source: 'Public park access', last_verified: '2026-11-26' },
  { activity_id: 'ACT-FREE-03', venue_id: 'PTP-103', activity_name: 'Open Reading Room & Book Browsing', pricing_unit: 'free', min_price: 0, max_price: 0, minimum_people: 1, maximum_people: 8, duration_minutes: 120, mandatory_fee: 0, equipment_fee: 0, price_status: 'FREE', source: 'https://bengalfoundation.org/', last_verified: '2026-11-26' },
  { activity_id: 'ACT-FREE-04', venue_id: 'PTP-104', activity_name: 'Book Browsing & Literary Lounge', pricing_unit: 'free', min_price: 0, max_price: 0, minimum_people: 1, maximum_people: 6, duration_minutes: 60, mandatory_fee: 0, equipment_fee: 0, price_status: 'FREE', source: 'https://pathakshamabesh.com/', last_verified: '2026-11-26' },
  { activity_id: 'ACT-FREE-05', venue_id: 'PTP-105', activity_name: 'Diabari Lakeside Sunset Walk', pricing_unit: 'free', min_price: 0, max_price: 0, minimum_people: 1, maximum_people: 15, duration_minutes: 90, mandatory_fee: 0, equipment_fee: 0, price_status: 'FREE', source: 'Public open space', last_verified: '2026-11-26' },
  { activity_id: 'ACT-FREE-06', venue_id: 'PTP-106', activity_name: 'Park Decks, Book Corner & Jogging Trail', pricing_unit: 'free', min_price: 0, max_price: 0, minimum_people: 1, maximum_people: 12, duration_minutes: 75, mandatory_fee: 0, equipment_fee: 0, price_status: 'FREE', source: 'DNCC public park record', last_verified: '2026-11-26' },
  { activity_id: 'ACT-FREE-07', venue_id: 'PTP-107', activity_name: 'TSC Courtyard & Curzon Hall Heritage Stroll', pricing_unit: 'free', min_price: 0, max_price: 0, minimum_people: 1, maximum_people: 15, duration_minutes: 90, mandatory_fee: 0, equipment_fee: 0, price_status: 'FREE', source: 'Public university landmark', last_verified: '2026-11-26' },
];

const INITIAL_OFFERS = [
  {
    offer_id: 'OFFER-001',
    venue_id: 'PTP-077',
    title: 'Sun–Wed Turf Slot 25% Promotional Discount',
    description: 'Official Top Turf listing advertises 25% off regular slot rates Sunday through Wednesday; confirm active validity when booking.',
    offer_type: 'deal',
    discount_type: 'percentage',
    discount_value: 25,
    start_date: '2026-11-01',
    end_date: '2026-12-31',
    is_student_verified: 0,
    terms: 'Subject to slot availability; confirm on topturfbd.com before booking.',
    source: 'https://topturfbd.com/',
    verification_status: 'PUBLISHED',
  },
  {
    offer_id: 'OFFER-002',
    venue_id: 'PTP-076',
    title: 'November Promotional Football / Cricket Turf Slot',
    description: 'Promotional slot rate listed at ৳2,000 (regular from ৳4,000) for November 2026 per official Uttara Turfx website.',
    offer_type: 'seasonal',
    discount_type: 'fixed_price',
    discount_value: 2000,
    start_date: '2026-11-01',
    end_date: '2026-11-30',
    is_student_verified: 0,
    terms: 'Valid 1–30 Nov 2026; slot duration to be confirmed directly with Uttara Turfx.',
    source: 'https://uttaraturfx.com/',
    verification_status: 'PUBLISHED',
  },
];

function mapSeedPriceUnit(unitStr) {
  const u = String(unitStr || '').toLowerCase();
  if (u.includes('free')) return 'free';
  if (u.includes('90-minute slot') || u.includes('per slot')) return 'per_slot';
  if (u.includes('lane/hour') || u.includes('lane')) return 'per_lane_hour';
  if (u.includes('per hour')) return 'per_hour';
  if (u.includes('per race') || u.includes('per game')) return 'per_game';
  if (u.includes('session') || u.includes('membership')) return 'per_session';
  return 'per_person';
}

function gmapsItemRole(item) {
  // Role from category + name only: descriptions like "burger with fries & 250ml beverage" must stay meals.
  const label = `${item.category} ${item.name}`.toLowerCase();
  const full = `${label} ${item.description}`.toLowerCase();
  const ratio = full.match(/\b1\s*:\s*(\d{1,2})\b/);
  const forN = full.match(/\b(?:for|serves)\s*(\d{1,2})\b/) || full.match(/\b(\d{1,2})\s*(?:person|persons|people|pax)\b/);
  const people = Math.min(10, Math.max(1, Number((ratio && ratio[1]) || (forN && forN[1]) || 1)));
  if (people > 1 || /\b(platter|family|sharing|bucket)\b|combo for/.test(label)) return { role: 'sharing_platter', people: Math.max(people, 2) };
  if (/\b(drinks?|beverages?|shakes?|milk ?shakes?|coffee|latte|cappuccino|espresso|americano|mocha|tea|lassi|juices?|soda|mojitos?|smoothies?|water|borhani|sorbot|sharbat|frappe|faluda)\b/.test(label)) return { role: 'beverage', people: 1 };
  if (/\b(desserts?|cakes?|ice ?cream|brownies?|pastr(y|ies)|firni|sides?|fries|sauces?|dips?|extras?|add[- ]?ons?|salads?|soups?|chatni|chutney|naan|paratha|roti|starters?|appetizers?|toppings?|raita)\b/.test(label)) return { role: 'light_bite', people: 1 };
  return { role: 'primary_meal', people: 1 };
}

function main() {
  const seedPackDir = path.join(ROOT, 'dataset', 'paid_to_pause_research_pack');
  const venuesSeedCsv = fs.readFileSync(path.join(seedPackDir, 'venues_seed.csv'), 'utf8');
  const priceItemsSeedCsv = fs.readFileSync(path.join(seedPackDir, 'price_items_seed.csv'), 'utf8');
  const sourcesSeedCsv = fs.readFileSync(path.join(seedPackDir, 'source_registry.csv'), 'utf8');

  const parsedVenuesSeed = parseCsv(venuesSeedCsv).rows;
  const parsedPriceItemsSeed = parseCsv(priceItemsSeedCsv).rows;
  const parsedSourcesSeed = parseCsv(sourcesSeedCsv).rows;

  const venuesMap = new Map();
  const venueNameLookup = new Map();
  const usedSlugs = new Set();

  const makeUniqueSlug = (name, area) => {
    let base = slugify(name);
    if (usedSlugs.has(base)) {
      base = slugify(`${name}-${area}`);
    }
    let candidate = base;
    let n = 2;
    while (usedSlugs.has(candidate)) {
      candidate = `${base}-${n}`;
      n += 1;
    }
    usedSlugs.add(candidate);
    return candidate;
  };

  // 1. Transform all 92 seed venues
  for (const { data } of parsedVenuesSeed) {
    const venueId = data.venue_id;
    const areaObj = matchArea(data.area);
    const offset = deterministicOffset(venueId);
    const enrich = SEED_ENRICHMENTS[venueId] || {};

    const rawStatus = data.price_status;
    const isMall = String(data.venue_type).includes('shopping_mall');
    let priceStatus = normalizePriceStatus(rawStatus);
    if (isMall && priceStatus === PRICE_STATUSES.FREE) {
      priceStatus = PRICE_STATUSES.UNKNOWN; // Malls have free entry, not free spending!
    }

    const isGenuinelyFree = !isMall && rawStatus === 'free_entry' ? 1 : 0;
    const entryFee = rawStatus === 'free_entry' ? 0 : null;

    const minKnown = data.minimum_known_bdt !== '' ? Number(data.minimum_known_bdt) : null;
    const maxKnown = data.maximum_known_bdt !== '' ? Number(data.maximum_known_bdt) : null;

    const venue = {
      venue_id: venueId,
      slug: makeUniqueSlug(data.venue_name, data.area),
      name: data.venue_name,
      category: mapSeedCategory(data.venue_type, data.category_tags),
      subcategory: data.category_tags || data.venue_type,
      category_tags_json: JSON.stringify(
        String(data.category_tags || '')
          .split(';')
          .map((t) => t.trim())
          .filter(Boolean)
      ),
      area_id: areaObj.id,
      area: areaObj.name,
      address: enrich.address || `${data.area}, Dhaka`,
      latitude: enrich.latitude !== undefined ? enrich.latitude : Number((areaObj.lat + offset.dLat).toFixed(5)),
      longitude: enrich.longitude !== undefined ? enrich.longitude : Number((areaObj.lng + offset.dLng).toFixed(5)),
      coord_precision: enrich.coord_precision || 'area_centroid',
      google_place_id: data.google_place_id || '',
      phone: '',
      website: enrich.website || (data.discovery_source.toLowerCase().includes('official') ? data.source_url : ''),
      social_url: '',
      opening_hours: enrich.opening_hours || '',
      opening_hours_json: '',
      opening_hours_source: enrich.opening_hours_source || '',
      description: enrich.description || data.price_notes || `${data.venue_name} in ${data.area}, Dhaka.`,
      indoor_outdoor: enrich.indoor_outdoor || (isGenuinelyFree ? 'outdoor' : 'indoor'),
      suitable_group_min: enrich.suitable_group_min || 1,
      suitable_group_max: enrich.suitable_group_max || 8,
      estimated_duration_min: enrich.estimated_duration_min || 90,
      student_friendly: (minKnown !== null && minKnown > 1000) ? 0 : 1,
      student_discount_verified: 0,
      student_discount_notes: '',
      accessibility_notes: '',
      cover_image_url: '',
      price_status: enrich.price_status || priceStatus,
      is_genuinely_free: enrich.is_genuinely_free !== undefined ? enrich.is_genuinely_free : isGenuinelyFree,
      entry_fee_bdt: enrich.entry_fee_bdt !== undefined ? enrich.entry_fee_bdt : entryFee,
      computed_min_spend_bdt: enrich.computed_min_spend_bdt ?? (priceStatus === PRICE_STATUSES.PUBLISHED ? minKnown : null),
      indicative_min_bdt: enrich.indicative_min_bdt ?? (priceStatus === PRICE_STATUSES.ESTIMATED ? minKnown : null),
      indicative_max_bdt: enrich.indicative_max_bdt ?? maxKnown,
      price_unit_label: data.price_unit || 'per person',
      vat_percent: venueId === 'PTP-078' ? 4 : 0,
      vat_included: venueId === 'PTP-078' ? 0 : 1,
      service_charge_percent: 0,
      min_order_bdt: null,
      price_notes: data.price_notes || '',
      source: data.discovery_source || '',
      source_url: enrich.source_url || data.source_url || '',
      source_type: data.discovery_source.toLowerCase().includes('official') ? 'official_website' : 'directory_lead',
      last_verified: enrich.last_verified || data.last_checked || '2026-11-26',
      curated_score: isGenuinelyFree || priceStatus === PRICE_STATUSES.PUBLISHED ? 86 : 76,
      popularity_score: 78,
      operating_status: 'open',
      publication_status: enrich.publication_status || 'published',
      manual_verification_required: 1,
      manual_fields_needed: data.manual_fields_needed || '',
    };

    venuesMap.set(venueId, venue);
    venueNameLookup.set(venue.name.toLowerCase(), venueId);
  }

  // 2. Add 33 Phase 1 Expanded Venues
  for (const extra of ADDITIONAL_VENUES) {
    const areaObj = matchArea(extra.area);
    const offset = deterministicOffset(extra.venue_id);
    const tags = String(extra.subcategory || '')
      .split(';')
      .map((t) => t.trim())
      .filter(Boolean);

    const venue = {
      venue_id: extra.venue_id,
      slug: makeUniqueSlug(extra.name, extra.area),
      name: extra.name,
      category: extra.category,
      subcategory: extra.subcategory,
      category_tags_json: JSON.stringify(tags),
      area_id: areaObj.id,
      area: areaObj.name,
      address: extra.address,
      latitude: extra.latitude !== undefined ? extra.latitude : Number((areaObj.lat + offset.dLat).toFixed(5)),
      longitude: extra.longitude !== undefined ? extra.longitude : Number((areaObj.lng + offset.dLng).toFixed(5)),
      coord_precision: extra.coord_precision || 'area_centroid',
      google_place_id: '',
      phone: '',
      website: extra.source.startsWith('http') ? extra.source : '',
      social_url: '',
      opening_hours: '',
      opening_hours_json: '',
      opening_hours_source: '',
      description: extra.description,
      indoor_outdoor: extra.indoor_outdoor || 'indoor',
      suitable_group_min: extra.suitable_group_min || 1,
      suitable_group_max: extra.suitable_group_max || 8,
      estimated_duration_min: extra.estimated_duration_min || 90,
      student_friendly: 1,
      student_discount_verified: 0,
      student_discount_notes: '',
      accessibility_notes: '',
      cover_image_url: '',
      price_status: extra.price_status,
      is_genuinely_free: extra.is_genuinely_free || 0,
      entry_fee_bdt: extra.entry_fee_bdt !== undefined ? extra.entry_fee_bdt : null,
      computed_min_spend_bdt: extra.computed_min_spend_bdt !== undefined ? extra.computed_min_spend_bdt : null,
      indicative_min_bdt: extra.indicative_min_bdt ?? null,
      indicative_max_bdt: extra.indicative_max_bdt ?? null,
      price_unit_label: extra.is_genuinely_free ? 'free entry' : 'per person',
      vat_percent: 0,
      vat_included: 1,
      service_charge_percent: 0,
      min_order_bdt: null,
      price_notes: '',
      source: extra.source,
      source_url: extra.source.startsWith('http') ? extra.source : '',
      source_type: extra.source.startsWith('http') ? 'secondary_media' : 'directory_lead',
      last_verified: extra.last_verified,
      curated_score: extra.is_genuinely_free ? 88 : 79,
      popularity_score: 80,
      operating_status: 'open',
      publication_status: 'published',
      manual_verification_required: 0,
      manual_fields_needed: '',
    };

    venuesMap.set(venue.venue_id, venue);
    venueNameLookup.set(venue.name.toLowerCase(), venue.venue_id);
  }

  // 2b. Add Discovered Dhaka Restaurants (scraped via Google Maps)
  const discoveredPath = path.join(seedPackDir, 'discovered_restaurants.json');
  const estimatesPath = path.join(seedPackDir, 'verified_estimates.json');
  const verifiedEstimates = fs.existsSync(estimatesPath)
    ? JSON.parse(fs.readFileSync(estimatesPath, 'utf8'))
    : { unknownVenueEstimates: {}, discoveredRestaurantEstimates: {} };

  if (fs.existsSync(discoveredPath)) {
    const discovered = JSON.parse(fs.readFileSync(discoveredPath, 'utf8'));
    for (const d of discovered) {
      if (venuesMap.has(d.venue_id)) continue;
      const areaObj = matchArea(d.area);
      const offset = deterministicOffset(d.venue_id);
      const tags = String(d.subcategory || '')
        .split(';')
        .map((t) => t.trim())
        .filter(Boolean);
      const est = verifiedEstimates.discoveredRestaurantEstimates?.[d.venue_id];

      const venue = {
        venue_id: d.venue_id,
        slug: makeUniqueSlug(d.name, d.area),
        name: d.name,
        category: d.category || 'food',
        subcategory: d.subcategory || 'restaurant',
        category_tags_json: JSON.stringify(tags),
        area_id: areaObj.id,
        area: areaObj.name,
        address: d.address || `${d.area}, Dhaka`,
        latitude: Number.isFinite(Number(d.latitude)) && d.latitude !== null ? Number(d.latitude) : Number((areaObj.lat + offset.dLat).toFixed(5)),
        longitude: Number.isFinite(Number(d.longitude)) && d.longitude !== null ? Number(d.longitude) : Number((areaObj.lng + offset.dLng).toFixed(5)),
        coord_precision: Number.isFinite(Number(d.latitude)) && d.latitude !== null ? 'exact' : 'area_centroid',
        google_place_id: '',
        phone: '',
        website: '',
        social_url: '',
        opening_hours: '',
        opening_hours_json: '',
        opening_hours_source: '',
        description: `Popular ${tags.slice(0, 2).join(' & ') || 'dining'} spot in ${areaObj.name}, Dhaka.`,
        indoor_outdoor: 'indoor',
        suitable_group_min: 1,
        suitable_group_max: 8,
        estimated_duration_min: 90,
        student_friendly: (est?.min ?? 400) <= 600 ? 1 : 0,
        student_discount_verified: 0,
        student_discount_notes: '',
        accessibility_notes: '',
        cover_image_url: d.cover_image_url || '',
        price_status: PRICE_STATUSES.ESTIMATED,
        is_genuinely_free: 0,
        entry_fee_bdt: null,
        computed_min_spend_bdt: null,
        indicative_min_bdt: d.price_min_bdt ?? est?.min ?? 300,
        indicative_max_bdt: d.price_max_bdt ?? est?.max ?? 800,
        price_unit_label: 'per person',
        vat_percent: 0,
        vat_included: 1,
        service_charge_percent: 0,
        min_order_bdt: null,
        price_notes: 'Scraped from Google Maps with Dhaka menu estimates.',
        source: 'Google Maps',
        source_url: d.gmaps_url || '',
        source_type: 'directory_lead',
        last_verified: (d.scraped_at || '2026-12-09').slice(0, 10),
        curated_score: 82,
        popularity_score: 82,
        operating_status: 'open',
        publication_status: 'published',
        manual_verification_required: 0,
        manual_fields_needed: '',
        google_rating: d.rating ?? null,
        google_reviews: d.reviews ?? null,
        google_maps_url: d.gmaps_url || '',
        google_price_range: d.price_range_label || '',
      };

      venuesMap.set(venue.venue_id, venue);
      venueNameLookup.set(venue.name.toLowerCase(), venue.venue_id);
    }
  }

  // 3. Transform 34 Seed Price Items -> Activities or Menu Items
  const allActivities = [];
  const allMenuItems = [...RESEARCHED_MENU_ITEMS];

  for (const { data } of parsedPriceItemsSeed) {
    // Beyond Buffet lunch/dinner already added to menu_items above
    if (data.price_item_id === 'PRICE-029' || data.price_item_id === 'PRICE-030') continue;

    let venueId = venueNameLookup.get(data.venue_name.toLowerCase());
    if (!venueId) {
      for (const [vName, vId] of venueNameLookup.entries()) {
        if (vName.includes(data.venue_name.toLowerCase()) || data.venue_name.toLowerCase().includes(vName)) {
          venueId = vId;
          break;
        }
      }
    }
    if (!venueId) continue;

    // Entry ticket at Toggi Fun World (PRICE-001) sets venue entry_fee_bdt = 150
    if (data.price_item_id === 'PRICE-001') {
      const toggi = venuesMap.get(venueId);
      if (toggi) toggi.entry_fee_bdt = 150;
    }

    let minPrice = data.price_bdt !== '' ? Number(data.price_bdt) : null;
    let maxPrice = minPrice;

    // Parse explicit ranges in seed pack when price_bdt is blank (e.g. PRICE-032 "reported ৳400–৳600/session", PRICE-033 "৳1,500–৳2,000/lane/hour")
    if (minPrice === null && data.price_unit) {
      const nums = String(data.price_unit).replace(/,/g, '').match(/\d+/g);
      if (nums && nums.length >= 2) {
        minPrice = Number(nums[0]);
        maxPrice = Number(nums[1]);
      } else if (nums && nums.length === 1) {
        minPrice = Number(nums[0]);
        maxPrice = minPrice;
      }
    }

    const pricingUnit = mapSeedPriceUnit(data.price_unit);
    const isSlotOrLane = pricingUnit === 'per_slot' || pricingUnit === 'per_lane_hour' || pricingUnit === 'per_hour';

    allActivities.push({
      activity_id: data.price_item_id,
      venue_id: venueId,
      activity_name: data.item_or_activity,
      activity_category: venuesMap.get(venueId)?.category || 'recreation',
      pricing_unit: pricingUnit,
      min_price: minPrice,
      max_price: maxPrice,
      minimum_people: isSlotOrLane ? 2 : 1,
      maximum_people: pricingUnit === 'per_slot' ? 14 : (pricingUnit === 'per_lane_hour' ? 6 : (pricingUnit === 'per_hour' ? 4 : 8)),
      duration_minutes: pricingUnit === 'per_slot' ? 90 : 60,
      mandatory_fee: (venueId === 'PTP-066' && data.price_item_id !== 'PRICE-001') ? 0 : 0,
      equipment_fee: 0,
      is_addon_only: data.price_item_id === 'PRICE-001' || data.price_item_id === 'PRICE-026' ? 1 : 0,
      conditions: data.conditions || '',
      price_status: pricingUnit === 'free' ? PRICE_STATUSES.FREE : normalizePriceStatus(data.source_confidence),
      source: data.source_url || '',
      last_verified: data.checked_on || '2026-11-26',
    });
  }

  for (const extraAct of ADDITIONAL_ACTIVITIES) {
    allActivities.push({
      activity_category: venuesMap.get(extraAct.venue_id)?.category || 'recreation',
      is_addon_only: 0,
      conditions: '',
      ...extraAct,
    });
  }

  // 3b. Merge polite Google Maps scrape (exact coords, rating, crowd "price per person", listed menu)
  const gmapsPath = path.join(seedPackDir, 'gmaps_listings.csv');
  const gmapsMenuPath = path.join(seedPackDir, 'gmaps_menu_items.csv');
  if (fs.existsSync(gmapsPath)) {
    const num = (x) => (x === '' || x === undefined || x === null ? null : Number(x));
    const menuByVenue = new Map();
    if (fs.existsSync(gmapsMenuPath)) {
      for (const { data: m } of parseCsv(fs.readFileSync(gmapsMenuPath, 'utf8')).rows) {
        if (!menuByVenue.has(m.venue_id)) menuByVenue.set(m.venue_id, []);
        menuByVenue.get(m.venue_id).push({ category: m.menu_category, name: m.item_name, description: m.description || '', price: num(m.price_bdt) });
      }
    }
    const listings = parseCsv(fs.readFileSync(gmapsPath, 'utf8')).rows.map(({ data: r }) => ({
      venue_id: r.venue_id,
      address: r.address,
      lat: num(r.latitude),
      lng: num(r.longitude),
      rating: num(r.rating),
      reviews: num(r.reviews),
      url: r.gmaps_url,
      cover_image_url: r.cover_image_url || '',
      scraped_at: r.scraped_at,
      price: r.price_min_bdt !== '' ? { label: r.price_range_label, min: num(r.price_min_bdt), max: num(r.price_max_bdt) } : null,
      menu: menuByVenue.get(r.venue_id) || [],
    }));
    for (const g of listings) {
      const venue = venuesMap.get(g.venue_id);
      if (!venue) continue;
      if (Number.isFinite(g.lat) && Number.isFinite(g.lng)) {
        venue.latitude = g.lat;
        venue.longitude = g.lng;
        venue.coord_precision = 'exact';
      }
      if (g.address && (!venue.address || /^[^,]+, Dhaka$/.test(venue.address))) venue.address = g.address;
      if (g.cover_image_url) venue.cover_image_url = g.cover_image_url;
      venue.google_rating = g.rating ?? null;
      venue.google_reviews = g.reviews ?? null;
      venue.google_maps_url = g.url || '';
      if (g.price) {
        venue.google_price_range = g.price.label;
        if (venue.indicative_min_bdt == null) {
          // Google's lowest bucket is "৳1–200" (= under ৳200); budget-first, so use the conservative upper bound.
          venue.indicative_min_bdt = g.price.min <= 1 && g.price.max ? g.price.max : g.price.min;
          venue.indicative_max_bdt = g.price.max ?? null;
        }
      }

      const hasResearchedMenu = allMenuItems.some((m) => m.venue_id === g.venue_id);
      if (hasResearchedMenu || !g.menu?.length) continue;
      const roles = g.menu.map((m) => gmapsItemRole(m));
      const hasMeal = roles.some((r) => r.role === 'primary_meal' || r.role === 'sharing_platter');
      g.menu.forEach((m, idx) => {
        let { role, people } = roles[idx];
        // In restaurants, drinks/desserts/sides must not define the "from ৳X" floor.
        if (hasMeal && (role === 'beverage' || role === 'light_bite')) role = 'addon_only';
        // Sanity floor: anything far below the crowd-reported per-person minimum is not a realistic visit cost.
        const floor = Math.max(hasMeal ? 120 : 60, 0.4 * (g.price?.min || 0));
        if (m.price / people < floor) role = 'addon_only';
        const generic = m.name.length <= 12 && !/[a-z]{4,}\s+[a-z]{3,}/i.test(m.name);
        allMenuItems.push({
          item_id: `MENU-GM-${g.venue_id.replace('PTP-', '')}-${String(idx + 1).padStart(2, '0')}`,
          venue_id: g.venue_id,
          item_name: generic ? `${m.category} – ${m.name}` : m.name,
          category: m.category,
          item_role: role,
          price: m.price,
          serving_size: people > 1 ? `${people} persons` : '1 person',
          included_people: people,
          vat_included: 1,
          description: [m.description, 'Listed on Google Maps menu; may reflect delivery-app pricing'].filter(Boolean).join(' · ').slice(0, 300),
          price_status: PRICE_STATUSES.PUBLISHED,
          source: g.url || 'Google Maps',
          last_verified: g.scraped_at.slice(0, 10),
        });
      });
    }
  }

  // 3c. Apply verified Dhaka estimates for all previously UNKNOWN venues and newly discovered restaurants
  for (const [vid, est] of Object.entries(verifiedEstimates.unknownVenueEstimates || {})) {
    const venue = venuesMap.get(vid);
    if (!venue) continue;
    venue.price_status = est.price_status || PRICE_STATUSES.ESTIMATED;
    if (est.is_genuinely_free !== undefined) venue.is_genuinely_free = est.is_genuinely_free;
    if (est.entry_fee_bdt !== undefined) venue.entry_fee_bdt = est.entry_fee_bdt;
    if (est.computed_min_spend_bdt !== undefined) venue.computed_min_spend_bdt = est.computed_min_spend_bdt;
    if (est.indicative_min_bdt !== undefined) venue.indicative_min_bdt = est.indicative_min_bdt;
    if (est.indicative_max_bdt !== undefined) venue.indicative_max_bdt = est.indicative_max_bdt;
    if (est.price_unit_label) venue.price_unit_label = est.price_unit_label;
    if (est.price_notes) venue.price_notes = est.price_notes;
    venue.publication_status = 'published';
    venue.operating_status = 'open';
    venue.manual_verification_required = 0;

    if (Array.isArray(est.menu_items) && !allMenuItems.some((m) => m.venue_id === vid)) {
      est.menu_items.forEach((m, idx) => {
        allMenuItems.push({
          item_id: `MENU-EST-${vid.replace('PTP-', '')}-${String(idx + 1).padStart(2, '0')}`,
          venue_id: vid,
          item_name: m.name,
          category: m.category || 'Menu',
          item_role: 'primary_meal',
          price: m.price,
          serving_size: m.serving_size || '1 person',
          included_people: m.included_people || 1,
          vat_included: 1,
          description: 'Estimated Dhaka menu price.',
          price_status: PRICE_STATUSES.ESTIMATED,
          source: venue.google_maps_url || 'Dhaka market estimate',
          last_verified: '2026-12-09',
        });
      });
    }
    if (Array.isArray(est.activities) && !allActivities.some((a) => a.venue_id === vid)) {
      est.activities.forEach((a, idx) => {
        allActivities.push({
          activity_id: `ACT-EST-${vid.replace('PTP-', '')}-${String(idx + 1).padStart(2, '0')}`,
          venue_id: vid,
          activity_name: a.name,
          activity_category: venue.category || 'recreation',
          pricing_unit: a.pricing_unit || 'per_person',
          min_price: a.min_price,
          max_price: a.max_price ?? a.min_price,
          minimum_people: 1,
          maximum_people: 6,
          duration_minutes: 60,
          mandatory_fee: 0,
          equipment_fee: 0,
          is_addon_only: 0,
          conditions: 'Estimated Dhaka rate',
          price_status: a.price_status || PRICE_STATUSES.ESTIMATED,
          source: venue.google_maps_url || 'Dhaka market estimate',
          last_verified: '2026-12-09',
        });
      });
    }
  }

  for (const [vid, est] of Object.entries(verifiedEstimates.discoveredRestaurantEstimates || {})) {
    const venue = venuesMap.get(vid);
    if (!venue) continue;
    if (!allMenuItems.some((m) => m.venue_id === vid) && Array.isArray(est.items)) {
      est.items.forEach(([name, category, price], idx) => {
        allMenuItems.push({
          item_id: `MENU-DSC-${vid.replace('PTP-', '')}-${String(idx + 1).padStart(2, '0')}`,
          venue_id: vid,
          item_name: name,
          category,
          item_role: 'primary_meal',
          price,
          serving_size: '1 person',
          included_people: 1,
          vat_included: 1,
          description: 'Estimated Dhaka menu price.',
          price_status: PRICE_STATUSES.ESTIMATED,
          source: venue.google_maps_url || 'Google Maps / Dhaka estimate',
          last_verified: '2026-12-09',
        });
      });
    }
  }

  // 4. Recompute every venue's realistic minimum spend deterministically using shared pricingEngine!
  for (const venue of venuesMap.values()) {
    venue.publication_status = 'published';
    venue.operating_status = 'open';
    const vMenus = allMenuItems.filter((m) => m.venue_id === venue.venue_id);
    const vActs = allActivities.filter((a) => a.venue_id === venue.venue_id);
    const summary = computeVenueSpendSummary(venue, vMenus, vActs);
    venue.price_status = summary.priceStatus;
    venue.computed_min_spend_bdt = summary.reliableMinSpendBdt;
    if (summary.indicativeMinBdt !== null) venue.indicative_min_bdt = summary.indicativeMinBdt;
    if (summary.indicativeMaxBdt !== null) venue.indicative_max_bdt = summary.indicativeMaxBdt;
  }

  // 5. Price Sources Registry
  const allPriceSources = [];
  parsedSourcesSeed.forEach(({ data }, idx) => {
    allPriceSources.push({
      source_id: `SRC-${String(idx + 1).padStart(3, '0')}`,
      entity_type: 'directory_reference',
      entity_id: 'GLOBAL',
      source_url: data.source_url,
      source_type: data.source_name.toLowerCase().includes('official') ? 'official_website' : 'directory_lead',
      verification_method: 'seed_registry',
      checked_at: '2026-11-26',
      notes: `${data.source_name}: ${data.usage_notes}`,
    });
  });

  let vSrcCounter = allPriceSources.length + 1;
  for (const v of venuesMap.values()) {
    if (v.source_url) {
      allPriceSources.push({
        source_id: `SRC-${String(vSrcCounter).padStart(3, '0')}`,
        entity_type: 'venue',
        entity_id: v.venue_id,
        source_url: v.source_url,
        source_type: v.source_type || 'directory_lead',
        verification_method: 'web_research',
        checked_at: v.last_verified || '2026-11-26',
        notes: v.source || '',
      });
      vSrcCounter += 1;
    }
  }

  // 6. Write Blank Templates (`data/templates/`) & Populated Canonical CSVs (`data/imports/`)
  const templatesDir = path.join(ROOT, 'data', 'templates');
  const importsDir = path.join(ROOT, 'data', 'imports');
  const exportsDir = path.join(ROOT, 'data', 'exports');
  const seedSqlDir = path.join(ROOT, 'database', 'seed');

  fs.mkdirSync(templatesDir, { recursive: true });
  fs.mkdirSync(importsDir, { recursive: true });
  fs.mkdirSync(exportsDir, { recursive: true });
  fs.mkdirSync(seedSqlDir, { recursive: true });
  fs.writeFileSync(path.join(exportsDir, '.gitkeep'), '');

  for (const [entityName, cols] of Object.entries(CSV_TEMPLATES)) {
    fs.writeFileSync(path.join(templatesDir, `${entityName}.csv`), serializeCsv(cols, []));
  }

  const allVenuesList = Array.from(venuesMap.values());
  fs.writeFileSync(path.join(importsDir, 'venues.csv'), serializeCsv(CSV_TEMPLATES.venues, allVenuesList));
  fs.writeFileSync(path.join(importsDir, 'menu_items.csv'), serializeCsv(CSV_TEMPLATES.menu_items, allMenuItems));
  fs.writeFileSync(path.join(importsDir, 'activities.csv'), serializeCsv(CSV_TEMPLATES.activities, allActivities));
  fs.writeFileSync(path.join(importsDir, 'offers.csv'), serializeCsv(CSV_TEMPLATES.offers, INITIAL_OFFERS));
  fs.writeFileSync(path.join(importsDir, 'price_sources.csv'), serializeCsv(CSV_TEMPLATES.price_sources, allPriceSources));

  // 7. Emit deterministic `database/seed/seed.sql`
  const sqlLines = [
    '-- ============================================================================',
    '-- Auto-compiled Dhaka Seed Dataset for Paid to Pause (scripts/buildSeedSql.mjs)',
    '-- ============================================================================',
    'PRAGMA foreign_keys = OFF;',
    'DELETE FROM price_sources;',
    'DELETE FROM offers;',
    'DELETE FROM activities;',
    'DELETE FROM menu_items;',
    'DELETE FROM venues;',
    'DELETE FROM campuses;',
    'DELETE FROM categories;',
    'DELETE FROM areas;',
    'PRAGMA foreign_keys = ON;',
    '',
  ];

  for (const a of DHAKA_AREAS) {
    sqlLines.push(
      `INSERT INTO areas (area_id, slug, name, priority_tier, parent_zone, center_lat, center_lng) VALUES (${sqlVal(a.id)}, ${sqlVal(slugify(a.name))}, ${sqlVal(a.name)}, ${a.tier}, ${sqlVal(a.zone)}, ${a.lat}, ${a.lng});`
    );
  }

  let catOrder = 1;
  for (const grp of CATEGORY_GROUPS) {
    for (const sub of grp.subcategories) {
      const cSlug = slugify(`${grp.slug}-${sub}`);
      sqlLines.push(
        `INSERT INTO categories (category_id, slug, group_slug, group_name, name, sort_order) VALUES (${sqlVal(`CAT-${String(catOrder).padStart(3, '0')}`)}, ${sqlVal(cSlug)}, ${sqlVal(grp.slug)}, ${sqlVal(grp.name)}, ${sqlVal(sub)}, ${catOrder});`
      );
      catOrder += 1;
    }
  }

  for (const c of CAMPUSES) {
    sqlLines.push(
      `INSERT INTO campuses (campus_id, slug, short_name, full_name, area_id, latitude, longitude, default_radius_km, student_hangout_notes, transport_hub_notes) VALUES (${sqlVal(c.id)}, ${sqlVal(c.slug)}, ${sqlVal(c.short_name)}, ${sqlVal(c.full_name)}, ${sqlVal(c.area_id)}, ${c.lat}, ${c.lng}, ${c.radius_km}, ${sqlVal(c.hangout_notes)}, ${sqlVal(c.transport_notes)});`
    );
  }

  for (const v of allVenuesList) {
    sqlLines.push(
      `INSERT INTO venues (venue_id, slug, name, category, subcategory, category_tags_json, area_id, area, address, latitude, longitude, coord_precision, google_place_id, phone, website, opening_hours, opening_hours_source, description, indoor_outdoor, suitable_group_min, suitable_group_max, estimated_duration_min, student_friendly, student_discount_verified, cover_image_url, price_status, is_genuinely_free, entry_fee_bdt, computed_min_spend_bdt, indicative_min_bdt, indicative_max_bdt, price_unit_label, vat_percent, vat_included, service_charge_percent, price_notes, source, source_url, source_type, last_verified, curated_score, popularity_score, operating_status, publication_status, manual_verification_required, manual_fields_needed, google_rating, google_reviews, google_maps_url, google_price_range) VALUES (${sqlVal(v.venue_id)}, ${sqlVal(v.slug)}, ${sqlVal(v.name)}, ${sqlVal(v.category)}, ${sqlVal(v.subcategory)}, ${sqlVal(v.category_tags_json)}, ${sqlVal(v.area_id)}, ${sqlVal(v.area)}, ${sqlVal(v.address)}, ${sqlVal(v.latitude)}, ${sqlVal(v.longitude)}, ${sqlVal(v.coord_precision)}, ${sqlVal(v.google_place_id)}, ${sqlVal(v.phone)}, ${sqlVal(v.website)}, ${sqlVal(v.opening_hours)}, ${sqlVal(v.opening_hours_source)}, ${sqlVal(v.description)}, ${sqlVal(v.indoor_outdoor)}, ${v.suitable_group_min}, ${v.suitable_group_max}, ${v.estimated_duration_min}, ${v.student_friendly}, ${v.student_discount_verified}, ${sqlVal(v.cover_image_url)}, ${sqlVal(v.price_status)}, ${v.is_genuinely_free}, ${sqlVal(v.entry_fee_bdt)}, ${sqlVal(v.computed_min_spend_bdt)}, ${sqlVal(v.indicative_min_bdt)}, ${sqlVal(v.indicative_max_bdt)}, ${sqlVal(v.price_unit_label)}, ${v.vat_percent}, ${v.vat_included}, ${v.service_charge_percent}, ${sqlVal(v.price_notes)}, ${sqlVal(v.source)}, ${sqlVal(v.source_url)}, ${sqlVal(v.source_type)}, ${sqlVal(v.last_verified)}, ${v.curated_score}, ${v.popularity_score}, ${sqlVal(v.operating_status)}, ${sqlVal(v.publication_status)}, ${v.manual_verification_required}, ${sqlVal(v.manual_fields_needed)}, ${sqlVal(v.google_rating)}, ${sqlVal(v.google_reviews)}, ${sqlVal(v.google_maps_url)}, ${sqlVal(v.google_price_range)});`
    );
  }

  for (const m of allMenuItems) {
    sqlLines.push(
      `INSERT INTO menu_items (item_id, venue_id, item_name, category, item_role, price, currency, serving_size, included_people, vat_included, description, price_status, source, last_verified) VALUES (${sqlVal(m.item_id)}, ${sqlVal(m.venue_id)}, ${sqlVal(m.item_name)}, ${sqlVal(m.category)}, ${sqlVal(m.item_role)}, ${sqlVal(m.price)}, ${sqlVal(m.currency || 'BDT')}, ${sqlVal(m.serving_size)}, ${m.included_people || 1}, ${m.vat_included ?? 1}, ${sqlVal(m.description)}, ${sqlVal(m.price_status)}, ${sqlVal(m.source)}, ${sqlVal(m.last_verified)});`
    );
  }

  for (const a of allActivities) {
    sqlLines.push(
      `INSERT INTO activities (activity_id, venue_id, activity_name, activity_category, pricing_unit, min_price, max_price, minimum_people, maximum_people, duration_minutes, mandatory_fee, equipment_fee, is_addon_only, conditions, price_status, source, last_verified) VALUES (${sqlVal(a.activity_id)}, ${sqlVal(a.venue_id)}, ${sqlVal(a.activity_name)}, ${sqlVal(a.activity_category)}, ${sqlVal(a.pricing_unit)}, ${sqlVal(a.min_price)}, ${sqlVal(a.max_price)}, ${a.minimum_people || 1}, ${a.maximum_people || 6}, ${a.duration_minutes || 60}, ${a.mandatory_fee || 0}, ${a.equipment_fee || 0}, ${a.is_addon_only || 0}, ${sqlVal(a.conditions)}, ${sqlVal(a.price_status)}, ${sqlVal(a.source)}, ${sqlVal(a.last_verified)});`
    );
  }

  for (const o of INITIAL_OFFERS) {
    sqlLines.push(
      `INSERT INTO offers (offer_id, venue_id, title, description, offer_type, discount_type, discount_value, start_date, end_date, is_student_verified, terms, source, verification_status) VALUES (${sqlVal(o.offer_id)}, ${sqlVal(o.venue_id)}, ${sqlVal(o.title)}, ${sqlVal(o.description)}, ${sqlVal(o.offer_type)}, ${sqlVal(o.discount_type)}, ${sqlVal(o.discount_value)}, ${sqlVal(o.start_date)}, ${sqlVal(o.end_date)}, ${o.is_student_verified}, ${sqlVal(o.terms)}, ${sqlVal(o.source)}, ${sqlVal(o.verification_status)});`
    );
  }

  for (const s of allPriceSources) {
    sqlLines.push(
      `INSERT INTO price_sources (source_id, entity_type, entity_id, source_url, source_type, verification_method, checked_at, notes) VALUES (${sqlVal(s.source_id)}, ${sqlVal(s.entity_type)}, ${sqlVal(s.entity_id)}, ${sqlVal(s.source_url)}, ${sqlVal(s.source_type)}, ${sqlVal(s.verification_method)}, ${sqlVal(s.checked_at)}, ${sqlVal(s.notes)});`
    );
  }

  fs.writeFileSync(path.join(seedSqlDir, 'seed.sql'), `${sqlLines.join('\n')}\n`);

  // Print clean summary metrics
  const statusCounts = {};
  for (const v of allVenuesList) {
    statusCounts[v.price_status] = (statusCounts[v.price_status] || 0) + 1;
  }
  const pubCounts = {};
  for (const v of allVenuesList) {
    pubCounts[v.publication_status] = (pubCounts[v.publication_status] || 0) + 1;
  }

  const unknownVenues = allVenuesList.filter((v) => v.price_status === PRICE_STATUSES.UNKNOWN || v.price_status === PRICE_STATUSES.UNVERIFIED);
  const missingImages = allVenuesList.filter((v) => !v.cover_image_url);
  if (unknownVenues.length > 0) {
    throw new Error(`Seed build failed: ${unknownVenues.length} venues still have UNKNOWN/UNVERIFIED prices: ${unknownVenues.map((v) => v.venue_id).join(', ')}`);
  }
  if (missingImages.length > 0) {
    throw new Error(`Seed build failed: ${missingImages.length} venues are missing cover_image_url: ${missingImages.map((v) => v.venue_id).join(', ')}`);
  }

  console.log(JSON.stringify({
    areas: DHAKA_AREAS.length,
    campuses: CAMPUSES.length,
    totalVenues: allVenuesList.length,
    venuesWithImages: allVenuesList.length - missingImages.length,
    venuePriceStatuses: statusCounts,
    publicationStatuses: pubCounts,
    menuItems: allMenuItems.length,
    activities: allActivities.length,
    offers: INITIAL_OFFERS.length,
    priceSources: allPriceSources.length,
  }, null, 2));
}

main();
