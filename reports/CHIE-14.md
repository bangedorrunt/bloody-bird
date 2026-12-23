# CHIE-14 — bloodybird: fix current-user resolution for current X + redirects

## Outcome

Fixed the one live-test blocker from CHIE-13 on `bangedorrunt/bloodybird` `main`
(device Mikasa, macOS arm64, Blood 0.0.19). `whoami` and the current-user-dependent
commands (`mentions`, `likes`, `lists`, `lists --member-of`, and every live test that
calls `whoami` first) now work against current X. `Transport.Live` now follows HTTP
redirects like Node `fetch`. All offline gates and the differential harness are green,
and the read-only live suite is green: **57 passed, 0 failed, 0 skipped**.

## Root cause

Current X changed current-user resolution:

- The four legacy endpoints in `get_current_user` (`x.com/i/api/account/settings.json`,
  `api.twitter.com/1.1/account/settings.json`, and both `verify_credentials.json`
  URLs) now return 404.
- `https://x.com/settings/account` returns 200, but the embedded JSON is inside a JS
  string with escaped quotes (`\"screen_name\":\"bangedorrunt\"`), so the reference
  regexes `"screen_name":"([^"]+)"` and `"user_id"\s*:\s*"(\d+)"` match nothing.
  The page also exposes unescaped `"viewerId":"282004858"` and
  `"viewerScreenName":"bangedorrunt"` fields, and the viewer user result carries
  `\"core\":{\"name\":\"...\",\"screen_name\":\"...\"}` and `\"rest_id\":\"282004858\"`.
- `https://twitter.com/settings/account` returns 301 to `x.com/settings/account`;
  `Transport.Live` did not follow redirects, while Node `fetch` (the reference)
  follows them by default.

The vendored TypeScript reference fails identically, so this is an upstream/X-side
change; the port now extends only the failure path.

## What changed

- `src/lib/transport.blood`: `Transport.Live` now calls
  `http.execute_with_redirects` with `RedirectConfig { max_redirects: 20,
  strip_sensitive_cross_origin: true, allow_https_downgrade: false }`, matching Node
  `fetch` redirect behavior (`301`/`302`/`303`/`307`/`308`, max 20 hops,
  `POST` -> `GET` on `301`/`302`/`303`, method/body preserved on `307`/`308`,
  `Cookie`/`Authorization` stripped cross-origin, `https` -> `http` downgrades
  rejected).
- `src/lib/twitter_client_constants.blood`: added `unescape_js_string` (turns JS-string
  escapes `\"` and `\\` back into JSON text), `extract_viewer_screen_name`,
  `extract_viewer_id`, and `extract_rest_id`.
- `src/lib/twitter_client_base.blood`: `parse_current_user_html` keeps the reference
  regex extraction as the primary path. If either `screen_name` or `user_id` is
  missing, it retries the same regexes on the JS-unescaped page, then falls back to
  `viewerScreenName` / `viewerId` (and the first `rest_id` as a last resort). The
  reference's candidate order (four API URLs, then both settings pages) is unchanged.
- `README.md`: documented the redirect parity fix, the current-X settings-page
  fallback, the intentional divergence from the pinned reference, and the GraphQL
  probe results.

### Tests added (11 new; 689 -> 700)

- `src/lib/transport_tests.blood` (6): redirect following through
  `http.Client.Stub` — 302 GET follow, 302 POST -> GET with body/content-type
  dropped, 303 PUT -> GET, 307/308 preserve POST method/body, cross-origin strips
  `cookie`/`authorization` but keeps custom headers, and 20-hop limit fails with
  `more than 20 redirects` after 21 requests.
- `src/lib/twitter_client_constants_tests.blood` (2): `unescape_js_string` behavior
  and viewer/`rest_id` extractors.
- `src/lib/twitter_client_base_tests.blood` (3): escaped settings-page JSON with
  `viewerId`/`viewerScreenName`, escaped page with `rest_id` fallback, and viewer
  fields without escaped core.

## Live results before/after

Environment: `BIRD_LIVE=1`, `TWITTER_AUTH_TOKEN` and `TWITTER_CT0` loaded from
`~/.env` into the test process only (values never printed, logged, or written to any
file); `AUTH_TOKEN` / `CT0` and all opt-in mutation/pin vars unset. Read-only checks
only.

- **Before (CHIE-13, `aa4d977`)**: `BIRD_LIVE=1 blood test -k "live"` → 51 picked,
  29 passed, 22 failed. All 22 failures traced to `whoami` / current-user resolution.
- **After (this change)**: `BIRD_LIVE=1 blood test -k "live"` → exit 0, 57 picked,
  57 passed, 0 failed, 0 skipped. The 57 include 41 live network tests, 10 existing
  offline tests matched by the `live` filter, and 6 new offline transport redirect
  tests (all named `live transport ...`).

Manual read-only checks with the built `./bloodybird`:

- `whoami` → exit 0, `@bangedorrunt (bangedorruntヽ(ヅ)ノ)`, `user_id: 282004858`.
- `mentions -n 2 --json` → exit 0, JSON array with real tweets.
- `likes -n 2 --json` → exit 0, JSON array with real tweets.
- `lists --json` → exit 0, JSON array with real lists.
- `lists --member-of --json` → exit 0, JSON array with real memberships.
- `list-timeline 1889212662569144342 -n 5 --json` → exit 0, `[]` (real call; the
  resolved list has no tweets).

