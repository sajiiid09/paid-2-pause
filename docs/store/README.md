# Store release guide

App version 2.0.0 (Android `versionCode` 2). Files to copy from: [listing.md](listing.md), [play-forms.md](play-forms.md), [microsoft.md](microsoft.md), images in `assets/`.

No one can promise store approval. This guide removes the known reasons for rejection and lists what still needs a person.

## Before any submission

1. Create the support mailbox `support@sajiid.me`, or replace that address in `frontend/public/{privacy,terms,support}.html`. Both stores and users will write to it.
2. Create a Gemini key in Google AI Studio, then run `npx wrangler secret put GEMINI_API_KEY`. Without it the guide still answers from the venue list, but no reply is written by AI.
3. Check the free models in AI Studio and set their order in `GEMINI_MODELS` in `wrangler.jsonc`. The Worker tries them left to right and skips any that are out of quota.
4. Merge to `main`. This deploys the site and runs migration `0005`. The app needs the new API, so deploy before anyone installs it.
5. After the first hourly run (minute 17), ask the app five questions with AI on.
6. Back up `frontend/android/paid2pause-release.keystore` and `keystore.properties` somewhere private.
7. Check `/admin/moderation` every day. Both stores expect reports to be handled.

## Google Play

1. Sign up at play.google.com/console as an individual. One-time US$25 fee, ID check, and a check that you own an Android device. The developer name and country are public.
2. Create the app: name Paid2Pause, English (US), App, Free.
3. Build with `cd frontend && npm run aab`. The file is `frontend/android/app/build/outputs/bundle/release/app-release.aab`.
4. Play App Signing: choose **Use an existing key** and upload the current release key. Phones with the APK from the website can then update from Play. If you let Google create a key instead, those users must uninstall first.
5. Fill in the listing and every form under App content from the files here.
6. Upload to **Internal testing**. Install it from Play on a real phone, and read the pre-launch report.
7. Create a **Closed testing** track with Bangladesh as the only country. Personal accounts need at least 12 testers who stay opted in for 14 days in a row. Invite about 20, since anyone who leaves stops counting.
8. Ask testers to use it on several days, and keep a short list of their feedback and what you changed. The production access form asks for this.
9. Apply for production access, then release to Bangladesh.

### Message for testers

> Hi! I'm testing Paid2Pause, an app that finds places in Dhaka that fit your budget. Please open the link with the Gmail account you use on your phone, tap "Become a tester", then install from Play. Please keep it installed for at least 14 days, use it a few times, and tell me one thing that confused you.

## Microsoft Store

See [microsoft.md](microsoft.md).

## Each later release

1. Raise `versionCode` and `versionName` in `frontend/android/app/build.gradle`, and `version` in `frontend/package.json`.
2. Run `npm test`, then `npm run aab`.
3. If data handling changed, update `privacy.html` and the Data safety form together.
