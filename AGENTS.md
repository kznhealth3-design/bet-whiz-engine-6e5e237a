<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Keep membership identity, activation controls, maintenance, and full VIP history on Club VIP; the home page may show the activation reminder popup and current admin VIP bets.
- Keep external deposit approval cash-only and enforce bonus retirement with database triggers; signup and legacy deposit paths must not recreate promotional funds.
- Use a shared balance breakdown with an own-user open-withdrawal query for header and wallet so frozen totals are not truncated by paginated transaction history.
- Reject bonus funding in the authenticated betting function and the database; preserve historical bonus_used values for audited retirement reviews.
- Include the result limit in odds query keys and select live/earliest fixtures before truncation, so compact home lists cannot hide today's matches on full-list pages.
- Reuse persisted, untruncated sport snapshots and cache successful empty feeds with awaited writes; this avoids repeated league processing across serverless instances while strict betting state checks bypass stale fallback.
- Match feeds refresh only on visitor requests; visible-page pulses run globally cached settlement, while live-pulse handles account maintenance only and warm-feed is retired, preventing idle match processing.
- Resolve deposit choices and the submitted selection through the shared country-specific deposit-method helper so a previously selected method cannot survive a country change.
- Filter grouped Club VIP history through the shared date-window helper before rendering so full tickets stay together at the cutoff; history headers are opt-in to keep active picks unchanged.
- Keep membership-card ornamentation as scoped CSS tokens and decorative vectors, with live member fields rendered separately, so artwork stays crisp without baking account details into an image.
- Membership IDs are derived deterministically from the account UUID (src/lib/member-id.ts) so every member has a stable ID without a database migration on either backend.
- Share withdrawal action eligibility between admin UI and server validation; keep decisions in the authenticated, role-checking atomic database RPC and verify its returned status before follow-up writes, so processing or unchanged requests cannot be falsely marked decided.
- Show open wallet requests in one date-ordered section before forms and history, using own-user untruncated reads so old pending requests cannot disappear behind recent completed records.
- Enforce insurance funding in the atomic RPC and protect direct profile finance edits; only approved deposits may fund account credit, so client calls cannot fabricate an insurance payment.
- Admin account tickets use role-scoped SELECT policies for bets and selections and surface query errors rather than presenting access failures as empty history.
- Use development-only PGlite to test financial RPCs and RLS against actual migration SQL in isolated PostgreSQL fixtures, avoiding writes to hosted customer accounts.

- Bonus retirement scripts retain before-images and void open bonus-funded tickets with only their cash stake refunded; never subtract historical winnings or cancel insurance without verified funding attribution.
- External funding reviews return a single result table with complete histories, so SQL editors do not hide earlier evidence; targeted insurance reversals require operator-confirmed funding plus matching source ticket and payment, with no automatic cash refund.
- Financially retired tickets are excluded from VIP correction and locked against financial rewrites; check successful bet writes before any related credit so reversals cannot be silently repaid.
- Keep daily VIP preview selection and grading in the shared pure helper, persist published picks/odds in feed_cache, and refresh only through signed-in Club VIP requests; this preserves published prices and avoids idle Vercel work.
