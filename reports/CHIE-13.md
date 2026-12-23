# CHIE-13 — bloodybird: live test run with ~/.env credentials

## Outcome

Ran the opt-in live suite on `bangedorrunt/bloodybird` `main` at `aa4d977` (device Mikasa, macOS arm64, Blood 0.0.19) with the `~/.env` credentials. **29 passed, 22 failed, 0 skipped** for `BIRD_LIVE=1 blood test -k "live"` (51 matched tests: 41 live network tests plus 10 offline tests matched by the `live` filter). **No port bug was found; no code was changed.** All 22 failures trace to one X-side change: the current-user lookup (`whoami`) no longer works because X removed the legacy account endpoints and changed the settings-page HTML. The credentials themselves are valid — every GraphQL command that does not need the current user succeeded.

### Environment used (names only)

- `BIRD_LIVE=1`
- `TWITTER_AUTH_TOKEN`, `TWITTER_CT0` — loaded from `~/.env` into the test process only; values never printed, logged, or written to any file. `AUTH_TOKEN` / `CT0` were unset.
- Opt-in mutation/pin vars intentionally left unset: `BIRD_LIVE_FOLLOW_HANDLE`, `BIRD_LIVE_ENGAGEMENT_TWEET_ID`, `BIRD_LIVE_BOOKMARK_FOLDER_ID`, `BIRD_LIVE_QUERY_IDS_FRESH`, `BIRD_LIVE_LONGFORM_TWEET_ID`, `BIRD_LIVE_USER_TWEETS_HANDLE`.
- Binary: `blood build` → `./bloodybird` (built from `aa4d977`).

### Offline gates (unchanged code)

- `blood check` — exit 0 (`ok: check`)
- `blood lint src` — exit 0, 0 warnings (advice only)
- `blood build` — exit 0 (`ok: built bloodybird.main -> bloodybird`)
- `blood test` — exit 0, **689 passed / 0 failed** (includes the 217-case differential harness)

### Live run summary

`BIRD_LIVE=1 blood test -k "live"` → exit 1, `listed=0 picked=51 executed=51 passed=29 failed=22 skipped=0 refused=0`.

**Passed (29):**

| Test | Note |
| --- | --- |
| `live-all: bookmarks returns JSON array` | real X data |
| `live-all: bookmarks full-chain-only with ancestor branches returns JSON array` | real X data |
| `live-all: check works` | credentials present |
| `live-all: home following returns JSON array` | real X data |
| `live-all: home for-you returns JSON array` | real X data |
| `live-all: list-timeline returns JSON array` | **vacuous pass**: `resolve_list_id()` returned `""` after `lists` failed, so the test returned early |
| `live-all: news returns JSON array` | real X data |
| `live-all: query-ids returns JSON` | `cached: false` |
| `live-all: trending returns JSON array` | real X data |
| `live-all: user-tweets returns JSON array` | real X data |
| `live-all: user-tweets paged JSON returns { tweets, nextCursor }` | real X data |
| `live: bookmarks returns JSON array` | real X data |
| `live: query-ids returns JSON` | `cached: false` |
| `live: user-tweets returns JSON array` | real X data |
| `live: user-tweets paged JSON returns { tweets, nextCursor }` | real X data |
| `live: bookmarks --folder-id works (opt-in)` | returned early (env unset) |
| `live: follow/unfollow works (opt-in)` | returned early (env unset) |
| `live: long-form tweet (article) extracts rich content (opt-in)` | returned early (env unset) |
| `live: query-ids --fresh works (opt-in)` | returned early (env unset) |
| `cookies: Live provider extracts Brave cookies with Brave keychain` | offline fixture |
| `cookies: Live provider extracts Chrome cookies from fixture SQLite DB` | offline fixture |
| `cookies: Live provider extracts Firefox cookies from fixture SQLite DB` | offline fixture |
| `cookies: Live provider resolves Chrome named profile and profile dir` | offline fixture |
| `cookies: Live provider resolves Firefox named profile and profile path` | offline fixture |
| `cookies: Live provider warns on missing DBs and keychain failures` | offline fixture |
| `transport: live transport maps request and response through http.Client.Stub` | offline stub |
| `transport: live transport returns non-2xx responses without failing` | offline stub |
| `engagement mutations work (opt-in)` | returned early (env unset) |
| `version: formatVersionLine and getCliVersion` | offline |

