# Known Issues, Honest Limitations & Next Improvements

## 1. Current Dataset Limitations (By Design — Zero Fabrication)
- **73 of 125 researched Dhaka venues currently have `price_status = UNKNOWN`**: Venues such as *The Checkpoint* (image-based dynamic menus), *Playfinity*, *Chef's Table* outlets, and *The Garage Food Court* are included with verified neighborhood/address context and `"Price not verified"` labels rather than invented menu numbers. Upload itemized CSVs in `/admin/csv` as menus are collected.
- **4 candidate venues held in `candidate_pending_review`**: *The Climbing Garden* (`PTP-071`, conflicting North Badda vs. Gulshan Lake address reports), *Most Wanted Gaming Cafe* (`PTP-117`), *Joystick Gaming Mania* (`PTP-118`), and *Raven Billiard & Gaming Zone* (`PTP-119`) remain hidden from public discovery inside the `/admin` Research Queue until exact street branches are verified.
- **Area-Centroid Coordinates on Unverified Street Pins**: Venues without confirmed exact street coordinates carry `coord_precision = 'area_centroid'` (noted transparently on map popups and filterable in `/admin` under *Centroid / missing coords*). Use the click-on-map editor in `/admin/venues/:id` to snap pins to exact storefronts.

## 2. Optional Cloud Upgrades
- **Cloudflare Production Deployment**: **Completed & Live** at `https://paid2pause.sajiid.me` (Unified Worker + Static Assets + D1 `611ec41d-48ea-4409-898f-ab89bde7a8c0`).
- **Google Maps Platform Keys**: Until `VITE_GOOGLE_MAPS_BROWSER_KEY` and `GOOGLE_MAPS_SERVER_KEY` are added, the platform automatically uses its built-in interactive OpenStreetMap/Leaflet map and Dhaka road-factor distance/duration estimator at zero API cost.
- **Cloudflare R2 Bucket**: Direct binary file uploads in `/admin` require enabling R2 and uncommenting `r2_buckets` in `wrangler.jsonc`; external/hosted image URLs work immediately without R2.

## 3. Regional Transit Data Nuances in Dhaka
- Google Routes API `TRANSIT` coverage in Dhaka does not include informal local bus routes, legunas, or rickshaws, and `BICYCLE` lane mapping in Dhaka is sparse. The app surfaces explicit warnings and provides editable Dhaka transport BDT models (`Walking`, `Metro/Bus`, `Rickshaw`, `Moto`, `CNG`, `Car`).
