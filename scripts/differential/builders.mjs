// GraphQL/REST reply builders shared by the differential cases.

export const json = (body, status = 200, headers) => ({
  status,
  body: typeof body === 'string' ? body : JSON.stringify(body),
  ...(headers ? { headers } : {}),
});
export const text = (body, status = 200, headers) => ({ status, body, ...(headers ? { headers } : {}) });
export const notFound = () => ({ status: 404, body: 'not found' });
export const netError = (message) => ({ error: message });

export function tweet(id, textValue, options = {}) {
  const {
    user = 'alice',
    name = 'Alice',
    userId = '100',
    createdAt = 'Mon Jan 01 10:00:00 +0000 2024',
    conversationId = id,
    replyTo,
    likes = 5,
    retweets = 2,
    replies = 1,
    media,
    quoted,
    article,
    note,
  } = options;
  return {
    __typename: 'Tweet',
    rest_id: id,
    core: { user_results: { result: { rest_id: userId, legacy: { screen_name: user, name } } } },
    legacy: {
      full_text: textValue,
      created_at: createdAt,
      conversation_id_str: conversationId,
      ...(replyTo ? { in_reply_to_status_id_str: replyTo } : {}),
      favorite_count: likes,
      retweet_count: retweets,
      reply_count: replies,
      ...(media ? { extended_entities: { media } } : {}),
    },
    ...(quoted ? { quoted_status_result: { result: quoted } } : {}),
    ...(article ? { article } : {}),
    ...(note ? { note_tweet: { note_tweet_results: { result: { text: note } } } } : {}),
  };
}

export const photo = {
  type: 'photo',
  media_url_https: 'https://pbs.twimg.com/media/p.jpg',
  sizes: { large: { w: 1200, h: 800 }, small: { w: 340, h: 226 } },
};
export const video = {
  type: 'video',
  media_url_https: 'https://pbs.twimg.com/media/v.jpg',
  sizes: { medium: { w: 600, h: 400 } },
  video_info: {
    duration_millis: 12500,
    variants: [
      { content_type: 'application/x-mpegURL', url: 'https://video.twimg.com/v.m3u8' },
      { content_type: 'video/mp4', bitrate: 256000, url: 'https://video.twimg.com/low.mp4' },
      { content_type: 'video/mp4', bitrate: 2176000, url: 'https://video.twimg.com/high.mp4' },
    ],
  },
};
export const gif = {
  type: 'animated_gif',
  media_url_https: 'https://pbs.twimg.com/tweet_video_thumb/g.jpg',
  video_info: { variants: [{ content_type: 'video/mp4', url: 'https://video.twimg.com/g.mp4' }] },
};

export const tweetEntry = (result) => ({
  entryId: `tweet-${result.rest_id}`,
  content: { itemContent: { itemType: 'TimelineTweet', tweet_results: { result } } },
});
export const cursorEntry = (value, type = 'Bottom') => ({
  entryId: `cursor-${type.toLowerCase()}-${value}`,
  content: { entryType: 'TimelineTimelineCursor', cursorType: type, value },
});
export const instructions = (entries) => [{ type: 'TimelineAddEntries', entries }];

export const tweetResultBody = (result) => json({ data: { tweetResult: { result } } });
export const detailBody = (results, cursor) =>
  json({
    data: {
      threaded_conversation_with_injections_v2: {
        instructions: instructions([...results.map(tweetEntry), ...(cursor ? [cursorEntry(cursor)] : [])]),
      },
    },
  });
const entriesWith = (results, cursor) => [...results.map(tweetEntry), ...(cursor ? [cursorEntry(cursor)] : [])];
export const searchBody = (results, cursor) =>
  json({
    data: { search_by_raw_query: { search_timeline: { timeline: { instructions: instructions(entriesWith(results, cursor)) } } } },
  });
export const homeBody = (results, cursor) =>
  json({ data: { home: { home_timeline_urt: { instructions: instructions(entriesWith(results, cursor)) } } } });
export const bookmarksBody = (results, cursor) =>
  json({ data: { bookmark_timeline_v2: { timeline: { instructions: instructions(entriesWith(results, cursor)) } } } });
export const folderBody = (results, cursor) =>
  json({ data: { bookmark_collection_timeline: { timeline: { instructions: instructions(entriesWith(results, cursor)) } } } });
export const userTimelineBody = (results, cursor) =>
  json({ data: { user: { result: { timeline: { timeline: { instructions: instructions(entriesWith(results, cursor)) } } } } } });
export const listTimelineBody = (results, cursor) =>
  json({ data: { list: { tweets_timeline: { timeline: { instructions: instructions(entriesWith(results, cursor)) } } } } });

export const userEntry = (id, username, options = {}) => ({
  entryId: `user-${id}`,
  content: {
    itemContent: {
      itemType: 'TimelineUser',
      user_results: {
        result: {
          __typename: 'User',
          rest_id: id,
          is_blue_verified: options.blue ?? false,
          legacy: {
            screen_name: username,
            name: options.name ?? username.toUpperCase(),
            description: options.description ?? '',
            followers_count: options.followers ?? 1234567,
            friends_count: 5,
            profile_image_url_https: 'https://pbs.twimg.com/profile/x.jpg',
            created_at: 'Mon Jan 01 10:00:00 +0000 2018',
          },
        },
      },
    },
  },
});
export const usersBody = (entries, cursor) =>
  json({
    data: {
      user: { result: { timeline: { timeline: { instructions: instructions([...entries, ...(cursor ? [cursorEntry(cursor)] : [])]) } } } },
    },
  });

export const restUsers = (users, nextCursor = '0') => json({ users, next_cursor_str: nextCursor });

export const settings = (username = 'me', userId = '42') =>
  json({ screen_name: username, user_id: userId, name: 'My Name' });

export const userLookup = (id, username, name) =>
  json({
    data: {
      user: {
        result: { __typename: 'User', rest_id: id, legacy: { screen_name: username, name }, core: { screen_name: username, name } },
      },
    },
  });

export const listEntry = (id, name, options = {}) => ({
  entryId: `list-${id}`,
  content: {
    itemContent: {
      list: {
        id_str: id,
        name,
        description: options.description,
        member_count: options.members,
        subscriber_count: 4,
        mode: options.mode ?? 'Public',
        created_at: 1700000000000,
        ...(options.owner === false
          ? {}
          : { user_results: { result: { rest_id: '42', legacy: { screen_name: 'owner', name: 'Owner' } } } }),
      },
    },
  },
});
export const listsBody = (entries) =>
  json({ data: { user: { result: { timeline: { timeline: { instructions: instructions(entries) } } } } } });

export const newsItem = (entryId, content) => ({ entryId, content: { itemContent: content } });
export const newsModule = (entryId, contents) => ({
  entryId,
  content: { items: contents.map((c) => ({ item: { itemContent: c } })) },
});
export const newsBody = (entries) => json({ data: { timeline: { timeline: { instructions: instructions(entries) } } } });
