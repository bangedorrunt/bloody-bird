# bloodybird

A Blood port of [bird-tweet-cli](https://github.com/BunsDev/bird-tweet-cli) (`@steipete/bird` v0.8.0, MIT).

**Status: Phase 4a** — all 24 commands are wired end to end, and browser cookie
extraction now covers Safari, Chrome, Brave, and Firefox behind injectable seams
(`KeychainProvider` and `BrowserCookieProvider`). Chrome/Brave/Firefox SQLite
stores are read with `bsqlite`; Chromium v10/v11 cookies are decrypted with a pure
Blood AES-128-CBC + PBKDF2-HMAC-SHA1 implementation. The live network tests from
`tests/live/live.test.ts` and `tests/live/live-all.test.ts` are ported and gated by
`BIRD_LIVE=1`, and `.github/workflows/ci.yml` runs the offline gates. Eleven
`pkg/verify` models cover the stateful protocols. The remaining gaps are listed
below.

## Requirements

- Blood 0.0.19 (`export PATH="$HOME/.blood/bin:$PATH"`).
- No other runtime dependencies. `pkg/verify` is resolved as a test dependency from
  the Blood package registry (cached under `.blood/pkgs/`).

## Build, test, lint

```bash
export PATH="$HOME/.blood/bin:$PATH"

blood check          # type/ownership/effect check
blood test           # 620 tests (unit, property, model conformance, mutation)
blood lint src       # 0 warnings (advice only)
blood lint           # includes pkg/verify advice (does not fail the exit code)
blood build          # builds ./bloodybird
```

`blood test` exits 2 when no test matches a filter; use `blood test --list` to see
test names. The binary is ignored by git (`/bloodybird`). The live tests are skipped
unless `BIRD_LIVE=1` is set; see [Live tests](#live-tests).

CI (`.github/workflows/ci.yml`) installs Blood and clang on `ubuntu-latest`, runs
`blood pkg fetch`, then `blood check`, `blood test`, `blood lint src`, and
`blood build`.

## Reference source

The TypeScript source is vendored read-only under `reference/bird-tweet-cli/` at
commit `463510899261c7d708310b62fbbe0ef6d9b87935` of `BunsDev/bird-tweet-cli`
(the package is `@steipete/bird` v0.8.0; the upstream history is `jawond/bird`).
Its `LICENSE` is kept alongside the source. Behavior, flags, output strings, and
test fixtures are ported from this snapshot; do not invent new behavior.

## Layout

| Path | Contents |
| --- | --- |
| `src/main.blood` | Entry: `--help`, `--version`, config/env setup, dispatch for all 24 commands. |
| `src/lib/ascii.blood` | ASCII helpers used by extractors and formatting. |
| `src/lib/extract_tweet_id.blood` | Tweet ID extraction from IDs/URLs (mirrors `looksLikeTweetInput` quirks). |
| `src/lib/extract_list_id.blood` | List ID extraction from IDs/URLs. |
| `src/lib/extract_bookmark_folder_id.blood` | Bookmark folder (collection) ID extraction. |
| `src/lib/normalize_handle.blood` | `@handle` normalization. |
| `src/lib/cli_args.blood` | Shorthand invocation resolution (`bird <tweet-id-or-url>`). |
| `src/lib/jsnum.blood` | JS `parseInt` / `Number` prefix semantics. |
| `src/lib/paginate_cursor.blood` | `Paginator<T>` state machine and sync `paginate_cursor` driver. |
| `src/lib/thread_filters.blood` | Thread metadata, full-chain and author-only filters. |
| `src/lib/output.blood` | Output formatting helpers (plain/JSON/emoji modes). |
| `src/lib/date.blood` | ISO and Twitter date parsing to epoch ms. |
| `src/lib/json5.blood` | JSON5 subset parser/stringifier and `Value`. |
| `src/lib/config.blood` | `BirdConfig`, JSON5 config parsing/merge, env precedence, cookie/credential resolution. |
| `src/lib/version.blood` | Version resolution (`BIRD_VERSION`, `BIRD_GIT_SHA`, package files, git metadata). |
| `src/cli/program.blood` | 24-command registry, global options, parser, defaults, help rendering. |
| `src/cli/pagination.blood` | `--all` / `--cursor` / `--max-pages` / `--delay` flag parsing. |
| `src/cli/validate.blood` | Command/option validation. |
| `src/cli/shared.blood` | MIME detection, media spec validation, and `load_media` for `--media`/`--alt`. |
| `src/cli/colors.blood` | ANSI `CliColors` and colored status/label prefixes. |
| `src/data/query_ids.blood` | 18 GraphQL query IDs. |
| `src/data/features.blood` | Global and list feature-flag sets, merge/apply overrides. |
| `src/types/tweet.blood` | `Author`, `MediaKind`, `TweetMedia`, `Article`, `Tweet`, `ThreadPosition`, `TweetWithMeta`. |
| `src/lib/transport.blood` | `Transport` service, `Transport.Fake` scripted layer, `Transport.Live` over `pkg/http`, multipart encoding. |
| `src/lib/cookies.blood` | Pure credential resolution (`resolve_credentials_with`), `KeychainProvider` and `BrowserCookieProvider` services/layers, Safari binarycookies parser, Chrome/Brave/Firefox SQLite readers, Chromium cookie decryption, host matching, dedupe. |
| `src/lib/aes_cbc.blood` | Pure AES-128-CBC decrypt, PKCS7 unpadding, PBKDF2-HMAC-SHA1 Chromium key derivation, S-box tables. |
| `src/lib/runtime_query_ids.blood` | Query-ID snapshot parse/serialize, pure store state machine, effectful `QueryIdStore`, bundle/operation scanners. |
| `src/lib/runtime_features.blood` | Feature override loading/merging, cache path, JSON serialization, refresh. |
| `src/lib/twitter_client_features.blood` | 13 GraphQL feature builders and expected maps generated from the TS client. |
| `src/lib/twitter_client_constants.blood` | API URLs, settings regex extraction, 29 fallback query IDs, baked overlay, target operations. |
| `src/lib/twitter_client_types.blood` | GraphQL result wrapper, result structs/enums, client options. |
| `src/lib/twitter_client_utils.blood` | Article/media/note-tweet extraction, Draft.js content-state renderer, tweet/user/instruction mapping. |
| `src/lib/twitter_client_base.blood` | `TwitterClient` state, constructor, headers, query-ID methods, `get_current_user`, GraphQL POST with 404 refresh/retry. |
| `src/lib/twitter_client.blood` | Facade over the client core (`create_client` plus internal wrappers and JSON helpers). |
| `src/lib/twitter_client_read.blood` | Shared read helpers: JSON navigation, URL/form encoding, HTTP over `Transport`, retry, query-ID fallback, pure `paginate_tweets_with_sleep` + `paginate_tweets`, stable created-at sort. |
| `src/lib/twitter_client_tweet_detail.blood` | `TweetDetail` GET/POST fallback, 404 refresh/retry, `get_tweet`, `get_replies`, `get_thread`, paged variants. |
| `src/lib/twitter_client_timelines.blood` | Bookmarks, likes, and bookmark-folder timelines (single page + paged). |
| `src/lib/twitter_client_search.blood` | `SearchTimeline` POST with query-ID fallback, validation refresh, `search`, `get_all_search_results`. |
| `src/lib/twitter_client_home.blood` | `HomeTimeline` / `HomeLatestTimeline` single page + paged. |
| `src/lib/twitter_client_user_tweets.blood` | `UserTweets` timeline with a 10-page hard cap. |
| `src/lib/twitter_client_users.blood` | Following/followers GraphQL + REST fallback, paged. |
| `src/lib/twitter_client_user_lookup.blood` | Screen-name lookup, user ID lookup, `AboutAccountQuery`. |
| `src/lib/twitter_client_lists.blood` | Owned lists, memberships, list timeline (single + paged). |
| `src/lib/twitter_client_bookmarks.blood` | `DeleteBookmark` mutation (`unbookmark`). |
| `src/lib/twitter_client_engagement.blood` | Like/unlike, retweet/unretweet, bookmark mutations (ported and tested; no CLI command in the 24-command surface). |
| `src/lib/twitter_client_posting.blood` | Tweet/reply creation: variables JSON, `CreateTweet` 404 refresh/retry, bare GraphQL fallback, code-226 `statuses/update.json` fallback. |
| `src/lib/twitter_client_media.blood` | Media upload: MIME category, chunking, INIT/APPEND/FINALIZE forms, processing-status polling, alt-text metadata. |
| `src/lib/twitter_client_follow.blood` | Follow/unfollow: REST two-host fallback, GraphQL `CreateFriendship`/`DestroyFriendship` fallback, 404 refresh/retry. |
| `src/lib/twitter_client_news.blood` | Explore tab timelines, news item parsing, pure `merge_news_tabs`, optional related-tweet enrichment. |
| `src/lib/json_out.blood` | camelCase JSON serializers for tweets, users, lists, news, and about profiles. |
| `src/lib/test_support_tests.blood` | Shared fixtures for tests (fake transport, GraphQL bodies, env/cache helpers). |
| `src/cli/render.blood` | Tweet/user/list/news/about rendering, post-count formatting, thread metadata output. |
| `src/commands/read.blood` | `read`, `replies`, `thread` handlers. |
| `src/commands/search.blood` | `search`, `mentions` handlers. |
| `src/commands/home.blood` | `home` handler. |
| `src/commands/user_tweets.blood` | `user-tweets` handler. |
| `src/commands/users.blood` | `following`, `followers`, `likes`, `whoami`, `about` handlers. |
| `src/commands/lists.blood` | `lists`, `list-timeline` handlers. |
| `src/commands/bookmarks.blood` | `bookmarks` handler (thread expansion, filters, metadata, chronological sort). |
| `src/commands/news.blood` | `news` handler. |
| `src/commands/check.blood` | `check` handler. |
| `src/commands/help.blood` | `help` handler. |
| `src/commands/query_ids.blood` | `query-ids` handler. |
| `src/commands/post.blood` | `tweet` and `reply` handlers. |
| `src/commands/unbookmark.blood` | `unbookmark` handler. |
| `src/commands/follow.blood` | `follow` and `unfollow` handlers. |
| `src/commands/commands_tests.blood` | End-to-end command tests over the fake transport. |
| `src/verify/pagination_model.blood` | `pkg/verify` model, SUT adapter, broken SUTs, invariants. |
| `src/verify/pagination_model_tests.blood` | Exhaustive exploration, conformance, mutation checks. |
| `src/verify/cookie_model.blood` | Cookie resolution model + SUT over `resolve_credentials_with`; planted bugs: env skip, browser skip, missing warnings. |
| `src/verify/query_id_cache_model.blood` | Query-ID cache store model + SUT over pure `store_*` functions; planted bugs: stale-as-fresh, no cache write, clear keeps snapshot, force ignored. |
| `src/verify/retry_404_model.blood` | 404-refresh-retry model + SUT over `retry_on_404_pure` / `retry_404_finish`; planted bugs: retry non-404, no refresh, no retry, refresh-failure abort, retry after success. |
| `src/verify/read_pagination_model.blood` | Shared tweet pagination model + SUT over `paginate_tweets_with_sleep`; planted bugs: skip dedup, maxPages off-by-one, ignore delay, ignore limit. |
| `src/verify/news_merge_model.blood` | Explore-tab news merge model + SUT over `merge_news_tabs`; planted bugs: skip dedup, skip truncation, skip early stop. |
| `src/verify/thread_filter_model.blood` | Thread filter model + SUT over `filter_full_chain`, `filter_author_chain`, `filter_author_only`, `add_thread_metadata`; planted bugs: ignore ancestor branches, include other authors, wrong metadata, missing descendants. |
| `src/verify/media_upload_model.blood` | Media upload model + SUT over `media_category_for_mime`, forms, processing poll, metadata; planted bugs: unsupported mime, skip append, ignore failed processing, skip metadata, ignore init failure. |
| `src/verify/posting_model.blood` | Tweet/reply creation model + SUT over `create_tweet_outcome`, variables/input/forms, status fallback; planted bugs: retry non-404, retry without refresh, no retry on 404, ignore 226, skip bare, fallback success. |
| `src/verify/follow_model.blood` | Follow/unfollow model + SUT over REST two-host fallback, GraphQL fallback, 404 refresh/retry; planted bugs: skip second host, retry without refresh, no retry after 404, rest terminal success, graphql error success, skip graphql fallback. |
| `src/verify/browser_cookie_model.blood` | Browser cookie extraction model + SUT over `extract_chrome_with` / `extract_firefox_with` / Safari result handling; covers source, profile modes, DB states, keychain states, row modes, Brave flag; 8 planted bugs. |
| `src/live/live_support.blood` | Shared helpers for the opt-in live CLI tests (env/args, CLI invocation, whoami/tweet/list resolution, JSON assertions, home retry). |
| `src/live/live_tests.blood` | Port of `tests/live/live.test.ts` (18 tests, skipped unless `BIRD_LIVE=1`). |
| `src/live/live_all_tests.blood` | Port of `tests/live/live-all.test.ts` (23 tests, skipped unless `BIRD_LIVE=1`). |
| `.github/workflows/ci.yml` | CI: install Blood + clang, fetch deps, check, test, lint, build. |

Every module has a sibling `*_tests.blood` with unit tests, fixtures ported from the
TS tests, and `verify.property` properties where the input space is large.

## Conventions

- **Namespaces** match the path: `bloodybird.lib.*`, `bloodybird.cli.*`,
  `bloodybird.data.*`, `bloodybird.types.*`, `bloodybird.verify.*`. Blood has no
  imports; use qualified paths. Two protocol models (`query_id_cache_model` and
  `retry_404_model`) share their module's namespace so they can bind private pure
  helpers directly.
- **No production `.unwrap()` / `.expect()`** (the compiler denies them in library
  code; tests are exempt). Failures are typed enums or `Result` with contextual
  messages; user-facing errors are sanitized.
- **Ownership**: parameters are read borrows unless `mut`/`move`. `let` is mutable
  by default (no `let mut`). Use `.clone()` for owned copies and `.to_owned()` for
  `view str`. Prefer `get_view` over `get_cloned` when only reading.
- **Effects**: pure modules declare no effects; `main` needs `std.sys.Env` and
  `std.sys.Stdio`. File reads in `config`/`version` take `std.sys.Fs` through the
  `*_in` / `*_with_fs` entry points so tests can run without the host effect.
- **Tests** live next to the module in `*_tests.blood`; names are
  `"<area>: <behavior>"` or `"<fn> property: <invariant>"`. Tests omit `fails`.
- **Lint**: `blood-lint.json` is `{}` (no allowances). Test-only helpers are `priv fn`
  in their module namespace; sibling test files call them by short name. `blood lint
  src` has 0 warnings; the remaining findings are advice-only.
- **Mirrored TS quirks** (do not "fix" without checking the reference):
  - `KNOWN_COMMANDS` has 24 names including `trending` and excluding `about`;
    the registry has 24 commands including `about` and a `trending` alias for `news`.
  - `looksLikeTweetInput` URL regex does not match `i/web/status` URLs.
  - `parseInt` prefix semantics (leading zeros, trailing junk) are preserved.
  - `--max-pages` implies pagination only for replies, thread, and list-timeline.
  - Config merge is shallow: local keys override global keys.
  - Env precedence is option > config > env.
  - `NO_COLOR` presence (even empty) disables color; `TERM=dumb` disables color.

## Verification harness (`pkg/verify`)

`src/verify/pagination_model.blood` models the cursor pagination protocol over a
fixed 4-page script plus a self-looping cursor:

- `PagState` / `PagAct` / `PaginationModel` — abstract machine with `fail_at`
  (0 = no failure, 1..4 = page that fails) and `bug` (0 honest, 1 skip dedup,
  2 maxPages off-by-one).
- `PaginationSut` wraps the real `bloodybird.lib.paginate_cursor.Paginator` and
  translates model actions to real calls; `BrokenPaginationSut` variants are the
  planted-bug SUTs.
- Invariants: `items` (deduped length matches model), `pages` (never exceeds
  `max_pages`), `failed` (error propagation), `done` (terminal state).

`src/verify/pagination_model_tests.blood` runs:

1. Exhaustive `try_explore` + `try_conform` for `fail_at` 0..4 against the real
   `Paginator`.
2. `verify.breaks` mutation checks for the model's two planted bugs (`items` and
   `pages` invariants) and for the broken SUTs.
3. An honest-proof `Survives` check so the mutation gate is not vacuous.

Ten more models cover the client core, read side, write side, and browser cookie
extraction:

- `cookie_model.blood` — credential resolution precedence (CLI > env > browser),
  cookie-header construction, and missing-credential warnings.
- `query_id_cache_model.blood` — load/freshness/get/refresh/clear state machine over
  the pure `store_*` functions, including disk modes (none, fresh, stale).
- `retry_404_model.blood` — first attempt, refresh, second attempt protocol with
  refresh-failure tolerance.
- `read_pagination_model.blood` — shared tweet pagination over a fixed 4-page script
  plus a self-looping cursor: cursor accumulation, dedup, limit, max-pages, delay
  sleeps, and failure propagation.
- `news_merge_model.blood` — Explore-tab news merge over a fixed 3-tab script:
  cross-tab headline dedup, count truncation, and early stop.
- `thread_filter_model.blood` — thread filtering over a fixed 8-tweet graph:
  full-chain ancestors/descendants/ancestor branches, author chain, author-only,
  chronological ordering, and thread metadata positions.
- `media_upload_model.blood` — media upload protocol: MIME category, INIT/APPEND/
  FINALIZE, processing-status polling, and alt-text metadata.
- `posting_model.blood` — tweet/reply creation: `CreateTweet` 404 refresh/retry,
  bare GraphQL fallback, and code-226 `statuses/update.json` fallback.
- `follow_model.blood` — follow/unfollow: REST two-host fallback, GraphQL
  `CreateFriendship`/`DestroyFriendship` fallback, and 404 refresh/retry.
- `browser_cookie_model.blood` — Chrome/Brave/Firefox cookie extraction: source and
  profile selection, DB state, keychain state, row modes, and the Brave flag.

Each has a `*_model_tests.blood` with exhaustive exploration, conformance against the
real pure functions, `verify.breaks` checks for every planted bug, a broken-SUT
conformance check, and an honest-proof `Survives` check.

To add a model for another stateful protocol (timelines, pagination, retries):

1. Add `src/verify/<protocol>_model.blood` with a small `@derive(Eq, Ord, Hash, Copy)`
   state, an action enum, a model struct whose `bug` field selects the planted bug,
   and a SUT adapter that calls the real functions.
2. Add `src/verify/<protocol>_model_tests.blood` with exhaustive exploration,
   conformance, `verify.breaks` checks for each planted bug, and a `Survives` check.
3. Break the real guarded code once and confirm the conformance test fails before
   landing the model.

Run the pagination checks with:

```bash
blood test -k "pagination model"
```

## Live tests

The live tests mirror `reference/bird-tweet-cli/tests/live/live.test.ts` and
`live-all.test.ts`. They are skipped unless `BIRD_LIVE=1` is set, and they invoke the
built `./bloodybird` binary (or `BIRD_LIVE_CLI_PATH`).

```bash
export PATH="$HOME/.blood/bin:$PATH"
blood build
BIRD_LIVE=1 AUTH_TOKEN=... CT0=... blood test -k "live"
```

Environment variables:

- `BIRD_LIVE=1` — enable the live tests.
- `AUTH_TOKEN` / `CT0` (or `TWITTER_AUTH_TOKEN` / `TWITTER_CT0`) — X credentials; when
  unset, the tests fall back to browser cookie extraction (`check`).
- `BIRD_LIVE_CLI_PATH` — path to the CLI binary (default `./bloodybird`).
- `BIRD_LIVE_TIMEOUT_MS` — CLI request timeout (default `20000`).
- `BIRD_LIVE_COOKIE_TIMEOUT_MS` — cookie extraction timeout (default `30000`).
- `BIRD_LIVE_TWEET_ID` — pin the tweet used by read/replies/thread tests.
- `BIRD_LIVE_LIST_ID` — pin the list used by list-timeline.
- `BIRD_LIVE_USER_TWEETS_HANDLE` / `BIRD_LIVE_USER_TWEETS_PAGED_HANDLE` — handles for
  user-tweets tests (default `X`).
- `BIRD_LIVE_ENGAGEMENT_TWEET_ID` — opt-in tweet ID for the like/retweet/bookmark
  mutation test (the test is skipped when unset).

## Remaining gaps (Phase 4)

- **Live tests in CI**: the live tests are ported and gated, but CI runs offline and
  does not set `BIRD_LIVE=1` (credentials are required).
- **Parity audit**: Phase 4 should compare every command's flags, output, exit codes,
  and edge cases against the vendored TypeScript reference.

## License

The port follows the MIT license of the reference project; see
`reference/bird-tweet-cli/LICENSE`.
