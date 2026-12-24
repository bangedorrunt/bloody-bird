// Probe cases for the CHIE-45 fresh-eyes parity review. Recorded from the TS
// reference and replayed through the Blood port on a scratch copy.
import * as b from './builders.mjs';

export const cases = [];
const add = (name, argv, replies = [], extra = {}) => cases.push({ name, argv, replies, ...extra });

const plainTweet = b.tweet('123', 'hello world');
const richTweet = b.tweet('123', 'rich text https://t.co/x', {
  media: [b.photo, b.video, b.gif],
  quoted: b.tweet('900', 'quoted', { user: 'bob', name: 'Bob' }),
});
const articleTweet = b.tweet('123', 'https://t.co/a', {
  article: {
    title: 'My Article',
    article_results: {
      result: {
        title: 'My Article',
        preview_text: 'A preview',
        content_state: {
          blocks: [{ type: 'header-one', text: 'Intro', key: 'a' }],
        },
      },
    },
  },
});
const bm = b.tweet('101', 'bookmarked', { user: 'bob', conversationId: '100', replyTo: '100' });
const u1 = b.userEntry('1', 'u_one', { blue: true });
const tabs = () => [
  b.newsBody([b.newsItem('e1', { name: 'A big story happened in the world today', social_context: { text: '2 hours ago · News · 1.5K posts' }, trend_url: { url: 'twitter://trending/1' } })]),
  b.newsBody([]),
  b.newsBody([]),
  b.newsBody([]),
];

// --- read / error paths ---
add('p-read-404-post-500', ['read', '123', '--plain'], [
  b.notFound(),
  b.text('boom', 500),
  b.text('p1', 500),
  b.text('p2', 500),
  b.text('p3', 500),
  b.text('p4', 500),
  b.notFound(),
  b.text('boom', 500),
]);
add('p-read-node-env-test', ['read', '123', '--plain'], Array.from({ length: 8 }, () => b.notFound()), { env: { NODE_ENV: 'test' } });
add('p-read-invalid-json', ['read', '123', '--plain'], [b.text('not json', 200)]);
add('p-search-invalid-json', ['search', 'q', '--plain'], [b.text('not json', 200)]);
add('p-search-invalid-json-all', ['search', 'q', '--plain'], Array.from({ length: 4 }, () => b.text('not json', 200)));
add('p-whoami-invalid-json', ['whoami', '--plain'], [b.text('not json', 200)]);
add('p-whoami-invalid-json-all', ['whoami', '--plain'], Array.from({ length: 6 }, () => b.text('not json', 200)));
add('p-read-result-null-instructions', ['read', '123', '--plain'], [
  b.json({
    data: {
      tweetResult: { result: null },
      threaded_conversation_with_injections_v2: { instructions: b.instructions([b.tweetEntry(plainTweet)]) },
    },
  }),
]);
add('p-read-numeric-rest-id', ['read', '123', '--json'], [b.tweetResultBody({ ...plainTweet, rest_id: 123 })]);
add('p-read-negative-counts', ['read', '123', '--json'], [
  b.tweetResultBody({ ...plainTweet, legacy: { ...plainTweet.legacy, reply_count: -1, favorite_count: 1.5, retweet_count: -2 } }),
]);
add('p-read-numeric-author-id', ['read', '123', '--json'], [
  b.tweetResultBody({ ...plainTweet, core: { user_results: { result: { rest_id: 100, legacy: { screen_name: 'alice', name: 'Alice' } } } } }),
]);
add('p-read-video-duration-neg', ['read', '123', '--json'], [
  b.tweetResultBody(b.tweet('123', 'v', { media: [{ ...b.video, video_info: { ...b.video.video_info, duration_millis: -5 } }] })),
]);
add('p-read-article-debug', ['read', '123', '--plain'], [b.tweetResultBody(articleTweet)], { env: { BIRD_DEBUG_ARTICLE: '1' } });

// --- debug env vars ---
add('p-news-debug', ['news', '--plain'], tabs(), { env: { BIRD_DEBUG: '1' } });
add('p-bookmarks-debug', ['bookmarks', '--plain'], [b.bookmarksBody([bm])], { env: { BIRD_DEBUG_BOOKMARKS: '1' } });

