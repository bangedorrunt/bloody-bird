# bloodybird

A Blood port of [bird-tweet-cli](https://github.com/BunsDev/bird-tweet-cli) (`@steipete/bird` v0.8.0, MIT).

**Status: Phase 3a** — read side ported end to end: the client core from Phase 2 plus
all read-side client modules (tweet detail/replies/thread, timelines/bookmarks/likes,
search, home, user tweets, users/following/followers, user lookup/about, lists, news),
the read-side command handlers (`read`, `replies`, `thread`, `search`, `mentions`,
`home`, `user-tweets`, `following`, `followers`, `likes`, `whoami`, `about`, `lists`,
`list-timeline`, `bookmarks`, `news`, `check`, `help`, `query-ids`), rendering and
JSON output, and six `pkg/verify` models (cookie resolution, query-ID cache,
404-refresh-retry, read pagination, news tab merge, thread filtering). The binary
dispatches the read commands; posting commands (`tweet`, `reply`, `unbookmark`,
`follow`, `unfollow`) remain stubbed (exit 2) until Phase 3b. Posting, media upload,
follow/unfollow modules, Chrome/Firefox cookie extraction, and live network tests are
out of scope for this phase; the seams for them are listed below.

## Requirements

- Blood 0.0.19 (`export PATH="$HOME/.blood/bin:$PATH"`).
- No other runtime dependencies. `pkg/verify` is resolved as a test dependency from
  the Blood package registry (cached under `.blood/pkgs/`).

## Build, test, lint

```bash
export PATH="$HOME/.blood/bin:$PATH"

blood check          # type/ownership/effect check
blood test           # 469 tests (unit, property, model conformance, mutation)
blood lint src       # 0 warnings (advice only)
blood lint           # includes pkg/verify advice (does not fail the exit code)
blood build          # builds ./bloodybird
```

`blood test` exits 2 when no test matches a filter; use `blood test --list` to see
test names. The binary is ignored by git (`/bloodybird`).

## Reference source

The TypeScript source is vendored read-only under `reference/bird-tweet-cli/` at
commit `463510899261c7d708310b62fbbe0ef6d9b87935` of `BunsDev/bird-tweet-cli`
(the package is `@steipete/bird` v0.8.0; the upstream history is `jawond/bird`).
Its `LICENSE` is kept alongside the source. Behavior, flags, output strings, and
test fixtures are ported from this snapshot; do not invent new behavior.

## Layout

| Path | Contents |
| --- | --- |
| `src/main.blood` | Phase 3a entry: `--help`, `--version`, config/env setup, dispatch for read-side commands; posting commands stubbed (exit 2). |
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
| `src/cli/shared.blood` | MIME detection and media spec validation. |
| `src/cli/colors.blood` | ANSI `CliColors` and colored status/label prefixes. |
| `src/data/query_ids.blood` | 18 GraphQL query IDs. |
| `src/data/features.blood` | Global and list feature-flag sets, merge/apply overrides. |
| `src/types/tweet.blood` | `Author`, `MediaKind`, `TweetMedia`, `Article`, `Tweet`, `ThreadPosition`, `TweetWithMeta`. |
| `src/lib/transport.blood` | `Transport` service, `Transport.Fake` scripted layer, `Transport.Live` over `pkg/http`, multipart encoding. |
| `src/lib/cookies.blood` | Pure credential resolution (`resolve_credentials_with`), `BrowserCookieProvider` service/layers, Safari binarycookies parser. |
| `src/lib/runtime_query_ids.blood` | Query-ID snapshot parse/serialize, pure store state machine, effectful `QueryIdStore`, bundle/operation scanners. |
| `src/lib/runtime_features.blood` | Feature override loading/merging, cache path, JSON serialization, refresh. |
| `src/lib/twitter_client_features.blood` | 13 GraphQL feature builders and expected maps generated from the TS client. |
| `src/lib/twitter_client_constants.blood` | API URLs, settings regex extraction, 29 fallback query IDs, baked overlay, target operations. |
| `src/lib/twitter_client_types.blood` | GraphQL result wrapper, result structs/enums, client options. |
| `src/lib/twitter_client_utils.blood` | Article/media/note-tweet extraction, Draft.js content-state renderer, tweet/user/instruction mapping. |
| `src/lib/twitter_client_base.blood` | `TwitterClient` state, constructor, headers, query-ID methods, `get_current_user`, GraphQL POST with 404 refresh/retry. |
| `src/lib/twitter_client.blood` | Facade over the client core (`create_client`, wrappers, JSON helpers). |
| `src/lib/twitter_client_read.blood` | Shared read helpers: JSON navigation, URL/form encoding, HTTP over `Transport`, retry, query-ID fallback, pure `paginate_tweets_with_sleep` + `paginate_tweets`, stable created-at sort. |
| `src/lib/twitter_client_tweet_detail.blood` | `TweetDetail` GET/POST fallback, 404 refresh/retry, `get_tweet`, `get_replies`, `get_thread`, paged variants. |
| `src/lib/twitter_client_timelines.blood` | Bookmarks, likes, and bookmark-folder timelines (single page + paged). |
| `src/lib/twitter_client_search.blood` | `SearchTimeline` POST with query-ID fallback, validation refresh, `search`, `get_all_search_results`. |
| `src/lib/twitter_client_home.blood` | `HomeTimeline` / `HomeLatestTimeline` single page + paged. |
| `src/lib/twitter_client_user_tweets.blood` | `UserTweets` timeline with a 10-page hard cap. |
| `src/lib/twitter_client_users.blood` | Following/followers GraphQL + REST fallback, paged. |
| `src/lib/twitter_client_user_lookup.blood` | Screen-name lookup, user ID lookup, `AboutAccountQuery`. |
| `src/lib/twitter_client_lists.blood` | Owned lists, memberships, list timeline (single + paged). |
| `src/lib/twitter_client_bookmarks.blood` | `DeleteBookmark` mutation (`unbookmark`) for Phase 3b wiring. |
| `src/lib/twitter_client_engagement.blood` | Like/unlike, retweet/unretweet, bookmark mutations for Phase 3b wiring. |
| `src/lib/twitter_client_news.blood` | Explore tab timelines, news item parsing, pure `merge_news_tabs`, optional related-tweet enrichment. |
| `src/lib/json_out.blood` | camelCase JSON serializers for tweets, users, lists, news, and about profiles. |
| `src/lib/test_support.blood` | Shared fixtures for Phase 3a tests (fake transport, GraphQL bodies, env/cache helpers). |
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
| `src/commands/commands_tests.blood` | End-to-end command tests over the fake transport. |
| `src/verify/pagination_model.blood` | `pkg/verify` model, SUT adapter, broken SUTs, invariants. |
| `src/verify/pagination_model_tests.blood` | Exhaustive exploration, conformance, mutation checks. |
| `src/verify/cookie_model.blood` | Cookie resolution model + SUT over `resolve_credentials_with`; planted bugs: env skip, browser skip, missing warnings. |
| `src/verify/query_id_cache_model.blood` | Query-ID cache store model + SUT over pure `store_*` functions; planted bugs: stale-as-fresh, no cache write, clear keeps snapshot, force ignored. |
| `src/verify/retry_404_model.blood` | 404-refresh-retry model + SUT over `retry_on_404_pure` / `retry_404_finish`; planted bugs: retry non-404, no refresh, no retry, refresh-failure abort, retry after success. |
| `src/verify/read_pagination_model.blood` | Shared tweet pagination model + SUT over `paginate_tweets_with_sleep`; planted bugs: skip dedup, maxPages off-by-one, ignore delay, ignore limit. |
| `src/verify/news_merge_model.blood` | Explore-tab news merge model + SUT over `merge_news_tabs`; planted bugs: skip dedup, skip truncation, skip early stop. |
| `src/verify/thread_filter_model.blood` | Thread filter model + SUT over `filter_full_chain`, `filter_author_chain`, `filter_author_only`, `add_thread_metadata`; planted bugs: ignore ancestor branches, include other authors, wrong metadata, missing descendants. |

Every module has a sibling `*_tests.blood` with unit tests, fixtures ported from the
TS tests, and `verify.property` properties where the input space is large.

## Conventions

- **Namespaces** match the path: `bloodybird.lib.*`, `bloodybird.cli.*`,
  `bloodybird.data.*`, `bloodybird.types.*`, `bloodybird.verify.*`. Blood has no
  imports; use qualified paths.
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
- **Lint**: `blood-lint.json` currently allows `unwired_export` because some Phase 3a
  public APIs (notably the engagement/bookmark mutations and helper exports) are not
  yet called from `main`. Remove that allowance in Phase 3b once the posting/follow
  commands wire the remaining modules into `main` (or keep only if a deliberate public
  API remains unwired). `blood lint src` has 0 warnings; the remaining findings are
  advice-only.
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

Five more models cover the client core and read side:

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

Each has a `*_model_tests.blood` with exhaustive exploration, conformance against the
real pure functions, `verify.breaks` checks for every planted bug, a broken-SUT
conformance check, and an honest-proof `Survives` check.

To add a model for another stateful protocol (posting, timelines, pagination):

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

## Seams for Phase 3b

- **Posting/media/follow modules**: `twitter_client_bookmarks.unbookmark` and
  `twitter_client_engagement` (`like`, `unlike`, `retweet`, `unretweet`, `bookmark`)
  are ported and tested. Still to port: tweet/reply creation, media upload, and
  follow/unfollow modules. They should call `graphql_post_with_404_retry` /
  `twitter_client_read.http_post_json` and the feature builders, mirroring the TS
  `twitter-client.ts` mixins.
- **Commands to wire**: `tweet`, `reply`, `unbookmark`, `follow`, `unfollow` handlers
  and their `main.blood` dispatch branches. `src/main.blood` currently dispatches the
  read-side commands and returns exit 2 for the remaining names.
- **Command wiring pattern**: `bloodybird.cli.program.parse_invocation` /
  `parse_args_with_defaults`, `ParsedCommand` getters, `commands()`,
  `known_commands()`, and `render_help_for` are ready. `bloodybird.cli.validate`,
  `bloodybird.cli.shared`, `bloodybird.cli.pagination`, and `bloodybird.cli.render`
  cover option/media validation, context/client construction, pagination flags, and
  output rendering.
- **Client core**: `bloodybird.lib.twitter_client.create_client` builds a
  `TwitterClient` from `TwitterClientOptions` plus the default query-ID store and
  feature overrides. `twitter_client_base` exposes headers, `get_current_user`,
  `ensure_client_user_id`, `get_tweet_detail_query_ids`,
  `get_search_timeline_query_ids`, and `graphql_post_with_404_retry`.
- **Cookie extraction gaps**: Safari binarycookies parsing is implemented;
  Chrome/Firefox SQLite stores and keychain decryption are documented gaps in
  `BrowserCookieProvider.Live` (it returns warnings instead of credentials).
  `bsqlite` is a dependency for a later thread.
- **Transport**: `Transport.Fake` scripts offline tests; `Transport.Live` wraps
  `pkg/http` (`http.Client`) with per-request timeouts and multipart bodies.
- **Pagination**: `bloodybird.lib.paginate_cursor.Paginator<T>`,
  `paginate_cursor`, `CursorPage`, and `CursorPaginationResult` are transport
  agnostic; `twitter_client_read.paginate_tweets_with_sleep` is the pure shared
  tweet paginator (with an injected sleep callback) used by timelines/search/home/
  user-tweets/lists. `bloodybird.cli.pagination` parses the flags.
- **Output/rendering**: `bloodybird.lib.output`, `bloodybird.cli.colors`,
  `bloodybird.cli.render`, and `bloodybird.lib.json_out` cover formatting, ANSI
  prefixes, tweet/user/list/news/about rendering, and camelCase JSON output.
- **Data/types**: `bloodybird.data.query_ids`, `bloodybird.data.features`,
  `bloodybird.types.tweet`, and `bloodybird.lib.twitter_client_types` are ready for
  GraphQL request construction and response mapping.
- **Version**: `bloodybird.lib.version.get_cli_version` and
  `cli_version_with_fs` handle `BIRD_VERSION` / `BIRD_GIT_SHA` and package/git
  fallbacks.
- **Gaps**: Chrome/Firefox cookie extraction, live network tests, posting/media/
  follow modules, and the `unwired_export` lint allowance remain for Phase 3b.

## License

The port follows the MIT license of the reference project; see
`reference/bird-tweet-cli/LICENSE`.
