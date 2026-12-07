# Daily VIP preview

## What changes

- Expand the registration activation popup with directions to Club VIP, the Telegram VIP link location, and today's three-match ticket with minimum combined odds of 75.00.
- Add a Club VIP-only daily preview with three real fixtures listed in the app, kicking off at 22:00 UTC or later. Hide each prediction while the ticket is upcoming and show the exact stored combined odds.
- Persist each daily ticket so the following day reveals its predictions, original odds, final scores, and real results without changing the originally displayed total.
- Add the requested membership and Telegram messages to the preview ticket.
- Show a clock-based activation-confirmation stage for 12 hours after membership activation, then an insurance prompt if needed; repeat the 12-hour confirmation after insurance activation and then remove the preview for fully active accounts.
- Keep existing VIP predictions, Telegram access, betting rules, and visitor-only match processing unchanged while the access-delay question is open.

## Technical notes

- Reuse the existing persisted feed cache for dated VIP preview snapshots; no account or financial records change.
- Generate and refresh previews only when a signed-in user visits Club VIP.
- Use real provider odds and scores. If eligible fixtures cannot reach 75.00, show a preparing state instead of inventing a price or result.
- Add pure tests for kickoff filtering, minimum combined odds, snapshot consistency, and both 12-hour stages; then run the tests and check the live preview.
