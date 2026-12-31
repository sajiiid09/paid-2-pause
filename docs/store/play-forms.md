# Google Play forms

Form wording changes. If a question differs from what is here, answer it from how the app works, not from this file.

## App access

All functionality is available without special access. No login.

## Ads

No ads.

## Target audience

18 and over only. Not designed to appeal to children.

## Content rating (IARC)

- Category: reference or utility app, not a game or a social network.
- Violence, sexual content, drugs, gambling: none.
- Users can interact or share content: **Yes** (public reviews).
- Shares the user's current location with other users: **No**.
- Digital purchases: No.

## AI-generated content

The app has a text guide that uses Google Gemini. Every answer is labelled and has a **Report** button. Reports go to `/admin/moderation`. The guide refuses off-topic and harmful requests, and may only recommend venues in our database. Any answer with a venue or price we do not hold is discarded.

## User-generated content

Public reviews with first name, spend, rating and comment. Terms must be accepted before posting. Links, phone numbers and abusive words are held for a check. Each review can be reported and its author blocked. Three separate reports hide a review until it is checked. Authors can delete their own.

## Data safety

Collects or shares user data: **Yes**. Encrypted in transit: **Yes**. Way to request deletion: **Yes** (delete in the app, or email support). No account creation.

| Data type | Collected | Shared | Ephemeral | Optional | Purpose |
| --- | --- | --- | --- | --- | --- |
| Approximate location | Yes | No | Yes | Yes | App functionality |
| Name (first name on a review) | Yes | No | No | Yes | App functionality |
| Other in-app messages (questions to the guide) | Yes | Yes, with Google Gemini | No | Yes | App functionality |
| Other user-generated content (reviews, reports) | Yes | No | No | Yes | App functionality |
| Device or other IDs (random install ID) | Yes | No | No | No | App functionality; fraud prevention and security |

Messages are marked as shared because the unpaid Gemini service lets Google use them for its own products. They are not marked ephemeral because Google may keep them.

Precise location, contacts, photos, files, microphone and advertising ID: not collected.

## Other declarations

- Advertising ID: not used.
- Government, financial, health, news app: No to all.
- Location permission: approximate and foreground only, so no background location form.

## Notes for the reviewer

> Paid2Pause works without an account.
>
> 1. On first launch, tick "I am 18 or older", tap Get started, then choose BRACU as the starting place. You can skip location. All venues are in Dhaka, Bangladesh, so choosing a place by hand gives better results outside the city.
> 2. Ask AI: tap "Turn on AI", then "Lunch for two under ৳600". The Report button is under each answer.
> 3. Reviews: open any venue and scroll to "What people spent". Reviews have Report and Block.
> 4. Privacy policy, terms and support are in Settings, under About.
>
> In countries where the unpaid Gemini service is not offered, or when quota is used up, the guide answers from our own venue list and labels the answer that way.

## Policy checklist

| Requirement | Where it is met |
| --- | --- |
| Target API 36 or later | Targets 37 |
| Only permissions the app needs | Internet, network state, approximate location |
| Location explained before the prompt | Onboarding step 3, Settings |
| Consent before sending text to a third-party AI | "Before you ask" screen, Settings |
| Report AI answers inside the app | Under every answer |
| Review terms, report, block, moderation | Venue screen, `/admin/moderation` |
| More than a website in a wrapper | Bundled screens, saved places and planner offline, native location, share and back button |
| No images or ratings copied from Google Maps | App shows its own artwork and removes both |
| Fonts and icons licensed | Baloo Da 2 and Hind Siliguri (OFL), Lucide (ISC), Phosphor (MIT) |
| Map credit visible | MapTiler and OpenStreetMap on the map |
| No implied link with venues | Terms and listing |

## Still open

- The app has been tested on an Android 16 emulator only. Test on a real phone, and on an older Android version if you can (the minimum is Android 8).
- Turn AI on with the real key and check answers in English and Bangla.
