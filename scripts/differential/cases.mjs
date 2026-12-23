// Differential cases: argv plus scripted replies. Add a case here, then re-run record.mjs.
import * as b from './builders.mjs';

export const cases = [];
const add = (name, argv, replies = [], extra = {}) => cases.push({ name, argv, replies, ...extra });

const plainTweet = b.tweet('123', 'hello world');
const richTweet = b.tweet('123', 'rich text https://t.co/x', {
  media: [b.photo, b.video, b.gif],
  quoted: b.tweet('900', `quoted ${'x'.repeat(300)}\nl2\nl3\nl4\nl5`, {
    user: 'bob',
    name: 'Bob',
    media: [b.photo],
    quoted: b.tweet('901', 'nested', { user: 'carol', name: 'Carol' }),
  }),
});
const emojiTweet = b.tweet('123', 'emoji 🎉 ünï 日本 "quotes" \\ back </script> & more', {
  quoted: b.tweet('902', `${'a'.repeat(279)}🎉tail`, { user: 'bob' }),
});
const articleTweet = b.tweet('123', 'https://t.co/a', {
  article: {
    title: 'My Article',
    article_results: {
      result: {
        title: 'My Article',
        preview_text: 'A preview',
        content_state: {
          blocks: [
            { type: 'header-one', text: 'Intro', key: 'a' },
            { type: 'unstyled', text: 'see the link here', key: 'b', entityRanges: [{ key: 0, offset: 8, length: 4 }] },
            { type: 'unordered-list-item', text: 'one', key: 'c' },
            { type: 'ordered-list-item', text: 'first', key: 'd' },
            { type: 'ordered-list-item', text: 'second', key: 'e' },
            { type: 'blockquote', text: 'quote', key: 'f' },
            { type: 'atomic', text: ' ', key: 'g', entityRanges: [{ key: 1, offset: 0, length: 1 }] },
            { type: 'atomic', text: ' ', key: 'h', entityRanges: [{ key: 2, offset: 0, length: 1 }] },
          ],
          entityMap: [
            { key: '0', value: { type: 'LINK', data: { url: 'https://example.com' } } },
            { key: '1', value: { type: 'MARKDOWN', data: { markdown: '```js\ncode\n```' } } },
            { key: '2', value: { type: 'TWEET', data: { tweetId: '55' } } },
          ],
        },
      },
    },
  },
});

// read
add('read-plain', ['read', '123', '--plain'], [b.tweetResultBody(plainTweet)]);
add('read-default', ['read', '123'], [b.tweetResultBody(richTweet)]);
add('read-no-emoji', ['read', '123', '--no-emoji'], [b.tweetResultBody(richTweet)]);
add('read-tty-color', ['read', '123'], [b.tweetResultBody(richTweet)], { tty: true });
add('read-tty-plain', ['read', '123', '--plain'], [b.tweetResultBody(richTweet)], { tty: true });
add('read-tty-no-color', ['read', '123', '--no-color'], [b.tweetResultBody(richTweet)], { tty: true });
add('read-tty-no-color-env', ['read', '123'], [b.tweetResultBody(richTweet)], { tty: true, env: { NO_COLOR: '' } });
add('read-json', ['read', '123', '--json'], [b.tweetResultBody(richTweet)]);
add('read-json-full', ['read', '123', '--json-full'], [b.tweetResultBody(emojiTweet)]);
add('read-emoji-text', ['read', 'https://x.com/a/status/123', '--plain'], [b.tweetResultBody(emojiTweet)]);
add('read-shorthand', ['https://twitter.com/a/status/123', '--json'], [b.tweetResultBody(plainTweet)]);
add('read-quote-depth-0', ['read', '123', '--plain', '--quote-depth', '0'], [b.tweetResultBody(richTweet)]);
add('read-quote-depth-2', ['read', '123', '--json', '--quote-depth', '2'], [b.tweetResultBody(richTweet)]);
add('read-quote-depth-env', ['read', '123', '--json'], [b.tweetResultBody(richTweet)], { env: { BIRD_QUOTE_DEPTH: '0' } });
add('read-article', ['read', '123', '--plain'], [b.tweetResultBody(articleTweet)]);
add('read-article-json', ['read', '123', '--json'], [b.tweetResultBody(articleTweet)]);
add(
  'read-article-fallback',
  ['read', '123', '--plain'],
  [
    b.tweetResultBody(b.tweet('123', 'https://t.co/a', { article: { title: 'Only Title' } })),
    b.userTimelineBody([b.tweet('123', 'x', { article: { article_results: { result: { title: 'Only Title', plain_text: 'Full body text' } } } })]),
  ],
);
add('read-note', ['read', '123', '--plain'], [b.tweetResultBody(b.tweet('123', 'short', { note: 'The long note text' }))]);
add('read-http-500', ['read', '123', '--plain'], [b.text('boom', 500)]);
add('read-http-401', ['read', '123'], [b.text('{"errors":[{"message":"Could not authenticate you","code":32}]}', 401)]);
add('read-graphql-errors', ['read', '123', '--plain'], [b.json({ errors: [{ message: 'Bad thing' }, { message: 'Other' }] })]);
add('read-errors-with-data', ['read', '123', '--plain'], [b.json({ data: { tweetResult: { result: plainTweet } }, errors: [{ message: 'partial' }] })]);
add('read-missing', ['read', '123', '--plain'], [b.json({ data: {} })]);
add('read-network-error', ['read', '123', '--plain'], [b.netError('getaddrinfo ENOTFOUND x.com')]);
add('read-404-then-post', ['read', '123', '--plain'], [b.notFound(), b.tweetResultBody(plainTweet)]);
add('read-timeout-flag', ['read', '123', '--plain', '--timeout', '5000'], [b.tweetResultBody(plainTweet)]);
add('read-missing-creds', ['read', '123', '--plain', '--auth-token', 'only', '--cookie-source', 'safari'], [], { noCreds: true });

