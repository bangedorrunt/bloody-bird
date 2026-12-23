# CHIE-12 — bloodybird: exploit Blood features + performance pass

## Outcome

Completed the Blood-features and performance pass on `bangedorrunt/bloodybird` `main` at `850892a`. Code and benchmarks landed in `8365de4` (`Exploit Blood views, const tables, and zero-alloc helpers; add benchmarks`), pushed directly to `main` with an explicit refspec.

**Final gates on `8365de4`** (Blood 0.0.19, device Mikasa):

- `blood check` — exit 0 (`ok: check`)
- `blood build` — exit 0 (`ok: built bloodybird.main -> bloodybird`)
- `blood test` — exit 0, **689 passed / 0 failed** (was 681; 8 new `@budget` tests)
- `blood lint src` — exit 0, **0 warnings** (advice only)
- `blood test -k differential` — exit 0, 1/1 passed (217 recorded cases unchanged)

Parity was the hard constraint: no observable output, exit code, request order, or fixture changed. The differential harness and all existing tests stayed green.

### Blood features evaluated

| Feature | Decision | What was done / why rejected |
|---|---|---|
| Views and borrows (`std.json.Value.get_view`, `std.Box.view`, `Map.keys_view`/`values_view`, `[u8]` byte slices) | **Implemented** | Rewrote JSON navigation and extractors to walk views instead of cloning `Value`/`Map`/`Vec` subtrees: `src/lib/twitter_client_read.blood` (`json_get_view`, `json_nested_view`, `json_list_len`, `json_list_at`, `json_get_list_len`, `json_get_list_at`), `src/lib/twitter_client_utils.blood` (view-based `field_view`, `nested_view`, `collect_text_fields`, `render_content_state_view`, `extract_article_text_raw`, `extract_note_tweet_text_raw`, `extract_tweet_text_raw`, `extract_article_metadata_raw`, `extract_media_raw`, `unwrap_tweet_view`, `map_tweet_result_raw`, `find_tweet_in_instructions_view`, `parse_tweets_from_instructions`, `parse_users_from_instructions`), `src/lib/twitter_client_tweet_detail.blood` (`get_tweet` no longer clones `tweet_result`), `src/lib/json_out.blood` (`tweet_json` uses `std.Box.view`; `tweets_json`/`tweet_outs_json`/`users_json`/`lists_json`/`news_items_json`/`string_map_json`/`string_array_json` avoid clones), `src/lib/twitter_client_base.blood` (`bool_map_to_json` uses `keys_view`/`values_view`), `src/lib/twitter_client_news.blood` (view-based `parse_entry_into`, `parse_timeline_tab_items`, `fetch_timeline_tab`), and `src/lib/runtime_query_ids.blood` (no snapshot clones in `store_get_query_id`, `get_snapshot_info`, `refresh`, `clear_memory`; in-place scanners). |
| `const` arrays for static tables | **Implemented** | `src/data/query_ids.blood`: `const DEFAULT_IDS: [(str, str); 18]`; `query_id` scans the array; `default_query_ids()` builds the map from it. `src/lib/twitter_client_constants.blood`: `const FALLBACK_IDS: [(str, str); 29]`; `query_id()` scans baked then fallback arrays; `target_query_id_operations()` returns names from the const array. `query_id_lookup` went from 1057.7 ns to 6.4 ns; `target_query_id_operations` from 591.3 ns to 94.6 ns. |
| `@budget(max_heap_allocs: 0)` | **Implemented** | Added 8 zero-allocation budget tests for pure helpers: `aes: gmul and iv allocate nothing`, `jsnum: parse_int_prefix allocates nothing`, `json5: scanner helpers allocate nothing`, `query ids: scanners allocate nothing`, `media: pure helpers allocate nothing`, `news: parse_post_count allocates nothing`, `read: scanner helpers allocate nothing`, `utils: normalize_quote_depth allocates nothing`. They pin the zero-alloc behavior of `gmul`/`iv_spaces`, `parse_int_prefix`, JSON5 scanner helpers, query-ID scanners, media helpers, `parse_post_count`, read scanners, and `normalize_quote_depth`. |
| `@derive(Copy)` on scalar option structs | **Implemented** | Added `Copy` to `MapTweetOptions`, `ParseTweetsOptions`, `TimelineFetchOptions`, `TweetFetchOptions`, `SearchFetchOptions`, `UserTweetsFetchOptions`, `HomeTimelineFetchOptions` in `src/lib/twitter_client_types.blood`, removing implicit copies at call sites. |
| `std.perf.Bencher` benchmarks | **Implemented** | Added `src/bench_tests.blood` with 16 benchmarks covering JSON5 parse, JSON parse, `map_tweet_result`, `extract_article_text`, `parse_tweets_from_instructions`, `tweet_json`, `json_string`, `query_id` lookup, `target_query_id_operations`, `extract_bundle_urls`, `extract_operations`, `extract_settings`, AES decrypt, `parse_post_count`, `pick_cookie_value`, and `contains_query_unspecified`. Baseline saved at `.blood/bench/before.jsonl`; final run at `.blood/bench/after.jsonl` (both ignored by git). |
| `@inline` | **Tested, reverted** | Tried `@inline` on AES `xtime`/`inv_mix_columns`; no measurable gain (AES stayed ~650–730 ns vs 606 ns baseline noise), so `src/lib/aes_cbc.blood` was restored to baseline. |
| `@derive(std.Json)` | **Rejected** | Tested in a scratch app. Blood's derived JSON uses verbatim snake_case field names with no rename/skip attributes, encodes `Option::None` as `null` and empty `Vec` as `[]`, and fixes field order; it cannot match the reference's camelCase keys, omitted fields, JS number formatting, or permissive parser behavior. Hand-written view-based serializers preserve exact parity. |
| Structured concurrency | **Rejected** | Observable behavior depends on ordering and early stopping: news tabs stop early and record request order, media `APPEND` is sequential, pagination is cursor-dependent, enrich searches record request order, and whoami/follow/check have sequential fallback order. The CPU work per request is also too small to amortize task overhead. |
| `pkg/regex` | **Rejected** | Available offline, but compile+match measured ~11 µs vs ~210 ns for the hand-rolled extractors (a precompiled single pattern was still ~100 ns). JS `\s`/`.` semantics also differ from the package, and it would add a dependency for no parity win. |
| `@overflow(wrap)` | **Rejected** | No intentional wrapping arithmetic in production paths; checked arithmetic is desired, and extreme date years are not expected to wrap. |
| SIMD | **Rejected** | Inputs are short (query IDs, cookie headers, settings snippets, JSON keys); `std.text` search is already efficient, and byte-slice + run-copy changes delivered the gains without SIMD complexity. |
| Codegen / `@derive` for CLI/HTTP | **Rejected** | 25 help fixtures and commander-compatible validation/order must stay exact; Blood's derive has no rename/help metadata, so generated code would not preserve the CLI contract. |
| `Hash` / `Ord` derives | **Not needed** | No custom `Map`/`Set` key types require them; existing key types already satisfy the needed traits. |

