# Tepki

This is a NextJS video discovery application.

To get started, take a look at src/app/page.tsx.

## Member search ranking

When the server-side `MEMBER_SEARCH_RERANK_ENABLED=true` flag is set, signed-in
Tepki members automatically get enhanced ranking for text searches sorted by
relevance. Guests keep standard results and see a sign-up link beside the
search box. Sign-up and login preserve the original search. Other sorts,
filter-only browsing and similar videos are unchanged.

Enable the matching flag on `tepki-svc` first, with its Cohere key and Firebase
verification configured. Do not configure a Cohere key in the web app.
The member route is uncached and forwards the user's Firebase ID token to the
service for verification. Standard server-rendered search remains the fallback.

## Admin annotations

The annotation workflow lives at `/annotate`. Only signed-in Firebase administrators
with the `admin: true` custom claim can see annotation entry links, open a
tweet link or ID, save a private draft, and publish directly to MongoDB.
No separate approval is needed. `/contributions` shows
signed-in users their existing contributions; non-admins cannot edit them.
Direct editor URLs and backend editing endpoints also require admin access.
The old `/admin/annotations` URL redirects to `/contributions`.
Editing an existing annotation changes the public record only when Publish is
clicked; draft autosaves remain private. Old pending contributions can also be
published directly by their admin author.

The editor's "Show in trending" checkbox is saved immediately, independently of
draft publication. The home page shows up to 12 distinct videos under "Trending":
marked, published active videos first, in mark order, followed by recently added
videos. With no marked videos, recent videos fill the section without an empty
trending notice. Unchecking removes a video from the marked selection. Deploy the
service before the web editor. Existing
time-limited curated lists are not imported into the new selection.

The editor is laptop-first (tuned for 1366×768): a compact sticky toolbar holds
back, status, save state, a "next tweet" input and Save/Publish, while a
two-column layout keeps the sticky preview on the left and fields on the right.
All fields live in one form: the "other details" (film/series/show, music,
sport, animal, art) are always visible in the same card below tags and people, with
no separate or collapsible panel. All these fields, tags and people are chip inputs: Enter, comma
or Tab adds, ↑/↓ picks vocabulary suggestions, Backspace removes the last chip
and pasting comma/newline separated lists creates several chips. A
"suggestions from similar videos" box offers one-click values from semantically
similar published annotations. The first empty main field is focused on load;
publishing without a title shows an inline error on the title field.

Shortcuts: `Ctrl/Cmd+Enter` publish, `Ctrl/Cmd+S` save, `Alt+1…4` focus title,
spoken words, tags, people, `Alt+5` film/series/show. Pasting an x.com or
twitter.com status link anywhere outside a field opens that tweet; after Publish
focus moves to the next-tweet input.
Existing tweet IDs load the current published annotation; a private draft or
legacy pending contribution takes precedence. Old approved/rejected contribution
snapshots do not replace newer published fields.

Admins can browse `/admin/annotations/catalog` from the annotation navigation.
It lists all published annotation records, including legacy imports and other
admins' publications, with exact totals and 20 records per page. Title search
(case-insensitive literal text) and exact tweet-ID search share the `q` URL
parameter; pagination uses `page`. Search resets the page, while reload/back
preserve the URL state. Deleted or missing tweets remain visible with labels.
Only a selected record loads an embed; each record links directly to the editor.
Records show the tweet's `inserted_at` as the added date and, when available,
the annotation's `updated_at` as a separate update date.

Configure `API_BASE_URL` on the Next.js server to point to `tepki-svc`; each
deployment points to its own service (`prod` web → `APP_ENV=prod` service backed
by the `reaction` database, `dev` web → `APP_ENV=dev` service backed by
`reaction-dev`). Use the same Firebase project for the web app and service. The annotation proxy forwards
the signed-in user's Firebase ID token, not a client-supplied user ID. The service
verifies identity, ownership and the `admin: true` Firebase custom claim on every
protected operation. See the service README for Firebase Admin, MongoDB
transactions and read-only Firebase user listing. No service credentials belong in
`NEXT_PUBLIC_*` variables.

