# Paid to Pause

> Find something worth doing around Dhaka without spending more than you can afford.

![Paid to Pause map view](./docs/preview.jpg)

A budget-first discovery app for Dhaka (`৳ BDT`) to find food, cafés, gaming zones, sports & turf, museums, parks, campus hangouts, and free places—complete with an interactive map, bill splitter, outing planner, and English/বাংলা support.

## Setup

**Prerequisites:** Node.js 18+

```bash
# 1. Install dependencies
npm run setup

# 2. Copy local environment variables
cp .dev.vars.example .dev.vars

# 3. Initialize and seed the local database
npm run db:init:local

# 4. Build and run locally (http://localhost:8787)
npm run preview
```

For hot-reloading during development, run the API and frontend in separate terminals and open `http://localhost:5173`:

```bash
npm run dev:worker
npm run dev:frontend
```

## Tests

```bash
npm test
```
