-- Google Maps listing signals captured by the polite Maps scraper (rating, reviews, listing URL,
-- crowd-reported "price per person" range).
ALTER TABLE venues ADD COLUMN google_rating REAL;
ALTER TABLE venues ADD COLUMN google_reviews INTEGER;
ALTER TABLE venues ADD COLUMN google_maps_url TEXT DEFAULT '';
ALTER TABLE venues ADD COLUMN google_price_range TEXT DEFAULT '';
