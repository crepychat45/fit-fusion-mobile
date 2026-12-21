/** Only supported video destinations; never replace a failed demo with an unrelated film. */
export function youtubeVideoId(value: string): string | null {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:') return null;
    const host = url.hostname.toLowerCase();
    let id: string | null = null;
    if (host === 'youtu.be') id = url.pathname.slice(1);
    else if (['youtube.com', 'www.youtube.com', 'youtube-nocookie.com', 'www.youtube-nocookie.com'].includes(host)) {
      id = url.pathname.startsWith('/embed/') ? url.pathname.split('/')[2] : url.searchParams.get('v');
    }
    return id && /^[\w-]{11}$/.test(id) ? id : null;
  } catch { return null; }
}
export function youtubeEmbedUrl(value: string, autoPlay: boolean, loop: boolean): string | null {
  const id = youtubeVideoId(value);
  if (!id) return null;
  const params = new URLSearchParams({ playsinline: '1', rel: '0', autoplay: autoPlay ? '1' : '0', mute: autoPlay ? '1' : '0' });
  if (loop) { params.set('loop', '1'); params.set('playlist', id); }
  return `https://www.youtube-nocookie.com/embed/${id}?${params}`;
}
export function safeVideoUrl(value: string): string | null {
  try {
    const url = new URL(value, 'https://fitxfusion.lovable.app');
    return url.protocol === 'https:' || (value.startsWith('/') && !value.startsWith('//')) ? value : null;
  } catch { return null; }
}
export function playbackFailure(error: unknown): string {
  const name = error instanceof Error ? error.name : '';
  if (name === 'NotAllowedError') return 'Your browser paused playback. Press Play video to start it yourself, or open the video in a new tab.';
  if (name === 'AbortError') return 'Playback was interrupted. Press Play video to try again.';
  return 'This video could not play. Check your connection, retry, or open the original video.';
}