// replies / thread
const root = b.tweet('100', 'root', { createdAt: 'Mon Jan 01 09:00:00 +0000 2024' });
const reply1 = b.tweet('101', 'first reply', { user: 'bob', conversationId: '100', replyTo: '100', createdAt: 'Mon Jan 01 09:05:00 +0000 2024' });
const reply2 = b.tweet('102', 'second reply', { user: 'alice', conversationId: '100', replyTo: '100', createdAt: 'Mon Jan 01 09:01:00 +0000 2024' });
const other = b.tweet('200', 'unrelated', { user: 'zed' });
add('replies-plain', ['replies', '100', '--plain'], [b.detailBody([root, reply1, reply2, other])]);
add('replies-json', ['replies', '100', '--json'], [b.detailBody([root, reply1, reply2])]);
add('replies-empty', ['replies', '100', '--plain'], [b.detailBody([root])]);
add('replies-empty-json', ['replies', '100', '--json'], [b.detailBody([root])]);
add('replies-all', ['replies', '100', '--all', '--plain'], [b.detailBody([reply1], 'c2'), b.detailBody([reply2])]);
add('replies-all-json', ['replies', '100', '--all', '--json'], [b.detailBody([reply1], 'c2'), b.detailBody([reply1, reply2], 'c2')]);
add('replies-max-pages', ['replies', '100', '--max-pages', '1', '--plain'], [b.detailBody([reply1], 'c2')]);
add('replies-max-pages-json', ['replies', '100', '--max-pages', '1', '--json'], [b.detailBody([reply1], 'c2')]);
add('replies-cursor', ['replies', '100', '--cursor', 'abc', '--plain'], [b.detailBody([reply1])]);
add('replies-page-failure', ['replies', '100', '--all', '--plain'], [b.detailBody([reply1], 'c2'), b.text('boom', 500)]);
add('replies-first-failure', ['replies', '100', '--all', '--plain'], [b.text('boom', 500)]);
add('replies-bad-delay', ['replies', '100', '--delay', '-1', '--plain']);
add('replies-bad-max', ['replies', '100', '--max-pages', 'x', '--plain']);
add('replies-failure', ['replies', '100', '--plain'], [b.text('boom', 500)]);
add('thread-plain', ['thread', '101', '--plain'], [b.detailBody([reply1, root, reply2, other])]);
add('thread-json', ['thread', '101', '--json'], [b.detailBody([reply1, root, reply2])]);
add('thread-empty', ['thread', '100', '--plain'], [b.detailBody([])]);
add('thread-all', ['thread', '101', '--all', '--plain'], [b.detailBody([reply1, other], 'c2'), b.detailBody([root, reply2])]);
add('thread-max-pages', ['thread', '101', '--max-pages', '1', '--plain'], [b.detailBody([reply1], 'c2')]);
add('thread-page-failure', ['thread', '101', '--all', '--json'], [b.detailBody([reply1], 'c2'), b.text('boom', 500)]);
add('thread-failure', ['thread', '101'], [b.json({ errors: [{ message: 'No status' }] })]);

