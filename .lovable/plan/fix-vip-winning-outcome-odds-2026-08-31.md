# Fix VIP winning-outcome odds

## Goal
Ensure every VIP pick settles with the saved publication-time odds for the outcome that actually wins within the admin-selected market.

## Changes
- Add a `market_outcomes` JSON field to VIP picks to retain every outcome and price from the selected market.
- When an admin publishes a VIP pick, send and store the complete selected market snapshot, not only the chosen prediction.
- During settlement and historical backfill, match the actual result to that snapshot first (for example, BTTS Yes → 2.04), then use provider lookup only as a legacy fallback.
- Update both the user bet leg and the home-page VIP result with the same resolved outcome and price.
- Repair eligible existing VIP records from cached/provider market data and rerun historical VIP settlement so totals and payouts are recalculated.

## Validation
- Verify a BTTS No publication whose final result is BTTS Yes resolves to “Sí” and the saved Yes price.
- Confirm the app builds and the affected stored ticket/home result agree.

## Technical details
- Schema change: nullable `jsonb` snapshot for backward compatibility.
- Outcome matching includes normalized names and point/line matching for totals and handicaps.