### Per-test live run (all 57 passed)

Live network tests (41): `live-all: bookmarks returns JSON array`,
`live-all: bookmarks full-chain-only with ancestor branches returns JSON array`,
`live-all: check works`, `live-all: followers returns JSON array`,
`live-all: following returns JSON array`, `live-all: home following returns JSON array`,
`live-all: home for-you returns JSON array`, `live-all: likes returns JSON array`,
`live-all: list-timeline returns JSON array`, `live-all: lists returns JSON array`,
`live-all: mentions returns JSON array`, `live-all: news returns JSON array`,
`live-all: query-ids returns JSON`, `live-all: read returns tweet JSON`,
`live-all: replies returns JSON array`, `live-all: requires env credentials + built CLI`,
`live-all: search returns JSON array`, `live-all: thread returns JSON array`,
`live-all: trending returns JSON array`, `live-all: tweet-id shorthand returns tweet JSON`,
`live-all: user-tweets paged JSON returns { tweets, nextCursor }`,
`live-all: user-tweets returns JSON array`, `live-all: whoami works`,
`live: bookmarks --folder-id works (opt-in)` (early return, env unset),
`live: bookmarks returns JSON array`, `live: follow/unfollow works (opt-in)` (early return),
`live: followers returns JSON array`, `live: following returns JSON array`,
`live: likes returns JSON array`, `live: long-form tweet (article) extracts rich content (opt-in)`
(early return), `live: mentions returns JSON array`, `live: query-ids --fresh works (opt-in)`
(early return), `live: query-ids returns JSON`, `live: read returns tweet JSON`,
`live: replies returns JSON array`, `live: requires env credentials + built CLI`,
`live: thread returns JSON array`, `live: tweet-id shorthand returns tweet JSON`,
`live: user-tweets paged JSON returns { tweets, nextCursor }`,
`live: user-tweets returns JSON array`, `live: whoami works`.

Offline tests matched by `-k live` (16): `cookies: Live provider extracts Brave cookies
with Brave keychain`, `cookies: Live provider extracts Chrome cookies from fixture SQLite DB`,
`cookies: Live provider extracts Firefox cookies from fixture SQLite DB`,
`cookies: Live provider resolves Chrome named profile and profile dir`,
`cookies: Live provider resolves Firefox named profile and profile path`,
`cookies: Live provider warns on missing DBs and keychain failures`,
`transport: live transport follows redirects like fetch`,
`transport: live transport maps request and response through http.Client.Stub`,
`transport: live transport preserves POST method and body on 307 and 308`,
`transport: live transport returns non-2xx responses without failing`,
`transport: live transport rewrites POST to GET on 302 and drops body`,
`transport: live transport rewrites PUT to GET on 303`,
`transport: live transport stops after 20 redirects`,
`transport: live transport strips cookie and authorization on cross-origin redirect`,
`engagement mutations work (opt-in)` (early return), `version: formatVersionLine and getCliVersion`.

The previous vacuous `live-all: list-timeline` pass is no longer vacuous: `lists` now
resolves a real list ID (`1889212662569144342`), so the test actually invokes
`list-timeline` against live X instead of returning early.

### Offline gates

- `blood check` — exit 0 (`ok: check`)
- `blood test` — exit 0, 700 picked, 681 passed, 19 cached, 0 failed
- `blood lint src` — exit 0 (advice only; no warnings)
- `blood build` — exit 0 (`ok: built bloodybird.main -> bloodybird`)
- `blood test -k differential` — exit 0, 1 picked, 1 passed (217 recorded cases)

## Divergence from the pinned reference

- `Transport.Live` now follows redirects like Node `fetch`; the reference's `fetch`
  already did, so this closes a parity gap rather than diverging.
- `get_current_user` succeeds on current X's escaped settings page where the pinned
  reference returns `Could not parse settings page for user info`. The primary path
  (reference candidate order and regexes) is unchanged, so all recorded differential
  fixtures still match the reference. The extension is covered by unit tests, not
  differential fixtures, because the differential harness records the reference's
  behavior.
- GraphQL probe: `UserByScreenName` (query IDs `xc8f1g7BYqr6VTzTbvNlGw`,
  `qW5u-DAuXpMEG0zA1F7UGQ`, `sLVLhk0bGj3MVFEKTdax1w`) returned 200 with the client's
  headers for the authenticated screen name. The `Viewer` query IDs embedded in the
  settings page (`sUuqkmiut_Gy0VhiipdyZw`, `C52j7bLybh-yjwKB0icWqQ`) returned 422
  `GRAPHQL_VALIDATION_FAILED`. The settings-page fallback is used because it needs no
  extra query ID.

## Remaining gaps

- Live tests still do not run in CI (offline workflow, no credentials).
- The five opt-in mutation tests still return early because their env vars were
  intentionally unset; no posts, follows, unfollows, bookmarks, or likes were sent.
- The settings-page fallback depends on X's current embedded fields
  (`viewerId`/`viewerScreenName` and escaped `core`/`rest_id`). If X changes the page
  again, a GraphQL `Viewer` query with a discovered query ID would be the next
  fallback; the current page's embedded Viewer IDs do not validate.
- `live-all: list-timeline` now makes a real call, but the resolved list returned an
  empty array, so it does not assert non-empty timeline content.