// search / mentions
const s1 = b.tweet('1', 'first hit');
const s2 = b.tweet('2', 'second hit', { user: 'bob', name: 'Bob' });
add('search-plain', ['search', 'from:alice hello world', '--plain'], [b.searchBody([s1, s2], 'next'), b.searchBody([])]);
add('search-special-query', ['search', 'a+b & "c" #d é 🎉 *.~', '--plain'], [b.searchBody([s1])]);
add('search-empty', ['search', 'q', '--plain'], [b.searchBody([])]);
add('search-json', ['search', 'q', '--json', '-n', '1'], [b.searchBody([s1, s2])]);
add('search-count-25', ['search', 'q', '-n', '25', '--plain'], [b.searchBody([s1], 'c2'), b.searchBody([s2], 'c3'), b.searchBody([], 'c4')]);
add('search-all-json', ['search', 'q', '--all', '--json'], [b.searchBody([s1], 'c2'), b.searchBody([s2])]);
add('search-max-pages', ['search', 'q', '--all', '--max-pages', '1', '--json'], [b.searchBody([s1], 'c2')]);
add('search-cursor', ['search', 'q', '--cursor', 'zz', '--plain'], [b.searchBody([s1])]);
add('search-failure', ['search', 'q', '--plain'], [b.text('boom', 500)]);
add('search-graphql-error', ['search', 'q', '--plain'], [b.json({ errors: [{ message: 'nope' }] })]);
add('search-unspecified', ['search', 'q', '--plain'], [b.json({ errors: [{ message: 'Query: Unspecified' }] }), b.searchBody([s1])]);
add('search-bad-count', ['search', 'q', '-n', '0', '--plain']);
add('search-max-pages-without-all', ['search', 'q', '--max-pages', '2', '--plain']);
add('mentions-user', ['mentions', '--user', '@Alice', '--plain'], [b.searchBody([s1])]);
add('mentions-self', ['mentions', '--plain'], [b.settings(), b.searchBody([s1])]);
add('mentions-empty', ['mentions', '-u', 'bob', '--plain'], [b.searchBody([])]);
add('mentions-json', ['mentions', '-u', 'bob', '--json'], [b.searchBody([s1])]);
add('mentions-invalid', ['mentions', '--user', 'bad handle', '--plain']);
add('mentions-no-user', ['mentions', '--plain'], Array.from({ length: 6 }, () => b.text('denied', 401)));
add('mentions-failure', ['mentions', '-u', 'bob', '--plain'], [b.text('boom', 500)]);

// home
add('home-plain', ['home', '--plain'], [b.homeBody([s1, s2])]);
add('home-following-json', ['home', '--following', '--json'], [b.homeBody([s1])]);
add('home-empty', ['home', '--plain'], [b.homeBody([])]);
add('home-empty-following', ['home', '--following', '--plain'], [b.homeBody([])]);
add('home-paged', ['home', '-n', '3', '--plain'], [b.homeBody([s1], 'c2'), b.homeBody([s1, s2], 'c3'), b.homeBody([], 'c4')]);
add('home-bad-count', ['home', '-n', 'x', '--plain']);
add('home-failure', ['home', '--plain'], [b.text('boom', 500)]);