// --- news parser edges ---
add('p-news-empty-name-title', ['news', '--plain'], [b.newsBody([b.newsItem('e1', { name: '', title: 'Fallback Title' })])]);
add('p-news-empty-name-title-json', ['news', '--json'], [b.newsBody([b.newsItem('e1', { name: '', title: 'Fallback Title' })])]);
add('p-news-entryid-missing', ['news', '--plain'], [b.newsBody([{ content: { itemContent: { name: 'No Entry Id' } } }])]);
add('p-news-postcount-dot', ['news', '--json'], [b.newsBody([b.newsItem('e1', { name: 'Dot Post', social_context: { text: '· . posts' } })])]);
add('p-news-postcount-half', ['news', '--json'], [b.newsBody([b.newsItem('e1', { name: 'Half Post', social_context: { text: '· .5K posts' } })])]);
add('p-news-postcount-trailing', ['news', '--json'], [b.newsBody([b.newsItem('e1', { name: 'Trailing Post', social_context: { text: '· 5. posts' } })])]);
add('p-news-trendurl-empty', ['news', '--json'], [b.newsBody([b.newsItem('e1', { name: 'Empty Url', trend_url: { url: '' } })])]);
add('p-news-description-num', ['news', '--json'], [b.newsBody([b.newsItem('e1', { name: 'Num Desc', description: 42 })])]);

// --- query-ids ---
const bundleUrl = (n) => `https://abs.twimg.com/responsive-web/client-web/main.${n}.js`;
const opsBundle = (ops) => ops.map((op, i) => `e.exports={queryId:"q${i + 1}",operationName:"${op}"};`).join('');
const allOps = ['CreateTweet', 'CreateRetweet', 'FavoriteTweet', 'TweetDetail', 'SearchTimeline', 'UserArticlesTweets', 'Bookmarks', 'Following', 'Followers', 'Likes'];
const discoveryReplies = (bundleUrls, bundleBodies) => [
  b.text(`<html>${bundleUrls.map((u) => `<script src="${u}"></script>`).join('')}</html>`),
  b.text(''),
  b.text(''),
  b.text(''),
  ...bundleBodies.map((body) => b.text(body)),
];
add('p-query-ids-fresh-fail', ['query-ids', '--fresh', '--plain'], [b.text('p1', 500), b.text('p2', 500), b.text('p3', 500), b.text('p4', 500)]);
add('p-query-ids-json-bad-date', ['query-ids', '--json'], [], {
  files: {
    '~/.config/bird/query-ids-cache.json': JSON.stringify({
      fetchedAt: 'not-a-date',
      ttlMs: 1000,
      ids: { TweetDetail: 'abc' },
      discovery: { pages: [], bundles: [] },
    }),
  },
});
add('p-query-ids-fresh-write-fail', ['query-ids', '--fresh', '--plain'], discoveryReplies([bundleUrl('a')], [opsBundle(['CreateTweet'])]), {
  files: { '~/.config/bird/query-ids-cache.json/x': 'y' },
});
add('p-query-ids-fresh-chunked', ['query-ids', '--fresh', '--plain'], discoveryReplies(
  Array.from({ length: 7 }, (_, i) => bundleUrl(String.fromCharCode(97 + i))),
  [opsBundle(allOps), ...Array.from({ length: 6 }, () => '')],
));

// --- counts ---
add('p-following-count-abc', ['following', '--user', '42', '--count', 'abc'], [b.usersBody([u1])]);
add('p-following-count-neg', ['following', '--user', '42', '--count', '-5'], [b.usersBody([u1])]);
add('p-lists-count-neg', ['lists', '--count', '-5'], [b.settings(), b.listsBody([b.listEntry('1', 'L')])]);

// --- media ---
add('p-tweet-media-missing', ['tweet', 'hi', '--media', '/nonexistent.png', '--plain']);

// --- folder ---
add('p-folder-count-error', ['bookmarks', '--folder-id', '123456', '--plain'], [
  b.json({ errors: [{ message: 'Variable "$count" not defined' }] }),
  b.folderBody([bm]),
]);
add('p-folder-cursor-empty', ['bookmarks', '--folder-id', '123456', '--cursor', '', '--plain'], [
  b.json({ errors: [{ message: 'Variable "$cursor" not defined' }] }),
]);