The editor sends `X-Annotation-Schema-Version: 2`; the proxy forwards that version
and blocks old browser tabs with an explicit refresh error. Before forwarding any
write, the proxy checks the authenticated service's `/api/annotations/me`
response for `schema_version: 2`, preventing writes to a service that has not yet
been upgraded. Legacy scalar responses and missing art values still load as lists.
Deploy the compatibility-first public UI (PR #19), then fully deploy the v2
service, then this editor. Old editor tabs must refresh; preserve any unsaved
input before refreshing. During the service/web transition, editing can be
temporarily unavailable, but public browsing is unchanged. Do not roll the
service back to v1 after list writes or migration; a web rollback can disable
editing without removing the service's v2 protection.

New tweets use the same browser-side X embed as the public catalog; no X API
token or server-side metadata lookup is required. The backend validates the tweet
URL/ID and prepares a private embed-only candidate. The admin checks the embed
before publishing; the backend cannot verify video availability from an ID alone.
On Publish, new or incomplete tweets obtain MP4 URL, duration and timestamp from
FxTwitter first, then Twitter's `tweet-result` endpoint if FxTwitter fails.
If neither yields valid video metadata, publication fails explicitly and the draft
is preserved. Missing view counts remain null (syndication's zero placeholder is
not treated as the actual view count). Complete existing catalog metadata is reused.
Candidates and autosaved drafts do not enter the public catalog before Publish.
The editor saves changed drafts after a short idle period, shows
save errors, and preserves local input on revision conflicts. Reloading after a
conflict is explicit and asks before discarding local input and rebasing on the
latest published record. Publication is transactional and retries are idempotent.

Validation: `npm run test:annotations`, `npm run typecheck`, `npm run build`.

## Name lookup administration

Firebase administrators manage equivalent-name groups at `/admin/aliases`.
Each group has one canonical name and 1–25 distinct aliases (up to 100 characters
per name). These are explicit admin-approved equivalences, including any
actor/character pairs the admin intentionally groups; there is no automatic
role inference. Existing annotation labels are never rewritten.

Search expands a name in both directions when it is the whole query, ignoring case
and normalizing Unicode/whitespace. A name embedded in a longer query as whole words
is replaced in place (at most four variants); partial names are not expanded.
MongoDB matches all group names; Qdrant uses a shared fusion of dense/sparse
prefetches for each variant. Unmapped queries are not expanded.
No reindex or production seed is required to deploy the code.

Creating or editing a group whose name overlaps another group returns a conflict;
edit the existing group instead. Update/delete requests include revisions to
prevent overwriting concurrent edits. Save conflicts preserve entered text and
refresh the list; editing another group or cancelling asks before discarding
unsaved input. Deleting requires confirmation.

Deploy the companion service first and verify `/api/annotations/aliases` appears
in its OpenAPI schema before deploying this UI. Production groups must be entered
explicitly by an administrator; test examples are seeded only in dev.

## Search filler phrase administration

Firebase administrators manage request phrases ignored by search (for example
"bulur musun", "var mı", "videosu") at `/admin/noise-terms`. Each phrase is
1–60 characters. The service removes them as whole words, ignoring case and
Turkish characters, and also matches written-together forms ("bulurmusun");
@mentions are always removed. If nothing would remain, the original query is used.
Changes apply within a minute. Update/delete requests include revisions.
Deploy the companion service (`/api/annotations/noise-terms`) before this UI.

Controlled browser regressions use synthetic Firebase responses and annotation
data, without real accounts or database writes. With a local web server running:

```powershell
$env:E2E_BASE_URL="http://localhost:3127"; $env:E2E_CONTROLLED_ANNOTATIONS="1"
npm run test:e2e -- annotation-workspace.spec.ts --project=chromium
```

## Search ranking and sorting

Search defaults to 90% hybrid relevance, 5% freshness and 5% popularity.
Hybrid scores are divided by the maximum in the candidate pool. Freshness uses
the tweet publication timestamp, falling back to its insertion timestamp, and
is normalized across the known date range. Popularity uses `log(1 + views)`
divided by the pool maximum of that value. Missing metrics contribute zero;
malformed metrics are logged and treated as missing.

Relevance, Newest and Popular use the same fixed pool of up to 500 hybrid
candidates, reduced to stay within the total alias-query budget. The response
advertises `candidate_limit`; sorting is not across the entire archive.
Normalization and stable hybrid-score/tweet-ID tie-breakers keep
pagination consistent for unchanged data; there is no frozen snapshot if the
underlying data changes.

The interface defaults to relevance without a sort selector. Existing URLs with
`sort=relevance|newest|popular` retain their mode on subsequent pages and searches.

If Qdrant is unavailable, the explicit keyword-fallback notice remains visible.
The same alias names are used; relevance keeps its existing keyword order (there
is no hybrid score to blend), while Newest/Popular sort all active keyword matches
by publication/insertion time or views. Deploy the service before this UI.

## Shareable search filters

Home search accepts repeated `people`, `program` and `sport` URL parameters,
for example `/?people=Ada&people=Grace&program=Show&sort=newest`.
Values within a category are OR-ed; categories are AND-ed. Filters can browse
without a text query. Changing a filter resets `page`, preserving `query` and
`sort`; reload, pagination and browser back/forward retain the URL state.
Card/detail metadata links open category-specific filter URLs.

Filters open from a compact button beside the search box (below it on narrow
screens), with the active selection count visible even when closed. The panel
fits the viewport, scrolls on short screens, and does not push the video feed
down. Escape closes it and returns focus to the button.

Each localized category offers a keyboard combobox: type to fetch public
vocabulary lazily, use Arrow Up/Down and Enter to select, and Escape to close.
People suggestions use canonical approved aliases and unique-video counts.
Selected chips are individually removable; clear preserves the query/sort.
The API permits five values per category and 100 characters per value.
Malformed URL filters show an explicit localized alert, never an unfiltered
fallback. Loading, vocabulary errors with retry, empty filtered results, service
and errors with fresh server retry remain distinct.

Filters need the companion service (#24) endpoints. Qdrant payload/index
backfill happens through the service's normal reconciliation. Missing Qdrant
filter coverage uses the service's explicit MongoDB fallback.

Validation adds URL/API-shape unit tests and controlled
`e2e/search-filters.spec.ts` browser coverage for URL state, aliases, keyboard
input, errors/retries, metadata links, mobile layout, EN/TR and open-popup
accessibility in light/dark themes. Use `E2E_CONTROLLED_CATALOG=1`,
`E2E_OFFLINE=1`, and the synthetic catalog fixture; no real accounts or writes
are required.

## Public video cards

Videos with a known duration greater than zero and at most five seconds offer
“Make sound sticker” on public cards and the detail page. The dialog downloads
the source through the existing proxy and processes it locally into a square,
sound-bearing MP4, preserving the original audio. Framing can be adjusted along
the long edge. Files over 40 MiB, dimensions over 4096 pixels, videos without an audio track,
unverified or over-five-second durations, and unsupported codecs are rejected
explicitly. Processing requires browser media codec support and is not guaranteed
on all devices. WhatsApp sound-sticker import may be available only in Android
Beta accounts where the feature is enabled; elsewhere the MP4 is a normal video.
The media processing library is Mediabunny
([MPL-2.0](https://www.mozilla.org/en-US/MPL/2.0/);
[source for version 1.66.5](https://github.com/Vanilagy/mediabunny/tree/v1.66.5)).

Public previews use X's embed with a text-less `twitter-tweet` blockquote, which
makes X render only the media (not the full tweet card). Cards retain the
title, annotation links and actions; a valid `author_username` from the catalog
adds a compact `@username` profile link below the title. Missing/invalid usernames
are not inferred from the tweet URL. Admin annotation previews still show the
full tweet. Lazy loading, the shared widget script, privacy mode, and explicit
unavailable/timeout fallback links remain unchanged.
The random page caps the whole card at the X preview's 560px width limit, so
the title and actions align with the video without empty side gutters.

The tag cloud pauses automatically on hover or keyboard focus, with no separate
pause button. Reduced-motion preferences keep the tags stationary.

## Latest videos and public API limits

`/last-added?page=N` uses the backend's explicit `has_more` flag for Next/Previous
navigation. Both browser and server clients require that flag; an upstream error
or malformed response is not displayed as an empty catalog. The backend returns
one page, not an exact catalog count.

Random-video server requests use `cache: 'no-store'` without timed revalidation,
so each request fetches a fresh selection without conflicting Next.js cache options.

The footer displays the count of annotations not marked deleted whose associated
tweet exists and is not marked deleted, returned by `GET /api/stats/public`.
The web revalidates every 15 minutes and the service also caches for 15 minutes,
so the count can be up to 30 minutes old. If the count is unavailable, the footer
remains usable and the server logs the failure. The web allows up to 25 seconds
for a cold query; the service limits the database query to 20 seconds.

The Popular page's "This year" filter uses the current calendar year beginning
January 1 at 00:00 UTC. It requires the service's `period: "year"` support;
deploy the service change before deploying this frontend.

Video detail pages advertise a generated 1200×630 branded title image for
Open Graph and X large-image cards. This is not a video thumbnail or an inline
player; actual rendering depends on the sharing platform.

All public video proxies and server-side fetches preserve the ingress
`X-Forwarded-For` chain. The ingress must append/replace it using the actual peer,
and the backend must trust only the known web/ingress addresses through
`FORWARDED_ALLOW_IPS`. `X-Session-Id` is for analytics, not quota identity.

The controlled latest-pagination browser regression can be run with a local
fixture backend and web server:

```powershell
node .\e2e\fixtures\catalog-server.cjs
# In another terminal, with an existing production build:
$env:API_BASE_URL="http://127.0.0.1:8127"; npm run start -- -p 3127
# In a third terminal:
$env:E2E_BASE_URL="http://localhost:3127"; $env:E2E_CONTROLLED_CATALOG="1"
npm run test:e2e -- latest-pagination.spec.ts
```

The fixture serves only 25 synthetic videos and performs no external writes.
It also supplies public discovery, video detail, search, and sitemap responses.
The public sitemap contains a random sample of up to 1,000 videos and refreshes daily.
Run the public-page and controlled annotation regressions against the same servers:

```powershell
$env:E2E_BASE_URL="http://localhost:3127"
$env:E2E_CONTROLLED_CATALOG="1"
$env:E2E_CONTROLLED_ANNOTATIONS="1"
npm run test:e2e -- public.spec.ts latest-pagination.spec.ts annotation-workspace.spec.ts
```

In controlled catalog mode, public-page tests intercept Firebase authentication
failures and block Firestore and external tweet embeds. Annotation tests use
synthetic Firebase tokens and intercepted API responses, not real accounts.

## Continuous integration

Pull requests and pushes to `main` run typecheck, lint, Node tests, a production
build, and Chromium tests. CI uses placeholder Firebase settings, the local
catalog fixture, offline font responses, and a browser guard that blocks external
requests; no application credentials are needed. Lint permits at most the
current 60 warnings and fails on errors. A green CI run is required before merge,
even where branch protection is unavailable.

# Random discovery

Random uses 70% selection from annotations approved/updated in the last 30 days
and 30% from the whole archive; X views and likes do not affect selection.
The archive branch can also select recent annotations, so 70% is a branch
probability, not a quota. Dates prefer the published annotation's `updated_at`
(set on approval), then `created_at`, then its legacy ObjectId timestamp.
Approving an edit makes an older video recent again; drafts and rejections do not.
Service settings `RANDOM_RECENT_PROBABILITY` and `RANDOM_RECENT_DAYS` tune the defaults.

The Random page sends at most 50 oldest-first `exclude_ids` query parameters.
Only the last 50 unique shown IDs are stored in this tab's `sessionStorage`;
no new cookies, analytics provider, or cross-tab history are added. If storage
is unavailable, the page logs a warning and retains in-memory history.
Empty recent pools fall back to the archive. If exclusions exhaust the active
archive, only the oldest still-eligible seen ID is released. Failed requests
show a retryable error instead of claiming that the archive is empty.

Both branches first probe 64 candidates with `$sample` first to allow the random
cursor; active annotations and tweets are checked before returning a video.
If that probe misses recent videos, an indexed date-range sample is used.
Rejected batches trigger an exact eligibility sample, not a false 404.
Each aggregation has a 5-second server limit.
Roll out the service first (including its date indexes), then the web.

# Anonymous visitor identity

`src/proxy.ts` issues a random visitor ID (`tepki_vid`, 365 days) and session ID
(`tepki_sid`, 30 minutes, renewed on activity). Responses that set them are sent
as `Cache-Control: private`. The former `tepki_user_id` cookie is migrated and removed.

Set `ANALYTICS_HASH_SECRET` (server-only, e.g. `openssl rand -hex 32`) in production:
signed-in user IDs are sent only as an HMAC and are omitted while it is missing.
Changing it makes existing users look new.

With `NEXT_PUBLIC_ANALYTICS_CONSENT_REQUIRED=true` (build-time, off by default) no
identifiers or product events, including server-side searches, are recorded until
the visitor accepts. Deploy the service first; it enforces `X-Analytics-Consent`.

## Traffic attribution

The first `page_view` in each browser tab session includes the referrer hostname
and any `utm_source`, `utm_medium`, or `utm_campaign` values in event metadata.
Referrer paths and unrelated query parameters are not sent. The tab-scoped
`sessionStorage` marker prevents later page views from repeating attribution.

## Bot and client metadata

The click-log proxy forwards the incoming browser `User-Agent` to the service
as `X-Client-User-Agent` (up to 512 characters). The service logs it with a
best-effort `is_bot` classification and adds `is_bot` to the New Relic
transaction. This is an analytics hint, not a security or access-control signal.

The web UI calls the service through server components and actions. Its public
API routes are limited to downloads, click logging, and authenticated annotation
requests; each page view sends a `page_view` click event without a separate
activity action. The former public catalog proxy routes are no longer available.

## Visitor identity for backend rate limits

For coordinated service #22 rollout, configure server-only
`BACKEND_VISITOR_SECRET` (at least 32 characters, matching service
`VISITOR_IDENTITY_SECRET`) and `BACKEND_TRUSTED_PROXY_HOPS` (1-10).
The hop count must match a verified ingress that appends/replaces the real
visitor address in `X-Forwarded-For`; never trust a caller-supplied leftmost IP.
Do not expose an origin that bypasses that ingress. Incoming visitor signatures
are not forwarded: the server computes its own short-lived HMAC signature.
No secret means the existing peer-based behavior remains. Never use a
`NEXT_PUBLIC_` secret. Enable only after service support is deployed.