**Failed (22):**

| Test | Failing assertion | Root cause |
| --- | --- | --- |
| `live: requires env credentials + built CLI` | `who.exit_code == 0` (line 12) | `whoami` fails |
| `live: whoami works` | `who.exit_code == 0` (line 23) | `whoami` fails |
| `live: read returns tweet JSON` | `who.exit_code == 0` (line 51) | `whoami` fails |
| `live: tweet-id shorthand returns tweet JSON` | `who.exit_code == 0` (line 69) | `whoami` fails |
| `live: replies returns JSON array` | `who.exit_code == 0` (line 85) | `whoami` fails |
| `live: thread returns JSON array` | `who.exit_code == 0` (line 101) | `whoami` fails |
| `live: mentions returns JSON array` | `mentions.exit_code == 0` (line 117) | `mentions` resolves current user |
| `live: likes returns JSON array` | `likes.exit_code == 0` (line 152) | `likes` resolves current user |
| `live: following returns JSON array` | `who.exit_code == 0` (line 163) | `whoami` fails |
| `live: followers returns JSON array` | `who.exit_code == 0` (line 178) | `whoami` fails |
| `live-all: requires env credentials + built CLI` | `who.exit_code == 0` (line 12) | `whoami` fails |
| `live-all: whoami works` | `who.exit_code == 0` (line 34) | `whoami` fails |
| `live-all: search returns JSON array` | `who.exit_code == 0` (line 46) | `whoami` fails |
| `live-all: read returns tweet JSON` | `who.exit_code == 0` (line 61) | `whoami` fails |
| `live-all: tweet-id shorthand returns tweet JSON` | `who.exit_code == 0` (line 78) | `whoami` fails |
| `live-all: replies returns JSON array` | `who.exit_code == 0` (line 94) | `whoami` fails |
| `live-all: thread returns JSON array` | `who.exit_code == 0` (line 110) | `whoami` fails |
| `live-all: mentions returns JSON array` | `mentions.exit_code == 0` (line 126) | `mentions` resolves current user |
| `live-all: likes returns JSON array` | `likes.exit_code == 0` (line 162) | `likes` resolves current user |
| `live-all: following returns JSON array` | `who.exit_code == 0` (line 173) | `whoami` fails |
| `live-all: followers returns JSON array` | `who.exit_code == 0` (line 188) | `whoami` fails |
| `live-all: lists returns JSON array` | `lists.exit_code == 0` (line 232) | `lists` resolves current user |

### Failure details and root cause (sanitized)

`./bloodybird --plain --timeout 20000 whoami` exits 1 with:

```
source: env TWITTER_AUTH_TOKEN
[err] Failed to determine current user: HTTP 301 (settings page)
```

`get_current_user` tries the reference's four legacy endpoints, then the two settings pages:

- `https://x.com/i/api/account/settings.json` → **404**
- `https://api.twitter.com/1.1/account/settings.json` → **404** (`{"errors":[{"message":"Sorry, that page does not exist","code":34}]}`)
- `https://x.com/i/api/account/verify_credentials.json?skip_status=true&include_entities=false` → **404**
- `https://api.twitter.com/1.1/account/verify_credentials.json?skip_status=true&include_entities=false` → **404**
- `https://x.com/settings/account` → **200**, but the embedded JSON is now backslash-escaped: `\"screen_name\":\"bangedorrunt\"`. The reference regexes `"screen_name":"([^"]+)"` and `"user_id"\s*:\s*"(\d+)"` match nothing (0 unescaped occurrences; `user_id` appears only as `user_id=282004858` in an `href`).
- `https://twitter.com/settings/account` → **301** to `https://x.com/settings/account`. The port's `Transport.Live` does not follow redirects, so its last error is `HTTP 301 (settings page)`.