// --- config ---
add('p-config-profile-help', ['--help'], [], {
  files: { '~/.config/bird/config.json5': '{ chromeProfile: "A", chromeProfileDir: "B", firefoxProfile: "F" }' },
});
add('p-config-read-error', ['check', '--plain'], [], {
  noCreds: true,
  files: { '~/.config/bird/config.json5/x': 'y' },
});

// --- help / version ---
add('p-help-h', ['-h']);
add('p-help-read', ['read', '--help']);
add('p-help-bare', ['help']);
add('p-help-trending', ['help', 'trending']);
add('p-about-help', ['about', '--help']);
add('p-trending-help', ['trending', '--help']);
add('p-json-no-command', ['--json']);
add('p-version-short', ['-V']);

// --- NODE_ENV=test ---
add('p-follow-node-env-test', ['follow', '42', '--plain'], [
  ...Array.from({ length: 5 }, () => b.text('no', 401)),
  b.json({ id_str: '42', screen_name: 'bob' }),
  b.json({ id_str: '42', screen_name: 'bob' }),
  b.json({ id_str: '42', screen_name: 'bob' }),
  b.json({ id_str: '42', screen_name: 'bob' }),
], { env: { NODE_ENV: 'test' } });

// --- browser cookie errors ---
add('p-safari-truncated', ['check', '--plain', '--cookie-source', 'safari'], [], {
  noCreds: true,
  files: { '~/Library/Cookies/Cookies.binarycookies': 'cook\x00\x00\x00\x01' },
});

// --- Safari binarycookies page header ---
const u32le = (n) => [n & 0xff, (n >>> 8) & 0xff, (n >>> 16) & 0xff, (n >>> 24) & 0xff];
const u32be = (n) => [(n >>> 24) & 0xff, (n >>> 16) & 0xff, (n >>> 8) & 0xff, n & 0xff];
const safariCookie = (name, value) => {
  const bytes = new Array(72).fill(0);
  const put = (at, arr) => arr.forEach((v, i) => { bytes[at + i] = v; });
  put(0, u32le(72));
  put(16, u32le(48));
  put(20, u32le(54));
  put(24, u32le(54 + name.length + 1));
  put(28, u32le(54 + name.length + 1 + 2));
  const str = (at, s) => { for (let i = 0; i < s.length; i += 1) bytes[at + i] = s.charCodeAt(i); };
  str(48, 'x.com');
  str(54, name);
  str(54 + name.length + 1, '/');
  str(54 + name.length + 1 + 2, value);
  return bytes;
};
const safariPage = (pageHeader, cookie) => {
  const page = [...u32be(pageHeader), ...u32le(1), ...u32le(12), ...cookie];
  return page;
};
const safariFile = (pageHeader) => {
  const p1 = safariPage(pageHeader, safariCookie('auth_token', 'tok1'));
  const p2 = safariPage(pageHeader, safariCookie('ct0', 'tok2'));
  const file = [...'cook'].map((ch) => ch.charCodeAt(0)).concat(u32be(2), u32be(p1.length), u32be(p2.length), p1, p2);
  return String.fromCharCode(...file);
};
add('p-safari-bad-page-header', ['check', '--plain', '--cookie-source', 'safari'], [], {
  noCreds: true,
  files: { '~/Library/Cookies/Cookies.binarycookies': safariFile(0x200) },
});
add('p-safari-valid', ['check', '--plain', '--cookie-source', 'safari'], [], {
  noCreds: true,
  files: { '~/Library/Cookies/Cookies.binarycookies': safariFile(0x100) },
});

// --- about_profile null ---
add('p-about-profile-null', ['about', 'bob', '--plain'], [
  b.json({ data: { user_result_by_screen_name: { result: { about_profile: null } } } }),
]);

// --- json-full raw number formatting ---
const rawNumTweet = '{"__typename":"Tweet","rest_id":"123","core":{"user_results":{"result":{"rest_id":"100","legacy":{"screen_name":"alice","name":"Alice"}}}},"legacy":{"full_text":"numbers","created_at":"Mon Jan 01 10:00:00 +0000 2024","conversation_id_str":"123","favorite_count":1.0,"retweet_count":-0.0,"reply_count":1e21,"bookmark_count":12345678901234567890,"quote_count":1e20}}';
add('p-read-json-full-numbers', ['read', '123', '--json-full'], [b.text('{"data":{"tweetResult":{"result":' + rawNumTweet + '}}}', 200)]);
