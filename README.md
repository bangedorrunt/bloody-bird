# bird

A Blood port of [bird-tweet-cli](https://github.com/BunsDev/bird-tweet-cli) (`@steipete/bird` v0.8.0, MIT).

**Status: Phase 4b — complete port.** All 24 commands are wired end to end and
parity-audited against the vendored TypeScript reference: flags, defaults,
validation wording, stdout/stderr interleaving, colors, JSON shapes, exit codes,
help text, and browser cookie extraction (Safari, Chrome, Brave, Firefox). The
offline gates (`blood check`, `blood test`, `blood lint src`, `blood build`) are
green. Verification combines 11 `pkg/verify` state-machine models (each with
planted-bug mutation checks, conformance over the real pure code, a broken-SUT
check, and an honest `Survives` check), a 217-case differential harness that
replays the TypeScript CLI's recorded behaviour, 25 help-output fixtures, and a
1000-case JSON5 reference table. The remaining gaps are listed at the end.

## Requirements

- Blood 0.0.21 (`export PATH="$HOME/.blood/bin:$PATH"`).
- No other runtime dependencies. `pkg/verify` is a regular dependency from the Blood
  package registry (cached under `.blood/pkgs/`), used by the `src/verify/` models
  and tests.
- Node.js is only needed to re-record the differential fixtures from the
  TypeScript reference; the port itself and its tests do not use it.

## Build, test, lint

```bash
export PATH="$HOME/.blood/bin:$PATH"

blood check          # type/ownership/effect check
blood test           # 700 tests (unit, property, model conformance, mutation, differential)
blood lint src cli/src   # 0 warnings (advice only)
blood build              # builds ./bird (bird.main from the cli/ workspace member)
```

`blood test` exits 2 when no test matches a filter; use `blood test --list` to see
test names. The binary is ignored by git (`/bird`). The live tests are skipped
unless `BIRD_LIVE=1` is set; see [Live tests](#live-tests).

CI (`.github/workflows/ci.yml`) installs Blood 0.0.21 and clang on `ubuntu-latest`, runs
`blood pkg fetch`, then `blood check`, `blood test`, `blood lint src cli/src`, and
`blood build`.

## Using `bird` as an external dependency

The repository root is the `bird` library package (`name: "bird"`, `version: "0.8.0"`,
`entry: "bird.main"`). The binary entry lives in the `bird_cli` workspace member
(`cli/`), so the library package itself never provides `http.Client.Host` and can be
loaded by an external consumer. `blood build` at the repository root builds
`bird.main` from `cli/` into `./bird`.

Add it to a consumer package with the capabilities it needs:

```bash
blood pkg add github:bangedorrunt/bloody-bird@<rev> --name bird \
  --caps Clock,Env,Fs,Net,Process,Random,Scheduler,Stdio
```

`blood pkg add` prints the transitive grants the consumer must paste into its
`package.blood` (or `workspace.blood`); the current set is:

```blood
grants: [
    Grant { via: ["bird", "bsqlite"], caps: [.Clock, .Fs, .Stdio] }
    Grant { via: ["bird", "http"], caps: [.Clock, .Fs, .Net, .Process, .Random, .Scheduler] }
    Grant { via: ["bird", "http", "schedule"], caps: [.Clock] }
    Grant { via: ["bird", "http", "tls"], caps: [.Fs] }
    Grant { via: ["bird", "http", "tls.io"], caps: [.Fs, .Net] }
]
```

Then `blood pkg lock` and `blood check`. A consumer can call the library modules
(`bird.lib.*`, `bird.cli.*`, `bird.commands.*`, `bird.data.*`, `bird.types.*`,
`bird.verify.*`) and `bird.run_cli` / `bird.Invocation`; the `bird.main` binary entry
is only defined in the `cli/` workspace member and is not part of the external
library surface. `verify` is a regular dependency so `src/verify/` stays loadable
by consumers.

### Package batches and `unloaded`

- `unloaded` removes files from every load, including local `blood build` and
  `blood test`, so it cannot be used for `src/main.blood` or the live tests while
  keeping the binary and tests working.
- Instead, `package.blood` declares two batches: the production `bird` batch
  (`src/`, excluding `*_tests.blood` and `src/live/`) and a `.Test`/`.Leaf` `tests`
  batch (`src/`, which claims the test files and `src/live/`). External packages
  always load with `LoadPurpose.Ordinary`, so they skip the `.Test` batch; local
  `blood check` and `blood test` load it.
- The binary entry is a separate workspace member (`cli/package.blood`,
  `cli/src/main.blood`) because only a program root may provide
  `http.Client.Host`; an external package's `main` is not a root.

## Reference source

The TypeScript source is vendored read-only under `reference/bird-tweet-cli/` at
commit `463510899261c7d708310b62fbbe0ef6d9b87935` of `BunsDev/bird-tweet-cli`
(the package is `@steipete/bird` v0.8.0; the upstream history is `jawond/bird`).
Its `LICENSE` is kept alongside the source. Behavior, flags, output strings, and
test fixtures are ported from this snapshot; do not invent new behavior.

## Layout

| Path | Contents |
| --- | --- |
| `src/main.blood` | Library CLI seam: `Invocation`/`run_cli`/`run`, `--help`, `--version`, config/env setup, dispatch for all 24 commands. No `main`; the binary entry is in `cli/`. |
| `cli/src/main.blood` | Binary entry `bird.main`: provides `http.Client.Host` and the live layers, then calls `bird.run()`. |
| `cli/package.blood` | `bird_cli` workspace member manifest (entry `bird.main`, depends on the root `bird` package). |
| `workspace.blood` | Workspace members `.` (library `bird`) and `cli` (binary `bird_cli`). |
| `src/lib/ascii.blood` | ASCII helpers used by extractors and formatting. |
| `src/lib/jsstr.blood` | JavaScript string semantics: UTF-16 length, slice, prefix (surrogate-safe). |
| `src/lib/extract_tweet_id.blood` | Tweet ID extraction from IDs/URLs (mirrors `looksLikeTweetInput` quirks). |
| `src/lib/extract_list_id.blood` | List ID extraction from IDs/URLs. |
| `src/lib/extract_bookmark_folder_id.blood` | Bookmark folder (collection) ID extraction. |
| `src/lib/normalize_handle.blood` | `@handle` normalization. |
| `src/lib/cli_args.blood` | Shorthand invocation resolution (`bird <tweet-id-or-url>`). |
| `src/lib/jsnum.blood` | JS `parseInt` / `Number` prefix semantics and `String(number)`. |
| `src/lib/paginate_cursor.blood` | `Paginator<T>` state machine and sync `paginate_cursor` driver. |
| `src/lib/thread_filters.blood` | Thread metadata, full-chain and author-only filters. |
| `src/lib/output.blood` | Output formatting helpers (plain/JSON/emoji modes). |
| `src/lib/date.blood` | ISO and Twitter date parsing to epoch ms. |
| `src/lib/json5.blood` | JSON5 parser/stringifier with the reference package's error messages. |
| `src/lib/config.blood` | `BirdConfig`, JSON5 config parsing/merge, env precedence, cookie/credential resolution. |
| `src/lib/version.blood` | Version resolution (`BIRD_VERSION`, `BIRD_GIT_SHA`, package files, git metadata). |
| `src/cli/program.blood` | 24-command registry, global options, parser, defaults, help rendering. |
| `src/cli/pagination.blood` | `--all` / `--cursor` / `--max-pages` / `--delay` flag parsing. |
| `src/cli/validate.blood` | Command/option validation. |
| `src/cli/shared.blood` | MIME detection, media spec validation, `load_media`, `CliSink`/`CliContext`, credential resolution. |
| `src/cli/colors.blood` | ANSI `CliColors` and colored status/label prefixes (kleur v4 close order). |
| `src/data/query_ids.blood` | 18 GraphQL query IDs. |
| `src/data/features.blood` | Global and list feature-flag sets, merge/apply overrides. |
| `src/types/tweet.blood` | `Author`, `MediaKind`, `TweetMedia`, `Article`, `Tweet`, `ThreadPosition`, `TweetWithMeta`. |
| `src/lib/transport.blood` | `Transport` service, `Transport.Fake` scripted layer, `Transport.Live` over `pkg/http`, multipart encoding. |
| `src/lib/cookies.blood` | Pure credential resolution (`resolve_credentials_with`), `KeychainProvider` and `BrowserCookieProvider` services/layers, Safari binarycookies parser/filter, Chrome/Brave/Firefox SQLite readers over temp snapshots, Chromium cookie decryption, host matching, dedupe. |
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
| `src/lib/json_out.blood` | camelCase JSON serializers for tweets, users, lists, news, and about profiles (field order matches the TS object literals). |
| `src/lib/test_support_tests.blood` | Shared fixtures for tests (fake transport, GraphQL bodies, env/cache helpers, sink stream readers). |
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
| `src/differential_tests.blood` | Replays every recorded differential case through `run_cli` and compares exit code, transcript, and requests. |
| `scripts/differential/` | `stub.mjs` (scripted `fetch` + transcript recorder), `builders.mjs`, `cases.mjs` (217 cases), `record.mjs` (records the TS CLI), `json5.mjs` (records the `json5` package table). |
| `tests/fixtures/differential/` | 217 recorded reference runs (argv, env, files, replies, expected code/stdout/stderr/transcript/requests). |
| `tests/fixtures/help/` | 25 help-output fixtures (root + 24 commands) from the TS reference. |
| `tests/fixtures/json5_reference.json` | 1000 JSON5 inputs with the reference package's accept/reject decision, value, and error message. |
| `src/verify/pagination_model.blood` | `pkg/verify` model, SUT adapter, broken SUTs, invariants (`verify` is a regular dependency so `src/verify/` stays loadable by consumers). |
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
| `src/verify/browser_cookie_model.blood` | Browser cookie extraction model + SUT over `extract_chrome_with` / `extract_firefox_with` / `extract_safari_with`; covers source, profile modes, DB states, keychain states, row modes, Brave flag; 8 planted bugs. |
| `src/live/live_support.blood` | Shared helpers for the opt-in live CLI tests (env/args, CLI invocation, whoami/tweet/list resolution, JSON assertions, home retry); in the `.Test` batch, skipped by external consumers. |
| `src/live/live_tests.blood` | Port of `tests/live/live.test.ts` (18 tests, skipped unless `BIRD_LIVE=1`). |
| `src/live/live_all_tests.blood` | Port of `tests/live/live-all.test.ts` (23 tests, skipped unless `BIRD_LIVE=1`). |
| `.github/workflows/ci.yml` | CI: install Blood + clang, fetch deps, check, test, lint, build. |

Every module has a sibling `*_tests.blood` with unit tests, fixtures ported from the
TS tests, and `verify.property` properties where the input space is large.

## Parity matrix

Every command is covered by the differential harness (217 recorded cases; the
per-command count is in parentheses) and by unit/command tests. The model column
names the `pkg/verify` model that covers the command's stateful protocol.

| Command | TS source | Blood source | Tests | Model |
| --- | --- | --- | --- | --- |
| `tweet` (17) | `commands/post.ts`, `lib/twitter-client-posting.ts`, `twitter-client-media.ts` | `commands/post.blood`, `lib/twitter_client_posting.blood`, `twitter_client_media.blood` | `commands_tests`, `twitter_client_posting_tests`, `twitter_client_media_tests` | `posting_model`, `media_upload_model` |
| `reply` (4) | `commands/post.ts`, `lib/twitter-client-posting.ts` | `commands/post.blood`, `lib/twitter_client_posting.blood` | `commands_tests`, `twitter_client_posting_tests` | `posting_model`, `retry_404_model` |
| `query-ids` (2) | `commands/query-ids.ts`, `lib/runtime-query-ids.ts`, `runtime-features.ts` | `commands/query_ids.blood`, `lib/runtime_query_ids.blood`, `runtime_features.blood` | `runtime_query_ids_tests`, `runtime_features_tests` | `query_id_cache_model` |
| `read` (30) | `commands/read.ts`, `lib/twitter-client-tweet-detail.ts` | `commands/read.blood`, `lib/twitter_client_tweet_detail.blood` | `commands_tests`, `twitter_client_tweet_detail_tests` | `retry_404_model`, `thread_filter_model` |
| `replies` (14) | `commands/read.ts`, `lib/twitter-client-tweet-detail.ts` | `commands/read.blood`, `lib/twitter_client_tweet_detail.blood` | `commands_tests`, `twitter_client_tweet_detail_tests` | `read_pagination_model`, `retry_404_model` |
| `thread` (7) | `commands/read.ts`, `lib/twitter-client-tweet-detail.ts`, `lib/thread-filters.ts` | `commands/read.blood`, `lib/twitter_client_tweet_detail.blood`, `thread_filters.blood` | `commands_tests`, `thread_filters_tests` | `thread_filter_model`, `read_pagination_model` |
| `search` (13) | `commands/search.ts`, `lib/twitter-client-search.ts` | `commands/search.blood`, `lib/twitter_client_search.blood` | `commands_tests`, `twitter_client_search_tests` | `retry_404_model`, `read_pagination_model` |
| `mentions` (7) | `commands/search.ts`, `lib/twitter-client-search.ts` | `commands/search.blood`, `lib/twitter_client_search.blood` | `commands_tests`, `twitter_client_search_tests` | `retry_404_model` |
| `bookmarks` (20) | `commands/bookmarks.ts`, `lib/twitter-client-timelines.ts` | `commands/bookmarks.blood`, `lib/twitter_client_timelines.blood` | `commands_tests`, `twitter_client_timelines_tests` | `read_pagination_model` |
| `unbookmark` (3) | `commands/unbookmark.ts`, `lib/twitter-client-bookmarks.ts` | `commands/unbookmark.blood`, `lib/twitter_client_bookmarks.blood` | `commands_tests`, `twitter_client_bookmarks_tests` | — (single mutation) |
| `follow` (6) | `commands/follow.ts`, `lib/twitter-client-follow.ts` | `commands/follow.blood`, `lib/twitter_client_follow.blood` | `commands_tests`, `twitter_client_follow_tests` | `follow_model` |
| `unfollow` (1) | `commands/follow.ts`, `lib/twitter-client-follow.ts` | `commands/follow.blood`, `lib/twitter_client_follow.blood` | `commands_tests`, `twitter_client_follow_tests` | `follow_model` |
| `following` (13) | `commands/users.ts`, `lib/twitter-client-users.ts` | `commands/users.blood`, `lib/twitter_client_users.blood` | `commands_tests`, `twitter_client_users_tests` | `read_pagination_model` |
| `followers` (2) | `commands/users.ts`, `lib/twitter-client-users.ts` | `commands/users.blood`, `lib/twitter_client_users.blood` | `commands_tests`, `twitter_client_users_tests` | `read_pagination_model` |
| `likes` (6) | `commands/users.ts`, `lib/twitter-client-timelines.ts` | `commands/users.blood`, `lib/twitter_client_timelines.blood` | `commands_tests`, `twitter_client_timelines_tests` | `read_pagination_model` |
| `lists` (7) | `commands/lists.ts`, `lib/twitter-client-lists.ts` | `commands/lists.blood`, `lib/twitter_client_lists.blood` | `commands_tests`, `twitter_client_lists_tests` | — (single page) |
| `list-timeline` (8) | `commands/lists.ts`, `lib/twitter-client-lists.ts` | `commands/lists.blood`, `lib/twitter_client_lists.blood` | `commands_tests`, `twitter_client_lists_tests` | `read_pagination_model` |
| `home` (7) | `commands/home.ts`, `lib/twitter-client-home.ts` | `commands/home.blood`, `lib/twitter_client_home.blood` | `commands_tests`, `twitter_client_home_tests` | `read_pagination_model` |
| `user-tweets` (12) | `commands/user-tweets.ts`, `lib/twitter-client-user-tweets.ts` | `commands/user_tweets.blood`, `lib/twitter_client_user_tweets.blood` | `commands_tests`, `twitter_client_user_tweets_tests` | `read_pagination_model` |
| `news` / `trending` (11) | `commands/news.ts`, `lib/twitter-client-news.ts` | `commands/news.blood`, `lib/twitter_client_news.blood` | `commands_tests`, `twitter_client_news_tests` | `news_merge_model` |
| `help` (2) | `commands/help.ts`, `cli/program.ts` | `commands/help.blood`, `cli/program.blood` | `program_tests` (25 help fixtures) | — |
| `whoami` (7) | `commands/users.ts`, `lib/twitter-client-user-lookup.ts` | `commands/users.blood`, `lib/twitter_client_user_lookup.blood` | `commands_tests`, `twitter_client_user_lookup_tests` | — |
| `check` (6) | `commands/check.ts`, `lib/cookies.ts` | `commands/check.blood`, `lib/cookies.blood` | `cookies_tests` | `cookie_model`, `browser_cookie_model` |
| `about` (6) | `commands/users.ts`, `lib/twitter-client-user-lookup.ts` | `commands/users.blood`, `lib/twitter_client_user_lookup.blood` | `commands_tests`, `twitter_client_user_lookup_tests` | — |

Argument errors, unknown commands, `--version`, and the bare invocation are also
recorded (`err-no-command`, `err-unknown-command`, `version`, `bare`), as are
config parsing, invalid `--cookie-source`, and missing-credential paths.

## Conventions

- **Namespaces** match the path: `bird.lib.*`, `bird.cli.*`,
  `bird.data.*`, `bird.types.*`, `bird.verify.*`. Blood has no
  imports; use qualified paths. Three protocol models (`query_id_cache_model`,
  `retry_404_model`, `browser_cookie_model`) share their module's namespace so they
  can bind private pure helpers directly.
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
  - kleur v4 closes nested styles in reverse order (`\x1b[22m\x1b[39m` for bold+color).
  - An invalid `--cookie-source` or config `cookieSource` throws uncaught in the
    reference; the port prints `Error: <message>` and exits 1.
  - JSON5 parse errors use the `json5` package's `JSON5: invalid ... at line:col`
    wording (UTF-16 columns, end-of-input at `column + 1`).
  - `lists --json` emits `createdAt` as a JSON number (formatted like
    `JSON.stringify`) when the API sends a numeric `created_at`.
  - Safari cookie warnings are `Safari Cookies.binarycookies not found.` and
    `Failed to read Safari cookies: <error>`; Chrome/Firefox DBs are read from a
    temp snapshot (with `-wal`/`-shm` sidecars) so a locked browser DB still reads.
  - `SWEET_COOKIE_CHROME_PROFILE` / `SWEET_COOKIE_FIREFOX_PROFILE` are consulted
    when no profile flag/config is given.
  - Invalid JSON bodies surface Node's `SyntaxError`/`TypeError` wording
    (`Unexpected token 'o', "not json" is not valid JSON`, `Unexpected end of JSON
    input`, `Cannot read properties of null ...`), not a generic message.
  - `Tweet`/`User`/`List`/`NewsItem` numeric fields keep JS number semantics: a
    numeric `rest_id` is accepted (and serialized as a number via `id_json`),
    negative/float counts and `durationMs` are preserved, `1e21` formats as
    `1e+21`, and `_raw` is serialized with `JSON.stringify` number normalization.
  - `about_profile: null` is treated as absent (`Missing about_profile in
    response`), and `tweetResult.result: null` falls back to the instructions
    scan (`Tweet not found in response` only when both are empty).
  - `TweetDetail` retries once after a query-ID refresh whenever the GET returned
    404, even if the retried POST fails with another status.
  - `query-ids --fresh` propagates refresh and feature-cache write errors (exit 1).
  - News headline falls back to `title` when `name` is empty; `.` post counts
    become `null`; non-string `description`/`trend_url.url` values are kept.
  - `--count` passes the JS-parsed value (`NaN`, negative, float) into the
    variables JSON instead of clamping to 0.
  - Media read failures use Node `fs` error text (`ENOENT: no such file or
    directory, open '<path>'`); media `INIT`/processing-info invalid JSON throws
    the `SyntaxError` text; object `media_id` stringifies as `[object Object]`.
  - Config profile values are injected as commander defaults (help shows
    `(default: ...)`, CLI > config > env precedence); config read errors use the
    `Failed to parse config at <path>: EISDIR: ...` wording.
  - `BIRD_DEBUG`, `BIRD_DEBUG_JSON`, `BIRD_DEBUG_ARTICLE`, `BIRD_DEBUG_BOOKMARKS`
    and `NODE_ENV=test` are honored (`debug_log.blood`).
  - Safari `binarycookies` checks the `0x100` page header, reports truncated files
    as a `RangeError` warning, and matches cookie size/offset/value edge rules.
  - Chrome/Firefox cookie DB errors use `node:sqlite` wording and Node `copyfile`
    error text.
  - Version resolution walks `package.json`/`VERSION` and reads the git checkout
    SHA (`BIRD_VERSION`/`BIRD_GIT_SHA` still override).
  - Huge `--delay` values clamp to Node's 1 ms `setTimeout` limit instead of
    trapping.
  - `BIRD_FEATURES_CACHE=""` uses the default cache path (it does not fall through
    to `BIRD_FEATURES_PATH`).
  - JSON escaping emits `\b`/`\f` (not `\u0008`/`\u000c`); `prefix_200` truncates
    by UTF-16 code units.
  - Follow/posting error messages without `message` use `undefined (code N)`;
    user lookup keeps `id_str: ""` and errors `Could not parse user ID from
    response`; follow REST keeps numeric `rest_id`; bookmark folder cursor treats
    `Some("")` as absent; Chromium cookie expiration truncates like the reference
    bigint path.

### Known divergences (intentional)

- **Bundle fetch concurrency (m3):** the port fetches discovered bundles
  sequentially within chunks of 6 (the synchronous `Transport` seam cannot
  overlap requests). The request set and order match the reference; wall-clock
  timing on a real network differs, and there is no `refreshInFlight` dedupe.
- **Huge `--delay` warning (m13):** Node prints `TimeoutOverflowWarning` on stderr
  and clamps to 1 ms; the port clamps silently to 1 ms because the library sleep
  has no stderr sink.
- **Timezone-less ISO dates (m17):** `parse_date_ms` treats an ISO datetime
  without a timezone as UTC; JS `Date.parse` treats it as local time. This only
  affects sorting when tz-less and tz-qualified timestamps are mixed; Twitter
  timestamps carry offsets.
- **Non-array TypeError edges (m17):** for non-array `blocks`/`media`/
  `instructions`/`errors`, the port returns `None`/`[]`/no errors where the
  reference throws `TypeError` (same end result except the debug line).
- **Safari on non-macOS (m17):** the port warns `Safari Cookies.binarycookies not
  found.` on any platform; the reference returns no warning when
  `process.platform !== 'darwin'`. Browser cookie paths are macOS-only (see
  Remaining gaps).
- **Temp-dir helper hygiene (m17):** `read_chrome_db`/`read_firefox_db` use
  `std.test.with_temp_dir_in` in production code; it works in the built binary
  but couples runtime code to the test namespace.
- **Unicode whitespace trimming (m17):** block text and extracted titles are
  trimmed with `std.text.trim_view` (ASCII whitespace); JS `.trim()` also trims
  Unicode whitespace such as U+00A0 NBSP and U+FEFF BOM. ASCII whitespace matches;
  non-ASCII whitespace at block/title edges is kept by the port.
- **JSON5 subset:** documented under Remaining gaps.

### Current-user resolution and redirects (current X)

The vendored reference's `getCurrentUser` fails against current X: the four legacy
account endpoints return 404, and `https://x.com/settings/account` now embeds its
JSON inside a JS string (`\"screen_name\":\"...\"`) so the reference regexes match
nothing. The port keeps the reference's candidate order and regexes as the primary
path, then extends only the failure path:

- `Transport.Live` follows HTTP redirects like Node `fetch` (`301`/`302`/`303`/
  `307`/`308`, max 20 hops, `POST` -> `GET` on `301`/`302`/`303`, method/body
  preserved on `307`/`308`, `Cookie`/`Authorization` stripped cross-origin,
  `https` -> `http` downgrades rejected). `https://twitter.com/settings/account`
  now follows its 301 to `x.com/settings/account`.
- If the reference regexes fail on a settings page, the port unescapes JS-string
  escapes (`\"`, `\\`) and retries the same regexes, then reads the page's
  `viewerId` / `viewerScreenName` fields (and the first `rest_id` as a last
  resort). The reference returns an error on the same page; this is an intentional
  extension covered by unit tests in `twitter_client_constants_tests` and
  `twitter_client_base_tests`, not by differential fixtures (those record the
  reference's behavior).
- Probed GraphQL alternatives: `UserByScreenName` works with the authenticated
  headers when the screen name is already known, while the `Viewer` query IDs
  embedded in the settings page returned 422. The settings-page fallback is used
  because it needs no extra query ID.

## Verification harness (`pkg/verify`)

Eleven models cover the stateful protocols. Each model file holds the abstract
machine (`@derive(Eq, Ord, Hash, Copy)` state, action enum, `bug` selector) and a
SUT adapter that calls the real pure functions; each `*_model_tests.blood` runs:

1. Exhaustive `try_explore` (asserting a non-empty state/edge graph) and
   `try_conform` against the real SUT.
2. `verify.breaks` mutation checks for every planted bug, each asserting
   `Caught` with the expected operation and invariant/`ConformDrift` kind.
3. A broken-SUT conformance check (`Broken*Sut`) proving drift is detected.
4. An honest-proof `Survives` check so the mutation gate is not vacuous.

| Model | Protocol | Planted bugs |
| --- | --- | --- |
| `pagination_model` | `Paginator<T>` cursor pagination over a 4-page script + self-looping cursor | skip dedup, maxPages off-by-one |
| `cookie_model` | credential resolution precedence (CLI > env > browser), header, missing warnings | env skip, browser skip, missing warnings |
| `query_id_cache_model` | query-ID store load/freshness/get/refresh/clear, disk modes | stale-as-fresh, no cache write, clear keeps snapshot, force ignored |
| `retry_404_model` | GraphQL 404 refresh/retry protocol | retry non-404, no refresh, no retry, refresh-failure abort, retry after success |
| `read_pagination_model` | shared tweet pagination: cursor, dedup, limit, max-pages, delay, failure | skip dedup, maxPages off-by-one, ignore delay, ignore limit |
| `news_merge_model` | Explore-tab merge: dedup, truncation, early stop | skip dedup, skip truncation, skip early stop |
| `thread_filter_model` | thread filters and metadata over an 8-tweet graph | ignore ancestor branches, include other authors, wrong metadata, missing descendants |
| `media_upload_model` | media upload: MIME, INIT/APPEND/FINALIZE, polling, metadata | unsupported mime, skip append, ignore failed processing, skip metadata, ignore init failure |
| `posting_model` | tweet/reply creation: 404 retry, bare GraphQL, 226 status fallback | retry non-404, retry without refresh, no retry on 404, ignore 226, skip bare, fallback success |
| `follow_model` | follow/unfollow: REST two-host, GraphQL fallback, 404 retry | skip second host, retry without refresh, no retry after 404, rest terminal success, graphql error success, skip graphql fallback |
| `browser_cookie_model` | Chrome/Brave/Firefox/Safari extraction: source, profile, DB, keychain, rows, Brave | 8 planted bugs across warnings, pick preference, decryption, expiry, labels |

Run the model checks with:

```bash
blood test -k "model"
```

To add a model for another stateful protocol:

1. Add `src/verify/<protocol>_model.blood` with a small state, an action enum, a
   model struct whose `bug` field selects the planted bug, and a SUT adapter that
   calls the real functions.
2. Add `src/verify/<protocol>_model_tests.blood` with exhaustive exploration,
   conformance, `verify.breaks` checks for each planted bug, a broken-SUT check,
   and a `Survives` check.
3. Break the real guarded code once and confirm the conformance test fails before
   landing the model.

## Differential harness

`scripts/differential/record.mjs` runs the TypeScript reference CLI with a stubbed
`fetch` (scripted replies, zero-delay timers, optional TTY) and records, for each
case in `cases.mjs`, the argv, env, files, replies, exit code, stdout/stderr
transcript (interleaved in write order), and every request (method, URL, headers,
body/parts; random client headers ignored). `src/differential_tests.blood` replays
each recorded case through `bird.run_cli` over `Transport.Fake`, `MemFs`,
`Env.Fixed`, `Clock.Fixed`, `Random.Fixed`, `KeychainProvider.Fake`, and the live
browser provider, then compares exit code, transcript, and requests.

```bash
# Replay the recorded cases (runs as part of `blood test`)
blood test -k differential

# Re-record from a runnable copy of the reference (needs node + node_modules)
node scripts/differential/record.mjs ~/.capy/work/tsref

# Re-record the JSON5 reference table
node scripts/differential/json5.mjs ~/.capy/work/tsref
```

`record.mjs` regenerates `tests/fixtures/differential/` from scratch; change
`cases.mjs` or `builders.mjs`, not the fixtures by hand. The reference copy must
have its `patches/@steipete__sweet-cookie.patch` applied (Brave keychain selection
and Brave cookie roots), as the reference's `package.json` declares.

Help output is checked separately: `src/cli/program_tests.blood` compares the
port's root help and all 24 command help pages against `tests/fixtures/help/*.txt`,
which were captured from the reference with `NO_COLOR=1` and `BIRD_VERSION` /
`BIRD_GIT_SHA` unset.

## Live tests

The live tests mirror `reference/bird-tweet-cli/tests/live/live.test.ts` and
`live-all.test.ts`. They are skipped unless `BIRD_LIVE=1` is set, and they invoke the
built `./bird` binary (or `BIRD_LIVE_CLI_PATH`).

```bash
export PATH="$HOME/.blood/bin:$PATH"
blood build
BIRD_LIVE=1 AUTH_TOKEN=... CT0=... blood test -k "live"
```

Environment variables:

- `BIRD_LIVE=1` — enable the live tests.
- `AUTH_TOKEN` / `CT0` (or `TWITTER_AUTH_TOKEN` / `TWITTER_CT0`) — X credentials; when
  unset, the tests fall back to browser cookie extraction (`check`).
- `BIRD_LIVE_CLI_PATH` — path to the CLI binary (default `./bird`).
- `BIRD_LIVE_TIMEOUT_MS` — CLI request timeout (default `20000`).
- `BIRD_LIVE_COOKIE_TIMEOUT_MS` — cookie extraction timeout (default `30000`).
- `BIRD_LIVE_TWEET_ID` — pin the tweet used by read/replies/thread tests.
- `BIRD_LIVE_LIST_ID` — pin the list used by list-timeline.
- `BIRD_LIVE_USER_TWEETS_HANDLE` / `BIRD_LIVE_USER_TWEETS_PAGED_HANDLE` — handles for
  user-tweets tests (default `X`).
- `BIRD_LIVE_ENGAGEMENT_TWEET_ID` — opt-in tweet ID for the like/retweet/bookmark
  mutation test (the test is skipped when unset).

## Remaining gaps

- **Live tests in CI**: the live tests are ported and gated, but CI runs offline and
  does not set `BIRD_LIVE=1` (credentials are required). A read-only live run
  against current X was performed manually on Mikasa (see `reports/CHIE-13.md` and
  `reports/CHIE-14.md`); the live suite still returns early when `BIRD_LIVE` is
  unset, so its network assertions are not checked in CI.
- **Real keychain / encrypted production cookie DBs**: Chrome/Brave/Firefox/Safari
  extraction is tested against fixture SQLite/binarycookies files and a fake
  keychain. Reading a real macOS Keychain entry (`security find-generic-password`)
  and a live browser's encrypted cookies is not exercised here.
- **Platform coverage**: the reference's browser cookie providers are macOS-first
  (Safari binarycookies, macOS Keychain, Chrome/Brave/Firefox macOS paths). The port
  mirrors the macOS paths and the `is_macos` default cookie timeout; Linux/Windows
  browser paths from `sweet-cookie` are not ported.
- **Differential coverage**: the 217 recorded cases cover every command, its main
  flags, JSON/plain/color/TTY modes, pagination, error paths, and config/env
  precedence. They do not cover every combination of flags; the unit and property
  tests cover the remaining input space. The 49-case probe harness
  (`scripts/differential/probe_record.mjs`, `scripts/differential/probe_cases.mjs`,
  `tests/fixtures/probe/`, replayed by `src/probe_tests.blood`) records the
  CHIE-45 edge findings; all 49 cases match the reference.
- **`json5` package edge cases**: the parser matches the reference on 1000 recorded
  inputs (including accept/reject, values, and error messages), but it is a
  hand-written subset, not a byte-for-byte port of the `json5` lexer: non-ASCII
  identifier characters are accepted by a broader rule than JavaScript's
  `ID_Start`/`ID_Continue` tables, and lone surrogates become U+FFFD (Node's UTF-8
  encoding of them) rather than being kept as UTF-16 code units.

## License

The port follows the MIT license of the reference project; see
`reference/bird-tweet-cli/LICENSE`.
