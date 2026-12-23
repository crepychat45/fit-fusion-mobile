import { describe, it, expect } from 'vitest';
import { youtubeVideoId, youtubeEmbedUrl, safeVideoUrl, playbackFailure, youtubePlaybackError } from './video-source';
describe('video destinations', () => {
  it('recognizes embed, watch and short YouTube links', () => {
    for (const url of ['https://www.youtube-nocookie.com/embed/IODxDxX7oi4?autoplay=1', 'https://www.youtube.com/watch?v=IODxDxX7oi4', 'https://youtu.be/IODxDxX7oi4']) expect(youtubeVideoId(url)).toBe('IODxDxX7oi4');
  });
  it('rejects deceptive hosts and malformed ids', () => {
    for (const url of ['https://youtube.com.attacker.test/embed/IODxDxX7oi4', 'javascript:alert(1)', 'https://youtu.be/bad', 'http://youtu.be/IODxDxX7oi4']) expect(youtubeVideoId(url)).toBeNull();
  });
  it('respects explicit playback rather than inherited autoplay flags', () => {
    expect(youtubeEmbedUrl('https://youtu.be/IODxDxX7oi4?autoplay=1', false, false)).toContain('autoplay=0');
    expect(youtubeEmbedUrl('https://youtu.be/IODxDxX7oi4', true, true)).toContain('playlist=IODxDxX7oi4');
  });
  it('rejects executable and insecure media', () => {
    for (const value of ['javascript:alert(1)', 'data:text/html,hi', 'http://example.com/video.mp4']) expect(safeVideoUrl(value)).toBeNull();
    expect(safeVideoUrl('/media/demo.mp4')).toBe('/media/demo.mp4');
  });
  it('rejects empty and protocol-relative sources instead of loading the app as a video', () => {
    for (const value of ['', '   ', '//example.com/clip.mp4', '/\\evil.test/video.mp4']) expect(safeVideoUrl(value)).toBeNull();
  });
  it('passes only a validated parent origin for the YouTube player', () => {
    const url = youtubeEmbedUrl('https://youtu.be/IODxDxX7oi4', false, false, 'https://fitxfusion.lovable.app/workouts')!;
    expect(new URL(url).searchParams.get('origin')).toBe('https://fitxfusion.lovable.app');
    expect(new URL(url).searchParams.get('enablejsapi')).toBe('1');
    expect(youtubeEmbedUrl('https://youtu.be/IODxDxX7oi4', false, false, 'javascript:alert(1)')).not.toContain('origin=');
  });
  it('recognizes actual provider restrictions without pretending to unblock them', () => {
    expect(youtubePlaybackError(100)).toContain('removed');
    expect(youtubePlaybackError(150)).toContain('owner');
    expect(youtubePlaybackError(153)).toContain('verify');
    expect(youtubePlaybackError('153')).toBeNull();
  });
  it('distinguishes browser policy from source failures', () => {
    const error = new Error(); error.name = 'NotAllowedError';
    expect(playbackFailure(error)).toContain('browser paused');
    expect(playbackFailure(new Error())).toContain('could not play');
  });
});