// bookmarks
const bm = b.tweet('101', 'bookmarked reply', { user: 'bob', conversationId: '100', replyTo: '100', createdAt: 'Mon Jan 01 09:05:00 +0000 2024' });
const chain = b.tweet('103', 'bob again', { user: 'bob', conversationId: '100', replyTo: '101', createdAt: 'Mon Jan 01 09:06:00 +0000 2024' });
const branch = b.tweet('104', 'side branch', { user: 'carol', conversationId: '100', replyTo: '100', createdAt: 'Mon Jan 01 09:07:00 +0000 2024' });
const conversation = [root, bm, chain, branch];
const bmRoot = b.tweet('300', 'bookmarked root', { createdAt: 'Mon Jan 01 08:00:00 +0000 2024' });
add('bookmarks-plain', ['bookmarks', '--plain'], [b.bookmarksBody([bm, bmRoot], 'cur'), b.bookmarksBody([])]);
add('bookmarks-json', ['bookmarks', '--json'], [b.bookmarksBody([bm])]);
add('bookmarks-empty', ['bookmarks', '--plain'], [b.bookmarksBody([])]);
add('bookmarks-folder-empty', ['bookmarks', '--folder-id', '123456', '--plain'], [b.folderBody([])]);
add('bookmarks-folder', ['bookmarks', '--folder-id', 'https://x.com/i/bookmarks/123456', '--plain'], [b.folderBody([bm])]);
add('bookmarks-folder-invalid', ['bookmarks', '--folder-id', 'abc', '--plain']);
add('bookmarks-all-json', ['bookmarks', '--all', '--json'], [b.bookmarksBody([bm], 'c2'), b.bookmarksBody([bmRoot])]);
add('bookmarks-max-pages-json', ['bookmarks', '--all', '--max-pages', '1', '--json'], [b.bookmarksBody([bm], 'c2')]);
add('bookmarks-full-chain', ['bookmarks', '--full-chain-only', '--plain'], [b.bookmarksBody([bm]), b.detailBody(conversation)]);
add('bookmarks-ancestor-branches', ['bookmarks', '--full-chain-only', '--include-ancestor-branches', '--plain'], [b.bookmarksBody([bm]), b.detailBody(conversation)]);
add('bookmarks-author-chain', ['bookmarks', '--author-chain', '--author-only', '--plain'], [b.bookmarksBody([bm]), b.detailBody(conversation)]);
add('bookmarks-author-only', ['bookmarks', '--author-only', '--plain'], [b.bookmarksBody([bm]), b.detailBody(conversation)]);
add('bookmarks-expand-root-only', ['bookmarks', '--expand-root-only', '--plain'], [b.bookmarksBody([bm, bmRoot]), b.detailBody([bmRoot])]);
add('bookmarks-include-parent', ['bookmarks', '--include-parent', '--plain'], [b.bookmarksBody([bm]), b.tweetResultBody(root)]);
add('bookmarks-thread-meta', ['bookmarks', '--thread-meta', '--json'], [b.bookmarksBody([bm]), b.detailBody(conversation)]);
add('bookmarks-thread-meta-failure', ['bookmarks', '--thread-meta', '--json'], [b.bookmarksBody([bm]), b.text('boom', 500)]);
add('bookmarks-sort', ['bookmarks', '--sort-chronological', '--plain'], [b.bookmarksBody([chain, bm, bmRoot])]);
add('bookmarks-branches-warning', ['bookmarks', '--include-ancestor-branches', '--plain'], [b.bookmarksBody([bm])]);
add('bookmarks-failure', ['bookmarks', '--plain'], [b.text('boom', 500)]);
add('bookmarks-bad-count', ['bookmarks', '-n', '-5', '--plain']);

// unbookmark
add('unbookmark-ok', ['unbookmark', '123', 'https://x.com/a/status/456', '--plain'], [b.json({ data: {} }), b.json({ data: {} })]);
add('unbookmark-partial', ['unbookmark', '123', '456', '--plain'], [b.text('boom', 500), b.json({ data: {} })]);
add('unbookmark-errors', ['unbookmark', '123'], [b.json({ errors: [{ message: 'nope' }] })]);

