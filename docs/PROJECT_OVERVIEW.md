# Paid to Pause — Project Overview

**Live Target Domain:** `https://paid2pause.sajiid.me`  
**Primary Market:** Dhaka, Bangladesh  
**Currency:** Bangladeshi Taka (`৳ BDT`)  
**Language & Stack:** 100% JavaScript (React 19 + Vite, Cloudflare Workers + Static Assets, Cloudflare D1, optional Cloudflare R2, Google Maps Platform + OpenStreetMap fallback)

---

## 1. Product Vision

> *"Find something worth doing, without spending more than you can afford."*

University students, young professionals, friend groups, couples, and families in Dhaka frequently struggle to answer one practical question before heading out: **"How much will this outing actually cost per person once entry tickets, menu items, slot fees, VAT, and transport are included?"**

**Paid to Pause** is a location-aware, budget-first recreational and dining discovery platform built specifically for Dhaka. Unlike generic business directories that list addresses without realistic spending floors—or worse, fabricate average spend numbers—Paid to Pause pairs every venue, menu item, and activity with an explicit **price verification status** and deterministic individual vs. group cost math.

---

## 2. Target Audience

- **University Students** across Dhaka (with built-in Campus Mode hubs for **BRAC University**, **NSU**, **IUB**, **AIUB**, **EWU**, **UIU**, **University of Dhaka**, and **AUST**, extensible via the Admin Studio without code edits).
- **Young Professionals** planning after-work dinners, turf matches, or coffee catch-ups.
- **Friend Groups, Couples & Families** looking for parks, museums, gaming zones, workshops, and multi-stop weekend itineraries.

No visitor registration is required for browsing, filtering, calculating group budgets, or planning multi-stop outings.

---

## 3. Core Capabilities

1. **Budget-First Discovery (`/` & `/explore`)**: Filter across 45 Dhaka neighborhoods by maximum per-person BDT budget (`৳100` to `৳2,000+`), category, indoor/outdoor setting, group capacity, visit duration, verified open-now schedules, and price confidence status.
2. **Strict Price Honesty**: Every record carries one of six explicit statuses: `VERIFIED`, `PUBLISHED`, `FREE`, `ESTIMATED`, `UNVERIFIED`, or `UNKNOWN`. Unknown prices are retained honestly as `"Price not verified"` rather than invented.
3. **Deterministic Group Budget Calculator (`/calculator`)**: Properly distinguishes strictly per-person items (never divided by group size) from fixed group/slot/lane/shared-vehicle charges (scaled by unit capacity and split cleanly across friends).
4. **Multi-Stop Outing Planner (`/planner`)**: Combines food/café stops, recreational activities, free public walks, and multi-leg + return Dhaka transportation while separating verified/official subtotals from estimated expenses.
5. **University Student Mode (`/campus` & `/campus/:slug`)**: Starts from any campus gate, displays walkable and short-rickshaw radii, and never advertises unverified student discounts.
6. **Genuinely Free Hangouts (`/free`)**: *"Good times don't always cost money."* Dedicated showcase of zero-admission public parks, lakes, walkways, and open reading rooms (excluding commercial malls that merely have free door entry).
7. **Admin Data Quality & CSV Studio (`/admin`)**: Real-time KPI telemetry (`Venue records`, `Official / Free confirmed`, `Prices unknown`, `Needs updating`), full CRUD with click-on-map coordinate picking, dry-run CSV import diff previews, non-destructive field merging, and 1-click batch rollback.
