interface TwitterApiTweet {
  id: string;
  likeCount: number;
  retweetCount: number;
  replyCount: number;
  quoteCount: number;
  viewCount: number;
  bookmarkCount: number;
  media?: { media_url_https?: string; type?: string }[];
  extendedEntities?: { media?: { media_url_https?: string; type?: string }[] };
}

export function engagementReader() {
  const key = process.env.BLIPBIRD_API_KEY?.trim();
  if (key) return { host: "api.blipbird.com", key };

  const legacy = process.env.TWITTER_API_KEY?.trim();
  return legacy ? { host: "api.twitterapi.io", key: legacy } : null;
}

export async function fetchEngagementBatch(ids: string[]): Promise<Map<string, TwitterApiTweet>> {
  const reader = engagementReader();
  if (!reader) throw new Error("No engagement API key configured");
  const response = await fetch(
    `https://${reader.host}/twitter/tweets?tweet_ids=${ids.join(",")}`,
    { headers: { "X-API-Key": reader.key }, redirect: "error" }
  );
  if (!response.ok) throw new Error(`${reader.host} responded ${response.status}`);

  const data = await response.json();
  if (data?.status === "error" || !Array.isArray(data?.tweets)) {
    throw new Error("Invalid engagement response");
  }
  const tweets = new Map<string, TwitterApiTweet>();
  for (const tweet of data.tweets) tweets.set(tweet.id, tweet);
  return tweets;
}
