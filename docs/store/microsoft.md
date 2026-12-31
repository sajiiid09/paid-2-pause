# Microsoft Store

The Windows app is the installable web app at `https://paid2pause.sajiid.me/?app=1`, packaged as MSIX. Deploy the site first, because PWABuilder reads the live manifest and service worker.

1. Sign up as an individual developer at storedeveloper.microsoft.com. Have an ID ready. Publish from an account that owns `sajiid.me`, because Microsoft requires web apps to come from the site's owner.
2. In Partner Center, reserve the name **Paid2Pause**. Under Product identity, copy the Package ID, Publisher ID and Publisher display name.
3. Open pwabuilder.com, enter `https://paid2pause.sajiid.me`, fix any manifest error it shows, then choose Package for stores, Windows, and paste the three values.
4. Upload the `.msixbundle` and `.classic.appxbundle` it gives you.
5. Install the test package on a Windows 10 or 11 PC. Check that it opens on Home, that the side menu, map, Ask AI and Plan work, and that it shows saved places offline.
6. Submit with the answers below. Review usually takes one to three days.

## Answers

- Category: Travel (or Food & dining). Price: free. Market: Bangladesh only.
- Privacy policy: https://paid2pause.sajiid.me/privacy. Support: https://paid2pause.sajiid.me/support
- Age rating: same answers as in [play-forms.md](play-forms.md).
- Personal data: yes, see the Data safety table.
- Live generative AI: yes. Text from [listing.md](listing.md) already says so. Say that each answer can be reported in the app.
- Notes for certification: use the reviewer notes in [play-forms.md](play-forms.md).

## Check on the day

Read sections 10.5.7 (location), 11.12 (user content) and 11.16 (live generative AI) of the current Microsoft Store Policies. We planned from a summary of 11.12 and 11.16, not the full text.

Page changes reach Windows users when the site is deployed. Changes to `manifest.webmanifest` need a new package.
