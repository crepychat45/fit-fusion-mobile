# Technical decisions

- Treat the bundled `APP_VERSION` as the installed web version, not a writable browser preference, because an announced release does not prove code deployment.
- Activate web updates only through a waiting deployed service worker; never simulate a download, signature check, install, or rollback in browser state.
- Use user-scoped database queries for activity and profile exports, while keeping temporary workout queues and chat drafts on the device for fast recovery.
- Show smartwatch health data only from an authenticated device capability or recorded user data; never generate sensor readings or connection success states.- Derive health, streak and activity numbers from `useLiveHealth` (recorded sessions, watch readings, user logs); never hardcode or randomize displayed metrics.
- Route every AI chat reply through `askCoach` (the real AI function); no canned or keyword-matched responses.
- Compute security scores only from `runSecurityChecks` (observable device/account state); never invent threats or scores.
- Store live-synced Settings groups under a `live` key in the matching user_settings column with a per-hook Realtime channel so other devices update instantly.
- Merge Settings patches through the RLS-bound `merge_settings_preferences` invoker RPC; serialize retries and cancel them on identity changes so unrelated preferences and accounts cannot be overwritten.
- Back up and reset shared preferences through SettingsProvider snapshots, not guessed storage keys; show success only after the account write succeeds.
- Send background push only through the `send-push` function (server-held keys); "self" for tests, "all" restricted to admin roles; delete expired endpoints on 404/410.
- Mount exactly one SettingsProvider (`safe-settings-context`, in AppWrapper); never nest or add another settings provider, because duplicates caused conflicting state.
- Read stored JSON through `safeJsonParse`/`readJson` from `src/lib/safe-storage.ts` and log through `src/lib/logger.ts`, so corrupted storage never crashes and production logs stay quiet and redacted.
- Record workout sessions only via `src/lib/workout-history.ts` / `useWorkoutHistory`; it is the single source for completion, streaks and favorites/queue, preventing mismatched counts.
- Keep workout history out of the snapshot mirror; upload pending completions with a unique account/session key and merge structured cloud records by session ID, because offline retries and competing devices must not lose or duplicate sessions.
- Read Nutrition and Profile meal totals through useNutritionLog; keep unrecorded macros null and import legacy device meals explicitly, because calorie amounts cannot determine macronutrients or account ownership.
- Aggregate Progress ranges and personal records through `progress-analytics` using local calendar dates so charts and session lists agree.
- Validate AI workout responses and convert them through `ai-workout` before saving so timings, instructions and exercise IDs survive into the player.
- Resolve Settings sections and legacy deep links through `settings-sections`; clear only app-owned device keys so auth and unrelated data are preserved.
- Derive the Settings tab from its URL and keep navigation subtrees stable across renders to prevent drawer animation resets.
- Exclude SettingsProvider-owned keys from the legacy device mirror and preserve writes made during hydration so stale cloud data cannot revert toggles.
- Keep About and App Updates on separate protected routes; mount one live updater only on App Updates to avoid competing update checks.
- Grant Premium only from the payments webhook (service role) into user_subscriptions filtered by environment; clients can read but never write subscriptions, preventing self-granted plans.
- Share the plan catalog from functions/_shared with frontend pricing, because provider and displayed tier amounts must not drift.
- Reconcile legacy billing through a service-only invoker transaction with event deduplication and ordering; never derive ownership from browser checkout customData, because signed provider data can still contain user-controlled metadata.
- Derive member-tool visibility from the identity- and environment-scoped membership query plus the centralized tier catalog; never authorize paid services from browser storage.
- Keep member analytics on account-owned recorded workout history and shared query/realtime membership state, preserving existing free tools and avoiding duplicate listeners or fabricated benefits.
- Seed member personal-best timelines from earlier completed history before applying the selected range, so shorter sessions are never labeled new records.
- Evaluate admin minimum-version switches with semver against bundled APP_VERSION, because string comparison misorders releases and saved rollout controls must affect consumers.
- Keep legacy device workout rows intact but do not assign them to a newly signed-in account automatically, because device records alone cannot prove account ownership.

- Keep body and strength records account-scoped through use-body-strength; never automatically claim legacy device measurements for an account.
- Generate app-shell caching through VitePWA, register only through registerAppWorker, and keep API/auth traffic out of caches so preview and private account data stay safe.
- Treat security_events as app-reported activity, not trusted authorization or a complete server audit, because authenticated clients can append their own entries.
- Keep the offline plugin in prompt mode because its autoUpdate mode forces skipWaiting and bypasses the existing user-confirmed update flow.
- Export account records from user-scoped paginated reads; escape HTML and CSV formulas, and never supply simulated exports or claim ID removal anonymizes free text.
- Apply saved screen-cover and stat-mask preferences through one root PrivacyShield, not page-mounted effects, so protection survives navigation without competing listeners; switcher covers are best-effort web privacy, not OS screenshot protection.
- Compute Profile XP, achievements and training score through profile-progress from account-owned workout history; label the score as a session-target measure, never a health assessment.
- Use semantic crystal surface tokens and the shared TiltCard for lightweight card feedback; cancel queued animation frames on unmount and disable transforms for reduced motion.
- Compute member repeat comparisons and exercise coverage from recorded completed sessions with verified tier visibility; duration changes are descriptive, not proof of improved fitness.

- Preserve unacknowledged workout-library writes with account-specific local pending metadata excluded from the cloud mirror; consume explicit history events because native Storage method replacement is unreliable, preventing stale hydration from erasing favorites after reload.

- Apply optional design styles through the single root DesignStyleSync and design-style helpers, storing account fields under account_settings.live and excluding its device copy from the legacy mirror; this keeps all screens and motion switches in sync without competing writers.

- Keep workout cue rules and device speech/tone output in voice-coach and use account-scoped useWorkoutPrefs; this prevents guessed cues and cross-account device preference inheritance.

- Use the shared WorkoutVideo for exercise, preview and session playback; never replace unavailable clips with unrelated samples, because browser policy and provider availability differ from a failed video file.
- Keep coach workspace requests on askCoach and include only explicit opt-in recorded totals, resetting conversation state on identity changes, so page links never disclose private history.

- Use the AI Gateway SDK in coach and workout-generation functions, with server-owned instruction/personality mappings and authenticated, bounded inputs, so caller text cannot become privileged messages or anonymous metered calls.

- Check the admin password only in the `admin-unlock` function against a server secret, recording a short-lived row the `is_admin*` database functions require; never gate admin access on browser storage or a password in client code.

- Verify admin biometric registration and assertions through WebAuthn in admin-unlock with account/site-bound, single-use challenges; registration requires an active admin unlock and keys invalidate with the admin password, preventing client-only biometric bypasses.

- Compute paid member analyses and exports in the `member-tools` function after it verifies the membership; the browser only renders the response, because tier checks in shipped code can be skipped.
- Keep admin predicates caller-only and false for disabled profiles, and enforce chat sender, thread-type and membership rules in policies and triggers, because client checks and broad participant policies allowed spoofing.
- Deliver push only to allow-listed push-service hosts, enforced by both the push_subscriptions constraint and send-push, because users write their own subscription rows and could otherwise aim server requests anywhere.
