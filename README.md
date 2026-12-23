# bloodybird

A Blood port of [bird-tweet-cli](https://github.com/BunsDev/bird-tweet-cli) (`@steipete/bird` v0.8.0, MIT).

**Status: Phase 1** — scaffold, pure core modules, CLI grammar/validation, and the
`pkg/verify` harness. The binary currently handles `--help` / `--version` and reports
that every command is not wired yet (exit 2). GraphQL client, HTTP transport, cookie
extraction, command handlers, tweet rendering, and media upload are intentionally out
of scope for Phase 1; the seams for them are listed below.

## Requirements

- Blood 0.0.19 (`export PATH="$HOME/.blood/bin:$PATH"`).
- No other runtime dependencies. `pkg/verify` is resolved as a test dependency from
  the Blood package registry (cached under `.blood/pkgs/`).

## Build, test, lint

```bash
export PATH="$HOME/.blood/bin:$PATH"

blood check          # type/ownership/effect check
blood test           # 190 tests (unit, property, model conformance, mutation)
blood lint src       # 0 findings for this package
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
| `src/main.blood` | Phase 1 entry stub: `--help`, `--version`, stub error for commands. |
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
| `src/verify/pagination_model.blood` | `pkg/verify` model, SUT adapter, broken SUTs, invariants. |
| `src/verify/pagination_model_tests.blood` | Exhaustive exploration, conformance, mutation checks. |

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
- **Lint**: `blood-lint.json` currently allows `unwired_export` because Phase 1
  public APIs are not yet called from `main`. Remove that allowance once command
  handlers wire the modules into `main` (or keep only if a deliberate public API
  remains unwired).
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

To add a model for another stateful protocol (query-ID cache, cookie resolution,
posting, retries):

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

## Seams for later threads

- **Command wiring**: replace the stub branch in `src/main.blood` with dispatch on
  `ParsedCommand.command`. `bloodybird.cli.program.parse_invocation`,
  `parse_args_with_defaults`, `ParsedCommand` getters, `commands()`,
  `known_commands()`, and `render_help_for` are ready. `bloodybird.cli.validate`
  and `bloodybird.cli.shared` cover option/media validation.
- **Client core**: `bloodybird.lib.config.load_config_in` /
  `load_config_from_paths` / `parse_config` / `merge_config` and
  `resolve_credential_options` produce `ResolvedCredentialOptions` (auth token,
  ct0, cookie source, profiles, timeout) without touching cookies. Cookie
  extraction and HTTP/GraphQL transport are not implemented; add them behind a
  client module that consumes these options.
- **Pagination**: `bloodybird.lib.paginate_cursor.Paginator<T>`,
  `paginate_cursor`, `CursorPage`, and `CursorPaginationResult` are transport
  agnostic; the client supplies page fetches. `bloodybird.cli.pagination` parses
  the flags.
- **Output/rendering**: `bloodybird.lib.output` and `bloodybird.cli.colors` cover
  formatting primitives; tweet rendering and media upload are not ported.
- **Data/types**: `bloodybird.data.query_ids`, `bloodybird.data.features`, and
  `bloodybird.types.tweet` are ready for GraphQL request construction and
  response mapping.
- **Version**: `bloodybird.lib.version.get_cli_version` and
  `cli_version_with_fs` handle `BIRD_VERSION` / `BIRD_GIT_SHA` and package/git
  fallbacks.

## License

The port follows the MIT license of the reference project; see
`reference/bird-tweet-cli/LICENSE`.
