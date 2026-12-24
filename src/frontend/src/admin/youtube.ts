import type { Spot } from "../api";

type Appearance = Spot["appearances"][number];

// The limit of the column in the database.
const maxTimestamp = 2 ** 31 - 1;

/** Reads the video and the start time, such as 89, 89s or 1h2m3s, of a YouTube link. */
export function parseYouTubeUrl(text: string): Appearance | null {
  let url: URL;
  try {
    url = new URL(text.trim());
  } catch {
    return null;
  }
  const host = url.hostname.replace(/^(www|m)\./, "");
  const path = url.pathname.split("/");
  let youtubeId: string | null = null;
  if (host === "youtu.be") youtubeId = path[1];
  else if (host === "youtube.com") {
    youtubeId = ["live", "shorts", "embed"].includes(path[1]) ? path[2] : url.searchParams.get("v");
  }
  if (!youtubeId || !/^[\w-]{11}$/.test(youtubeId)) return null;

  const time = url.searchParams.get("t") ?? url.searchParams.get("start") ?? "0";
  const match = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/.exec(time);
  if (!match) return null;
  const [hours, minutes, seconds] = match.slice(1).map((part) => Number(part ?? 0));
  const timestamp = hours * 3600 + minutes * 60 + seconds;
  return timestamp <= maxTimestamp ? { youtubeId, timestamp } : null;
}

export function formatYouTubeUrl({ youtubeId, timestamp }: Appearance): string {
  return `https://youtu.be/${youtubeId}?t=${timestamp}`;
}