// follow / unfollow
add('follow-username', ['follow', '@bob', '--plain'], [b.userLookup('55', 'bob', 'Bob'), b.settings(), b.json({ id_str: '55', screen_name: 'bob' })]);
add(
  'follow-id',
  ['follow', '12345', '--plain'],
  [...Array.from({ length: 3 }, () => b.json({ data: {} })), b.text('no', 401), b.text('no', 401), b.settings(), b.json({ id_str: '12345' })],
);
add('follow-blocked', ['follow', 'bob', '--plain'], [b.userLookup('55', 'bob', 'Bob'), b.settings(), b.json({ errors: [{ code: 162, message: 'blocked' }] }, 403), b.json({ errors: [{ message: 'gql nope' }] }), b.json({ errors: [{ message: 'gql nope' }] })]);
add('follow-already', ['follow', 'bob', '--plain'], [b.userLookup('55', 'bob', 'Bob'), b.settings(), b.json({ errors: [{ code: 160, message: 'already' }] }, 403)]);
add(
  'follow-graphql-fallback',
  ['follow', 'bob', '--plain'],
  [
    b.userLookup('55', 'bob', 'Bob'),
    b.settings(),
    b.text('x', 500),
    b.text('y', 500),
    b.json({ data: { user: { result: { rest_id: '55', legacy: { screen_name: 'bobby' } } } } }),
  ],
);
add('unfollow-username', ['unfollow', 'bob', '--plain'], [b.userLookup('55', 'bob', 'Bob'), b.settings(), b.json({ id_str: '55', screen_name: 'bob' })]);
add('follow-invalid', ['follow', 'bad name!', '--plain']);

// following / followers / likes
const u1 = b.userEntry('1', 'u_one', { description: 'd'.repeat(150), blue: true });
const u2 = b.userEntry('2', 'u_two', { followers: 0 });
add('following-plain', ['following', '--plain'], [b.settings(), b.usersBody([u1, u2], 'cur2')]);
add('following-default', ['following', '--user', '42'], [b.usersBody([u1, u2])]);
add('following-json', ['following', '--user', '42', '--json'], [b.usersBody([u1, u2], 'cur2')]);
add('following-cursor-json', ['following', '--user', '42', '--cursor', 'a', '--json'], [b.usersBody([u1])]);
add('following-empty', ['following', '--user', '42', '--plain'], [b.usersBody([])]);
add('following-all', ['following', '--user', '42', '--all', '--plain'], [b.usersBody([u1], 'c2'), b.usersBody([u2])]);
add('following-all-max', ['following', '--user', '42', '--all', '--max-pages', '1', '--plain'], [b.usersBody([u1], 'c2')]);
add('following-all-json', ['following', '--user', '42', '--all', '--max-pages', '1', '--json'], [b.usersBody([u1], 'c2')]);
add('following-all-failure', ['following', '--user', '42', '--all', '--plain'], [b.usersBody([u1], 'c2'), b.text('boom', 500)]);
add('following-max-without-all', ['following', '--max-pages', '2', '--plain']);
add('following-bad-max', ['following', '--all', '--max-pages', '0', '--plain']);
add('following-failure', ['following', '--user', '42', '--plain'], [b.text('boom', 500)]);
add(
  'following-rest-fallback',
  ['following', '--user', '42', '--plain'],
  [
    b.notFound(),
    b.notFound(),
    b.text('<html></html>'),
    b.notFound(),
    b.notFound(),
    b.notFound(),
    b.notFound(),
    b.notFound(),
    b.restUsers([{ id_str: '9', screen_name: 'rest', followers_count: 1000 }], '77'),
  ],
);
add('followers-plain', ['followers', '--user', '42', '--plain', '-n', '5'], [b.usersBody([u1], 'n')]);
add('followers-no-user', ['followers', '--plain'], Array.from({ length: 6 }, () => b.text('denied', 401)));
add('likes-plain', ['likes', '--plain'], [b.settings(), b.userTimelineBody([s1])]);
add('likes-empty', ['likes', '--plain'], [b.settings(), b.userTimelineBody([])]);
add('likes-all-json', ['likes', '--all', '--json'], [b.settings(), b.userTimelineBody([s1], 'c2'), b.userTimelineBody([s2])]);
add('likes-bad-max', ['likes', '--max-pages', '2', '--plain']);
add('likes-bad-count', ['likes', '-n', '0', '--plain']);
add('likes-failure', ['likes', '--plain'], [b.settings(), b.text('boom', 500)]);

