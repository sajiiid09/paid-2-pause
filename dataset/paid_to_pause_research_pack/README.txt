PAID TO PAUSE — DHAKA RESEARCH SEED PACK
Prepared: 2026-11-26

Files:
- venues_seed.csv: curated candidate venues; not a complete Dhaka directory.
- price_items_seed.csv: price observations separate from venue records.
- source_registry.csv: research source links and usage notes.

Rules:
1. Blank price fields mean no reliable price was found. Never invent a price.
2. Third-party prices are indicative, not guaranteed or venue-confirmed.
3. Official prices must still be rechecked before publication.
4. Verify exact branch, address, operating status, hours, fees, price unit and conditions.
5. A free-entry mall/park does not make the entire outing free; transport and optional purchases are separate.
6. Do not scrape competitor directories or copy their photos, menus, ratings or databases without permission.
7. Google Maps terms restrict storing Google-sourced business names, addresses, reviews, photos and other content outside permitted use. Store Place IDs where allowed and fetch other permitted details live.
8. Keep source URL, source type, verification date and recheck date for every price.
9. Import venues and prices separately; a venue can have multiple price items.
10. Sicho Arena was excluded: its official page identifies its location as Chattogram, not Dhaka.
11. Seasonal offers must not be treated as regular menu prices.
12. All candidate records require human review before publication.

Google Maps listing data (scraped 2026-11-28, signed-in polite scrape, 3-8s delays):
- gmaps_listings.csv   : one row per matched venue (venue_id, exact lat/lng, rating, reviews,
                         crowd-reported "price per person" range, listed menu item count, Maps URL)
- gmaps_menu_items.csv : one row per menu item listed on the venue's Google Maps Menu tab
                         (prices may reflect delivery-app pricing)
Both are merged by scripts/buildSeedSql.mjs (npm run seed:compile).
