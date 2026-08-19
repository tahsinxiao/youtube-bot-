import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

interface YouTubeChannelResponse {
  items?: Array<{
    id: string;
    snippet: { title: string; customUrl?: string; thumbnails?: { high?: { url: string }; default?: { url: string } } };
    statistics: { subscriberCount?: string; viewCount?: string; videoCount?: string };
    contentDetails?: { relatedPlaylists?: { uploads?: string } };
  }>;
  error?: { message?: string };
}

interface PlaylistResponse {
  items?: Array<{ contentDetails?: { videoId?: string }; snippet?: { resourceId?: { videoId?: string } } }>;
}

interface VideosResponse {
  items?: Array<{
    id: string;
    snippet: { title: string; publishedAt: string; thumbnails?: { medium?: { url: string } } };
    statistics?: { viewCount?: string; likeCount?: string; commentCount?: string };
    contentDetails?: { duration?: string };
  }>;
}

function numberValue(value?: string) {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

export async function GET(request: Request) {
  const apiKey = process.env.YOUTUBE_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "Live channel sync is not configured. Add YOUTUBE_API_KEY in Vercel to enable it." },
      { status: 503 },
    );
  }

  const channelId = new URL(request.url).searchParams.get("id")?.trim() ?? "";
  if (!/^UC[a-zA-Z0-9_-]{22}$/.test(channelId)) {
    return NextResponse.json(
      { error: "Enter a valid 24-character YouTube channel ID beginning with UC." },
      { status: 400 },
    );
  }

  try {
    const channelUrl = new URL("https://www.googleapis.com/youtube/v3/channels");
    channelUrl.search = new URLSearchParams({
      part: "snippet,statistics,contentDetails",
      id: channelId,
      key: apiKey,
    }).toString();

    const channelResponse = await fetch(channelUrl, { next: { revalidate: 300 } });
    const channelPayload = (await channelResponse.json()) as YouTubeChannelResponse;
    if (!channelResponse.ok) {
      throw new Error(channelPayload.error?.message || "YouTube API request failed.");
    }
    const item = channelPayload.items?.[0];
    if (!item) return NextResponse.json({ error: "Channel not found." }, { status: 404 });

    const uploadsPlaylistId = item.contentDetails?.relatedPlaylists?.uploads;
    let videos: Array<{
      id: string;
      title: string;
      publishedAt: string;
      views: number;
      likes: number;
      comments: number;
      duration?: string;
      status: "Published";
      score: number;
      thumbnail?: string;
    }> = [];

    if (uploadsPlaylistId) {
      const playlistUrl = new URL("https://www.googleapis.com/youtube/v3/playlistItems");
      playlistUrl.search = new URLSearchParams({
        part: "snippet,contentDetails",
        playlistId: uploadsPlaylistId,
        maxResults: "8",
        key: apiKey,
      }).toString();
      const playlistResponse = await fetch(playlistUrl, { next: { revalidate: 300 } });
      if (playlistResponse.ok) {
        const playlist = (await playlistResponse.json()) as PlaylistResponse;
        const ids = playlist.items
          ?.map((video) => video.contentDetails?.videoId || video.snippet?.resourceId?.videoId)
          .filter((id): id is string => Boolean(id)) ?? [];
        if (ids.length) {
          const videosUrl = new URL("https://www.googleapis.com/youtube/v3/videos");
          videosUrl.search = new URLSearchParams({
            part: "snippet,statistics,contentDetails",
            id: ids.join(","),
            key: apiKey,
          }).toString();
          const videosResponse = await fetch(videosUrl, { next: { revalidate: 300 } });
          if (videosResponse.ok) {
            const payload = (await videosResponse.json()) as VideosResponse;
            videos = (payload.items ?? []).map((video) => {
              const views = numberValue(video.statistics?.viewCount);
              const likes = numberValue(video.statistics?.likeCount);
              const comments = numberValue(video.statistics?.commentCount);
              const score = views ? Math.min(99, Math.round(55 + (likes / views) * 500 + (comments / views) * 350)) : 55;
              return {
                id: video.id,
                title: video.snippet.title,
                publishedAt: video.snippet.publishedAt,
                views,
                likes,
                comments,
                duration: video.contentDetails?.duration,
                status: "Published" as const,
                score,
                thumbnail: video.snippet.thumbnails?.medium?.url,
              };
            });
          }
        }
      }
    }

    return NextResponse.json({
      channel: {
        id: item.id,
        title: item.snippet.title,
        handle: item.snippet.customUrl || item.id,
        thumbnail: item.snippet.thumbnails?.high?.url || item.snippet.thumbnails?.default?.url,
        subscribers: numberValue(item.statistics.subscriberCount),
        views: numberValue(item.statistics.viewCount),
        videos: numberValue(item.statistics.videoCount),
        uploadsPlaylistId,
        fetchedAt: new Date().toISOString(),
        isDemo: false,
      },
      videos,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Could not sync this channel." },
      { status: 502 },
    );
  }
}