// whoami / check / about
add('whoami-plain', ['whoami', '--plain'], [b.settings()]);
add('whoami-default', ['whoami'], [b.settings()]);
add('whoami-verify-fallback', ['whoami', '--plain'], [b.text('no', 401), b.json({ user: { id_str: '7', screen_name: 'x', name: '' } })]);
add(
  'whoami-settings-page',
  ['whoami', '--plain'],
  [b.text('no', 401), b.text('no', 401), b.text('no', 401), b.text('no', 401), b.text('{"screen_name":"html","user_id":"9","name":"H \\"q\\""}')],
);
add('whoami-failure', ['whoami', '--plain'], Array.from({ length: 6 }, () => b.text('denied', 401)));
add('whoami-flags', ['whoami', '--plain', '--auth-token', 'aaaaaaaaaaaaaaaa', '--ct0', 'bbbbbbbbbbbbbbbb'], [b.settings()], { noCreds: true });
add('check-env', ['check', '--plain'], []);
add('check-default', ['check'], []);
add('check-flags', ['check', '--plain', '--auth-token', 'abcdefghijklmnop', '--ct0', 'qrstuvwxyz012345'], [], { noCreds: true });
add('check-alt-env', ['check', '--no-emoji'], [], { noCreds: true, env: { TWITTER_AUTH_TOKEN: 'short', TWITTER_CT0: 'tok' } });
const aboutBody = b.json({
  data: {
    user_result_by_screen_name: {
      result: {
        about_profile: {
          account_based_in: 'Australia',
          source: 'Australia App Store',
          created_country_accurate: true,
          location_accurate: false,
          learn_more_url: 'https://help.x.com/about',
        },
      },
    },
  },
});
add('about-plain', ['about', '@bob', '--plain'], [aboutBody]);
add('about-default', ['about', 'bob'], [aboutBody]);
add('about-json', ['about', 'bob', '--json'], [aboutBody]);
add('about-missing', ['about', 'bob', '--plain'], [b.json({ data: {} })]);
add('about-invalid', ['about', 'bad handle', '--plain']);
add('about-failure', ['about', 'bob', '--plain'], [b.text('boom', 500)]);

// lists / list-timeline
const lists = [
  b.listEntry('1', 'Friends', { description: 'd'.repeat(120), members: 12345, mode: 'Private' }),
  b.listEntry('2', 'Open', { owner: false }),
];
add('lists-plain', ['lists', '--plain'], [b.settings(), b.listsBody(lists)]);
add('lists-default', ['lists'], [b.settings(), b.listsBody(lists)]);
add('lists-tty', ['lists'], [b.settings(), b.listsBody(lists)], { tty: true });
add('lists-json', ['lists', '--member-of', '--json'], [b.settings(), b.listsBody(lists)]);
add('lists-empty', ['lists', '--plain'], [b.settings(), b.listsBody([])]);
add('lists-member-empty', ['lists', '--member-of', '--plain'], [b.settings(), b.listsBody([])]);
add('lists-failure', ['lists', '--plain'], [b.settings(), b.text('boom', 500)]);
add('list-timeline-plain', ['list-timeline', 'https://x.com/i/lists/1234567', '--plain'], [b.listTimelineBody([s1], 'c2'), b.listTimelineBody([])]);
add('list-timeline-json', ['list-timeline', '1234567', '--json', '-n', '1'], [b.listTimelineBody([s1, s2], 'c2')]);
add('list-timeline-all', ['list-timeline', '1234567', '--all', '--json'], [b.listTimelineBody([s1], 'c2'), b.listTimelineBody([s2])]);
add('list-timeline-max-pages', ['list-timeline', '1234567', '--max-pages', '1', '--plain'], [b.listTimelineBody([s1], 'c2')]);
add('list-timeline-empty', ['list-timeline', '1234567', '--plain'], [b.listTimelineBody([])]);
add('list-timeline-invalid', ['list-timeline', 'abc', '--plain']);
add('list-timeline-bad-count', ['list-timeline', '1234567', '-n', '0', '--plain']);
add('list-timeline-failure', ['list-timeline', '1234567', '--plain'], [b.text('boom', 500)]);