### Performance changes and measurements

Method: baseline `.blood/bench/before.jsonl` (default bench settings); final `.blood/bench/after.jsonl` from `blood bench --samples 30 --min-ms 1000 --save after` on the same device. `blood bench --compare before` reports `CHECKSUM_MISMATCH` lines for faster benchmarks because the harness runs more iterations to fill the time budget; benchmark return values are unchanged, only iteration counts differ.

| Benchmark | Before ns/iter | After ns/iter | Speedup | Allocs before→after | Heap bytes before→after |
|---|---:|---:|---:|---:|---:|
| `bench_query_id_lookup` | 1057.7 | 6.4 | **164.2×** | 26→0 | 13984→0 |
| `bench_parse_tweets_from_instructions` | 277858.1 | 33026.2 | **8.41×** | 11676→1421 | 1335896→167480 |
| `bench_extract_article_text` | 8657.0 | 1344.5 | **6.44×** | 333→50 | 38024→5528 |
| `bench_target_query_id_operations` | 591.3 | 94.6 | **6.25×** | 19→4 | 11616→1472 |
| `bench_map_tweet_result` | 22581.2 | 4216.2 | **5.36×** | 1023→176 | 118144→20432 |
| `bench_contains_query_unspecified` | 86.8 | 19.2 | **4.51×** | 2→0 | 144→0 |
| `bench_pick_cookie_value` | 40.5 | 10.7 | **3.77×** | 1→0 | 520→0 |
| `bench_parse_post_count` | 27.3 | 12.7 | **2.15×** | 1→0 | 72→0 |
| `bench_json_string` | 203.4 | 103.7 | **1.96×** | 4→3 | 480→408 |
| `bench_extract_operations` | 4655.0 | 2594.9 | **1.79×** | 141→6 | 11264→1360 |
| `bench_tweet_json` | 2615.5 | 2096.6 | **1.25×** | 79→71 | 10264→9224 |
| `bench_extract_bundle_urls` | 738.9 | 604.1 | **1.22×** | 14→11 | 1360→1112 |
| `bench_json5_parse` | 989.6 | 973.1 | 1.02× | 26→26 | 3168→3168 |
| `bench_extract_settings` | 206.5 | 216.9 | 0.95× (noise) | 0→0 | 0→0 |
| `bench_json_parse` | 2764.3 | 2897.0 | 0.95× (noise) | 110→110 | 20616→20616 |
| `bench_aes_decrypt` | 606.0 | 729.6 | 0.83× (noise; code reverted to baseline) | 2→2 | 272→272 |

