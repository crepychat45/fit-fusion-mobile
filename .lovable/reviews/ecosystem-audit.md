# FitXFusion ecosystem audit

## Audit coverage so far
Source inventory: 550 files under source, functions and workflow paths. Existing React/Vite application, 11 deployed-function source directories, legacy SQL plus Drizzle migrations, shared workout history and Settings systems. Inventory is not a full line-by-line review.

## Confirmed payment defects
1. Paddle webhook maps `past_due` and `trialing` to `active`; loses the distinction between paid and trial access.
2. No durable webhook-event deduplication or event ordering safeguards.
3. Subscription expiry falls back to an invented 30-day period when provider dates are missing.
4. Checkout binds ownership to browser-provided custom data rather than a server-created authenticated order.
5. Price lookup accepts any external ID rather than the configured tier/cycle catalog.
6. Subscription and public pricing duplicate price amounts; public plan descriptions promise tools not represented by current member entitlements.
7. Membership query selects furthest expiry, not necessarily the latest provider state.

## Existing safeguards to preserve
Membership is user/environment scoped, refreshed via shared realtime channels and expiry timers. Client subscription mutations are not used. Member studio derives analytics from recorded workout history. Current checkout truthfully reports missing provider connection.

## External requirements
Payment provider selection is unresolved: current request names Paddle; standing preference requires Indian UPI and forbids reconnecting Paddle as a substitute. No reconnection or live-purchase claim until resolved and configured. Play Store versus direct APK distribution must be established before native digital billing. BLE, health APIs, push delivery and signed packages require supported devices and release configuration.

## Not yet verified
AI quota enforcement; workout offline/cloud deduplication; nutrition and health storage security; community mutation authorization; each Settings consumer; full admin actions; PWA release lifecycle; native CI output. These remain audit tasks, not completed features.