// user-tweets
const lookup = b.userLookup('55', 'bob', 'Bob B');
add('user-tweets-plain', ['user-tweets', '@bob', '--plain'], [lookup, b.userTimelineBody([s1, s2])]);
add('user-tweets-json', ['user-tweets', 'bob', '--json', '-n', '1'], [lookup, b.userTimelineBody([s1, s2], 'c2')]);
add('user-tweets-paged', ['user-tweets', 'bob', '-n', '30', '--plain'], [lookup, b.userTimelineBody([s1], 'c2'), b.userTimelineBody([s2])]);
add('user-tweets-max-pages', ['user-tweets', 'bob', '--max-pages', '1', '--json'], [lookup, b.userTimelineBody([s1], 'c2')]);
add('user-tweets-hint', ['user-tweets', 'bob', '-n', '1', '--plain'], [lookup, b.userTimelineBody([s1, s2], 'c2')]);
add('user-tweets-empty', ['user-tweets', 'bob', '--plain'], [lookup, b.userTimelineBody([])]);
add(
  'user-tweets-not-found',
  ['user-tweets', 'bob', '--plain'],
  [...Array.from({ length: 3 }, () => b.json({ data: {} })), b.text('no', 404), b.text('no', 404)],
);
add('user-tweets-failure', ['user-tweets', 'bob', '--plain'], [lookup, b.text('boom', 500)]);
add('user-tweets-bad-count', ['user-tweets', 'bob', '-n', '500', '--plain']);
add('user-tweets-bad-pages', ['user-tweets', 'bob', '--max-pages', '11', '--plain']);
add('user-tweets-bad-handle', ['user-tweets', 'bad handle', '--plain']);
add('user-tweets-bad-delay', ['user-tweets', 'bob', '--delay', 'x', '--plain']);

// news / trending
const n1 = { name: 'A big story happened in the world today', social_context: { text: '2 hours ago · News · 1.5K posts' }, trend_url: { url: 'twitter://trending/1' } };
const n2 = { name: '#Tag', trend_metadata: { domain_context: 'Sports · Trending', meta_description: '2.3M posts', url: { url: 'twitter://trending/2' } }, description: 'desc' };
const n3 = { title: 'Another', social_context: { text: 'Entertainment' }, is_ai_trend: true };
const tabs = () => [b.newsBody([b.newsItem('e1', n1), b.newsModule('m1', [n2, n3])]), b.newsBody([]), b.newsBody([]), b.newsBody([])];
add('news-plain', ['news', '--plain'], tabs());
add('news-default', ['news'], tabs());
add('news-tty', ['news'], tabs(), { tty: true });
add('news-json', ['trending', '--json'], tabs());
add('news-json-full', ['news', '--json-full', '-n', '2'], tabs());
add('news-ai-only', ['news', '--ai-only', '--plain'], tabs());
add('news-one-tab', ['news', '--sports', '--trending-only', '--plain'], [tabs()[0], b.newsBody([])]);
add('news-with-tweets', ['news', '--with-tweets', '-n', '1', '--tweets-per-item', '2', '--plain'], [tabs()[0], b.searchBody([s1, b.tweet('3', 'y'.repeat(130))])]);
add('news-empty', ['news', '--for-you', '--plain'], [b.newsBody([])]);
add('news-tab-failure', ['news', '--plain', '-n', '1'], [b.text('boom', 500), tabs()[0]]);
add('news-bad-count', ['news', '-n', '0', '--plain']);
add('news-bad-tweets', ['news', '--tweets-per-item', 'x', '--plain']);