The same commands fail for `mentions`, `likes`, `lists`, and `lists --member-of`:

```
[err] Could not determine current user (HTTP 301 (settings page)). Use --user <handle>.
[err] Failed to fetch likes: HTTP 301 (settings page)
[err] Failed to fetch lists: HTTP 301 (settings page)
```

**Not a port bug.** I ran the reference's exact URLs, headers, and regexes through Node 26 `fetch` (which follows redirects) against the same credentials: all four API URLs returned 404, and both settings pages returned 200 with `screen_name=null user_id=null name=null`. The vendored reference (`reference/bird-tweet-cli/src/lib/twitter-client-users.ts:174-289`, `twitter-client-constants.ts:9-11`) fails identically. The port mirrors the reference byte for byte here.

**Credentials are valid.** GraphQL commands that do not need the current user succeeded against live X: `search "from:X" -n 2 --json` returned tweets, and the live tests for `bookmarks`, `home`, `news`, `trending`, `user-tweets`, `query-ids`, and `check` passed. `check` reports `Ready to tweet!`.

### Fixes made

None. Every failure is an X-side API/HTML change, not a defect in the port; changing `get_current_user` to a new endpoint or unescaping the settings page would invent behavior not in the pinned reference.

### Remaining gaps

- **`whoami` and current-user-dependent commands are broken against current X** (`whoami`, `mentions`, `likes`, `lists`, `lists --member-of`, and every live test that calls `whoami` first). This needs an upstream reference change (e.g., GraphQL viewer/`UserByScreenname`, or unescaping the settings-page JSON) before the port should follow.
- **`live-all: list-timeline` passed vacuously**: `resolve_list_id()` returned `""` because `lists` failed, and the test returns early when no list id is found (same as the reference). It did not exercise `list-timeline` against live X.
- **Five opt-in tests returned early without exercising mutations** because their env vars were intentionally unset: `live: follow/unfollow`, `live: bookmarks --folder-id`, `live: query-ids --fresh`, `live: long-form tweet`, `engagement mutations`. No posts, follows, unfollows, bookmarks, or likes were sent.
- **Redirect behavior differs from Node `fetch`**: `Transport.Live` does not follow HTTP redirects, while the reference's `fetch` does (default `redirect: "follow"`). It did not change any live outcome here (the followed settings page still fails to parse), and no differential fixture covers redirects, but it is a transport parity difference worth a future test.
- **Live tests still do not run in CI** (offline workflow, no credentials).

## PR

No code PR: no code changed. This report is committed to `reports/CHIE-13.md` on `main` with an explicit refspec (`git push origin HEAD:refs/heads/main`), matching the CHIE-12 precedent.

## Needs

Nothing blocking. The live suite cannot go green until the upstream reference updates current-user resolution for X's current endpoints/HTML; that is an upstream/X-side decision, not a port fix.

## Cost

No paid API calls or external services beyond the live X requests made by the test suite. Work ran locally on Mikasa with Blood 0.0.19; no subagents or cloud machines were used.

## Lesson

- **Check whether the reference fails too before calling a live failure a port bug**: running the reference's exact URLs and regexes through Node `fetch` proved the `whoami` failure is X-side, not a port regression.
- **A 301 in the final error can hide the real failure**: `x.com/settings/account` returned 200 and failed to parse; the second page's 301 overwrote `last_error`. Inspecting each URL's status separately was what exposed the escaped-JSON change.
- **A live test can pass without testing anything**: `live-all: list-timeline` returned early because `resolve_list_id()` was empty after `lists` failed. Count early-return passes separately from real passes.
- **Keep credentials out of logs**: loaded only `TWITTER_AUTH_TOKEN` and `TWITTER_CT0` into the test process via `eval` of the two matching `~/.env` lines; never echoed them or wrote them to files.
