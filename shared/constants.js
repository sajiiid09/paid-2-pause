/**
 * Canonical constants for Paid to Pause (JavaScript only).
 * Shared across Cloudflare Worker API, Vite React Frontend, and Seed/Test scripts.
 */

export const PRICE_STATUSES = Object.freeze({
  VERIFIED: 'VERIFIED',
  PUBLISHED: 'PUBLISHED',
  ESTIMATED: 'ESTIMATED',
  UNVERIFIED: 'UNVERIFIED',
  UNKNOWN: 'UNKNOWN',
  FREE: 'FREE',
});

export const VALID_PRICE_STATUSES = new Set(Object.values(PRICE_STATUSES));

export const PRICING_UNITS = Object.freeze({
  PER_PERSON: 'per_person',
  PER_HOUR: 'per_hour',
  PER_GAME: 'per_game',
  PER_SESSION: 'per_session',
  PER_GROUP: 'per_group',
  PER_TABLE: 'per_table',
  PER_BOOKING: 'per_booking',
  PER_SLOT: 'per_slot',
  PER_LANE_HOUR: 'per_lane_hour',
  FREE: 'free',
});

export const VALID_PRICING_UNITS = new Set(Object.values(PRICING_UNITS));

export const GROUP_FIXED_UNITS = new Set([
  PRICING_UNITS.PER_GROUP,
  PRICING_UNITS.PER_TABLE,
  PRICING_UNITS.PER_BOOKING,
  PRICING_UNITS.PER_SLOT,
  PRICING_UNITS.PER_LANE_HOUR,
  PRICING_UNITS.PER_HOUR,
]);

export const BUDGET_PRESETS_BDT = Object.freeze([100, 200, 300, 500, 1000, 1500, 2000]);

/**
 * Dhaka transport estimation models (explicitly labeled ESTIMATED in UI).
 * Google Routes API provides distance & duration, never Dhaka rickshaw/CNG/bus fares.
 */
export const DHAKA_TRANSPORT_MODES = Object.freeze({
  walk: {
    id: 'walk',
    label: 'Walking',
    googleTravelMode: 'WALK',
    pricingModel: 'free',
    baseFareBdt: 0,
    perKmBdt: 0,
    maxCapacityPerUnit: 1,
    notes: 'Free walking route',
  },
  bus_metro: {
    id: 'bus_metro',
    label: 'Metro Rail / City Bus',
    googleTravelMode: 'TRANSIT',
    pricingModel: 'per_person',
    baseFareBdt: 20,
    perKmBdt: 5,
    minOneWayBdt: 20,
    maxOneWayBdt: 100,
    maxCapacityPerUnit: 1,
    notes: 'Estimated Dhaka MRT / BRTA bus per-person fare',
  },
  rickshaw: {
    id: 'rickshaw',
    label: 'Rickshaw (Short Hop)',
    googleTravelMode: 'BICYCLE',
    pricingModel: 'shared_unit',
    baseFareBdt: 30,
    perKmBdt: 25,
    minOneWayBdt: 40,
    maxCapacityPerUnit: 2,
    notes: 'Shared up to 2 people per rickshaw; neighborhood streets only',
  },
  two_wheeler: {
    id: 'two_wheeler',
    label: 'Moto Ride (Pathao / Uber Moto)',
    googleTravelMode: 'TWO_WHEELER',
    pricingModel: 'per_person',
    baseFareBdt: 45,
    perKmBdt: 16,
    minOneWayBdt: 60,
    maxCapacityPerUnit: 1,
    notes: 'Estimated 1 passenger per motorbike ride',
  },
  cng: {
    id: 'cng',
    label: 'CNG Auto-Rickshaw',
    googleTravelMode: 'DRIVE',
    pricingModel: 'shared_unit',
    baseFareBdt: 80,
    perKmBdt: 28,
    minOneWayBdt: 120,
    maxCapacityPerUnit: 3,
    notes: 'Shared up to 3 passengers per CNG',
  },
  car: {
    id: 'car',
    label: 'Car / Ride-Share (Uber / Pathao Car)',
    googleTravelMode: 'DRIVE',
    pricingModel: 'shared_unit',
    baseFareBdt: 120,
    perKmBdt: 38,
    minOneWayBdt: 180,
    maxCapacityPerUnit: 4,
    notes: 'Shared up to 4 passengers per car',
  },
});

export const CATEGORY_GROUPS = Object.freeze([
  {
    slug: 'food',
    name: 'Restaurants & Cafés',
    subcategories: [
      'Restaurants', 'Cafés', 'Coffee shops', 'Fast food', 'Burger restaurants',
      'Pizza restaurants', 'Chinese restaurants', 'Thai restaurants', 'Japanese restaurants',
      'Korean restaurants', 'Indian restaurants', 'Bengali restaurants', 'Kacchi and biryani',
      'Buffets', 'BBQ and grill', 'Seafood restaurants', 'Dessert shops', 'Ice cream shops',
      'Bakeries', 'Juice bars', 'Street food', 'Food courts', 'Rooftop restaurants',
      'Breakfast and brunch', 'Affordable student restaurants', 'Premium dining',
      'Book cafés', 'Gaming cafés',
    ],
  },
  {
    slug: 'gaming',
    name: 'Gaming & Indoor Fun',
    subcategories: [
      'Laser tag', 'Paintball', 'Bowling', 'Go-karting', 'Arcade games', 'VR gaming',
      'PS5 gaming', 'PC gaming', 'Billiards', 'Snooker', 'Table tennis', 'Air hockey',
      'Racing simulators', 'Indoor amusement parks', 'Escape rooms', 'Board-game cafés',
      'Private movie rooms', 'Gaming lounges', 'Indoor playgrounds', 'Trampoline parks',
      'Rage rooms', 'Cinemas',
    ],
  },
  {
    slug: 'sports',
    name: 'Sports & Fitness',
    subcategories: [
      'Badminton courts', 'Cricket grounds', 'Football turf', 'Futsal', 'Basketball courts',
      'Tennis courts', 'Swimming pools', 'Gyms', 'Rock climbing', 'Indoor climbing',
      'Skating', 'Martial arts facilities', 'Yoga studios', 'Fitness classes', 'Sports clubs',
    ],
  },
  {
    slug: 'creative',
    name: 'Creative, Museums & Culture',
    subcategories: [
      'Pottery studios', 'Painting workshops', 'Art galleries', 'Photography studios',
      'Craft workshops', 'Music events', 'Theatre', 'Cultural performances',
      'Science museums', 'Planetariums', 'Museums', 'Exhibitions',
      'Libraries with public access', 'Workshops and educational experiences',
    ],
  },
  {
    slug: 'outdoor',
    name: 'Parks, Lakes & Free Spaces',
    subcategories: [
      'Parks', 'Lakes', 'Public gardens', 'Walking trails', 'Open spaces',
      'Waterfront areas', 'Public monuments', 'Historical landmarks',
      'Museums with free admission', 'Public exhibitions', 'Community events',
      'University events open to the public', 'Free cultural activities', 'Shopping complexes',
    ],
  },
  {
    slug: 'events',
    name: 'Events & Temporary Experiences',
    subcategories: [
      'Concerts', 'Festivals', 'Seasonal fairs', 'Movie screenings',
      'Sports tournaments', 'Special offers', 'Temporary workshops',
    ],
  },
]);