// tweet / reply
const created = (id = '999') => b.json({ data: { create_tweet: { tweet_results: { result: { rest_id: id } } } } });
add('tweet-ok', ['tweet', 'hello "there" 🎉', '--plain'], [b.settings(), created()]);
add('tweet-default', ['tweet', 'hi'], [b.settings(), created()]);
add('tweet-tty', ['tweet', 'hi'], [b.settings(), created()], { tty: true });
add('tweet-errors', ['tweet', 'hi', '--plain'], [b.settings(), b.json({ errors: [{ message: 'Dup', code: 187 }, { message: 'other' }] })]);
add('tweet-226', ['tweet', 'hi', '--plain'], [b.settings(), b.json({ errors: [{ message: 'automated', code: 226 }] }), b.json({ id_str: '777' })]);
add('tweet-226-fail', ['tweet', 'hi', '--plain'], [b.settings(), b.json({ errors: [{ message: 'automated', code: 226 }] }), b.text('no', 403)]);
add('tweet-http', ['tweet', 'hi', '--plain'], [b.settings(), b.text('boom', 500)]);
add('tweet-no-id', ['tweet', 'hi', '--plain'], [b.settings(), b.json({ data: {} })]);
add('tweet-no-current-user', ['tweet', 'hi', '--plain'], [...Array.from({ length: 6 }, () => b.text('denied', 401)), created()]);
add('reply-ok', ['reply', 'https://x.com/a/status/456', 'yo', '--plain'], [b.settings(), created()]);
add('reply-fail', ['reply', '456', 'yo'], [b.settings(), b.text('boom', 500)]);
add('reply-226', ['reply', '456', 'yo', '--plain'], [b.settings(), b.json({ errors: [{ message: 'automated', code: 226 }] }), b.json({ id: 778 })]);
const mediaOk = (id) => [b.json({ media_id_string: id }), b.text(''), b.json({})];
add(
  'tweet-media',
  ['tweet', 'pics', '--media', '{CWD}/a.png', '--alt', 'an alt', '--media', '{CWD}/b.jpg', '--plain'],
  [...mediaOk('11'), b.json({}), ...mediaOk('12'), b.settings(), created()],
  { files: { 'a.png': 'PNGDATA', 'b.jpg': 'JPGDATA' } },
);
add(
  'tweet-media-video',
  ['tweet', 'vid', '--media', '{CWD}/a.mp4', '--alt', 'ignored', '--plain'],
  [
    b.json({ media_id: 13 }),
    b.text(''),
    b.json({ processing_info: { state: 'pending', check_after_secs: 1 } }),
    b.json({ processing_info: { state: 'in_progress', check_after_secs: 1 } }),
    b.json({ processing_info: { state: 'succeeded' } }),
    b.settings(),
    created(),
  ],
  { files: { 'a.mp4': 'MP4DATA' } },
);
add(
  'tweet-media-processing-failed',
  ['tweet', 'vid', '--media', '{CWD}/a.gif', '--plain'],
  [b.json({ media_id_string: '14' }), b.text(''), b.json({ processing_info: { state: 'failed', error: { name: 'InvalidMedia' } } })],
  { files: { 'a.gif': 'GIFDATA' } },
);
add('tweet-media-init-fail', ['tweet', 'x', '--media', '{CWD}/a.webp', '--plain'], [b.text('too big', 413)], { files: { 'a.webp': 'W' } });
add('tweet-media-unsupported', ['tweet', 'x', '--media', '{CWD}/a.txt', '--plain'], [], { files: { 'a.txt': 'T' } });
add('tweet-media-too-many', ['tweet', 'x', ...Array.from({ length: 5 }, () => ['--media', '{CWD}/a.png']).flat(), '--plain'], [], { files: { 'a.png': 'P' } });
add('tweet-media-two-videos', ['tweet', 'x', '--media', '{CWD}/a.mp4', '--media', '{CWD}/a.mov', '--plain'], [], { files: { 'a.mp4': 'P', 'a.mov': 'Q' } });
add('tweet-media-mixed', ['tweet', 'x', '--media', '{CWD}/a.mp4', '--media', '{CWD}/a.png', '--plain'], [], { files: { 'a.mp4': 'P', 'a.png': 'Q' } });
add('reply-media', ['reply', '5', 'x', '--media', '{CWD}/a.png', '--plain'], [...mediaOk('15'), b.settings(), created()], { files: { 'a.png': 'P' } });

// query-ids
add('query-ids-none', ['query-ids', '--plain'], []);
add('query-ids-none-json', ['query-ids', '--json'], []);

// config
add('config-quote-depth', ['read', '123', '--json'], [b.tweetResultBody(richTweet)], { files: { '.birdrc.json5': '{ quoteDepth: 0 }' } });
add('config-invalid', ['check', '--plain'], [], { files: { '.birdrc.json5': '{ nope' } });
add('config-global', ['check', '--plain'], [], { files: { '~/.config/bird/config.json5': '{ cookieSource: "bogus" }' } });

// argument errors and help
add('err-no-command', ['--plain']);
add('err-unknown-command', ['nope']);
add('err-unknown-option', ['read', '123', '--bogus']);
add('err-missing-arg', ['read']);
add('err-excess-args', ['whoami', 'x']);
add('err-cookie-source', ['read', '1', '--cookie-source', 'netscape']);
add('help-unknown', ['help', 'nope', '--plain']);
add('help-read', ['help', 'read']);
add('version', ['--version']);
add('bare', []);