Key code changes behind the numbers:

- **Query IDs** (`src/data/query_ids.blood`, `src/lib/twitter_client_constants.blood`, `src/lib/runtime_query_ids.blood`): const arrays replace per-call map construction; `store_get_query_id` reads `state.memory_snapshot` directly; snapshot/refresh/clear paths avoid cloning state; scanners use byte slices and in-place `record_match`/`scan_pattern*`; `bundle_label` scans backwards; `json_escape` copies runs; `snapshot_to_json` uses `keys_view`/`values_view`.
- **JSON navigation and extraction** (`src/lib/twitter_client_read.blood`, `src/lib/twitter_client_utils.blood`, `src/lib/twitter_client_tweet_detail.blood`, `src/lib/twitter_client_news.blood`): view-based helpers avoid cloning `Value` subtrees; `lower_ascii` returns a clone only when uppercase is present; `js_ws_len`, `find_ascii_icase`, `starts_with_ascii_icase`, `contains_query_unspecified`, `contains_must_be_defined`, `encode_uri_component`, and `form_encode` use byte slices; `parse_post_count` scans case-insensitively without allocating; news parsing uses views and `parse_entry_into`.
- **Serialization** (`src/lib/json_out.blood`, `src/lib/twitter_client_base.blood`): `tweet_json` uses `std.Box.view`; collection serializers avoid cloning entries; `json_escape` copies runs and reserves `len + 16` to avoid a growth realloc; `bool_map_to_json` uses map views.
- **Parsers and cookies** (`src/lib/json5.blood`, `src/lib/twitter_client_constants.blood`, `src/lib/cookies.blood`): JSON5 helpers take `[u8]` slices and copy runs; extractors use byte slices; `pick_cookie_value` is index-based and preserves first-`x`/first-`twitter`/empty-value semantics; cookie resolution avoids unnecessary clones.
- **Types** (`src/lib/twitter_client_types.blood`): `Copy` on scalar option structs.

### Tests and verification

- Added 8 `@budget(max_heap_allocs: 0)` tests (listed above) and 16 benchmark functions in `src/bench_tests.blood`.
- Full suite: 689 passed / 0 failed (baseline 681 passed).
- Differential harness: 1/1 passed, 217 recorded cases unchanged.
- `blood lint src`: exit 0, 0 warnings; advice findings remain as before.
- README test count updated from 681 to 689.

### Remaining opportunities

- `bench_json_parse` and `bench_extract_settings` are flat; JSON5 `parse_object`/`parse_array` still use `p.src.byte` in places and could take byte slices for a small gain.
- `bench_extract_article_text` still allocates 50 times and `bench_parse_tweets_from_instructions` 1421 times; further view-returning helpers or a reusable output buffer could reduce this, but returning views needs owned lifetimes or a callback-style API.
- `bench_extract_bundle_urls` improved only 1.22×; its scanner still builds intermediate strings per candidate.
- AES decrypt was left at baseline; a table-based implementation could be faster but is not on a hot CLI path and was not worth the parity/risk tradeoff in this pass.
- Live tests remain skipped without `BIRD_LIVE=1`; no X credentials were used.

## PR

No PR: pushed directly to `main` with an explicit refspec (`git push origin HEAD:refs/heads/main`), commit `8365de4`. `main` was not protected. This report is committed separately on `main`.

## Needs

Nothing blocking. Remaining gaps are documented above; live tests and real browser/keychain cookie sources remain unverified in this environment.

## Cost

No paid API calls or external services. Work ran locally on Mikasa with Blood 0.0.19 and the existing repository; no subagents or cloud machines were used.

## Lesson

- **Views and byte slices are the biggest Blood win here**: `std.json.Value.get_view`, `std.Box.view`, `Map.keys_view`/`values_view`, and `[u8]` slices removed most clone and allocation churn, cutting `parse_tweets_from_instructions` by 8.4× and `map_tweet_result` by 5.4×.
- **Small static tables should be const arrays, not rebuilt maps**: scanning an 18- or 29-entry const array made `query_id_lookup` 164× faster and removed all allocations.
- **`@budget(max_heap_allocs: 0)` is a cheap regression guard**: it pins zero-alloc helpers so a future edit cannot silently reintroduce heap traffic.
- **`blood bench --compare` checksum mismatches are expected when a benchmark gets faster**: the harness changes iteration counts to fill the time budget; compare medians, not checksums.
- **Do not add `pkg/regex` for short inputs**: compile+match cost (~11 µs) dwarfs the hand-rolled extractors (~210 ns), and JS regex semantics differ.
- **Structured concurrency is not free parity**: request order and early-stop behavior are observable in this CLI, so parallelizing tabs/searches would change recorded behavior.
