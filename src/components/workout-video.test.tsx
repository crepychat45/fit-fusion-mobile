import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, it, expect, vi } from 'vitest';
import { WorkoutVideo } from './workout-video';
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
describe('video playback recovery', () => {
  it('keeps a rejected native play paused and lets the user recover without a substitute film', async () => {
    const el = document.createElement('div'); document.body.append(el); const root = createRoot(el);
    const failure = new Error('policy'); failure.name = 'NotAllowedError';
    const play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockRejectedValue(failure);
    try {
      await act(async () => root.render(<WorkoutVideo title="Recorded exercise" videoUrl="https://example.com/exercise.mp4" thumbnailUrl="" duration="" inline />));
      const button = [...el.querySelectorAll('button')].find(b => b.textContent === 'Play video')!;
      await act(async () => button.click());
      expect(el.querySelector('[role=alert]')?.textContent).toContain('browser paused');
      expect(button.textContent).toBe('Play video');
      expect(el.querySelector('video')?.getAttribute('src')).toBe('https://example.com/exercise.mp4');
      play.mockResolvedValue();
      await act(async () => { button.click(); el.querySelector('video')!.dispatchEvent(new Event('play')); });
      expect(el.querySelector('[role=alert]')).toBeNull();
      expect(el.textContent).toContain('Pause video');
    } finally { await act(async () => root.unmount()); play.mockRestore(); el.remove(); }
  });
  it('does not create an iframe until the user starts a YouTube demo', async () => {
    const el = document.createElement('div'); const root = createRoot(el);
    try {
      await act(async () => root.render(<WorkoutVideo title="Push-up" videoUrl="https://youtu.be/IODxDxX7oi4" thumbnailUrl="" duration="" inline />));
      expect(el.querySelector('iframe')).toBeNull(); expect(el.querySelector('video')).toBeNull();
      await act(async () => [...el.querySelectorAll('button')].find(b => b.textContent === 'Play video')!.click());
      expect(el.querySelector('iframe')?.src).toContain('youtube-nocookie.com/embed/IODxDxX7oi4');
      expect(el.querySelector('a')?.href).toBe('https://www.youtube.com/watch?v=IODxDxX7oi4');
    } finally { await act(async () => root.unmount()); }
  });
  it('accepts errors only from the real iframe and its allowed origin', async () => {
    const el = document.createElement('div'); document.body.append(el); const root = createRoot(el);
    try {
      await act(async () => root.render(<WorkoutVideo title="Push-up" videoUrl="https://youtu.be/IODxDxX7oi4" thumbnailUrl="" duration="" inline />));
      await act(async () => [...el.querySelectorAll('button')].find(b => b.textContent === 'Play video')!.click());
      const frame = el.querySelector('iframe')!;
      const data = JSON.stringify({ event: 'onError', info: 150 });
      await act(async () => window.dispatchEvent(new MessageEvent('message', { source: frame.contentWindow, origin: 'https://attacker.test', data })));
      expect(el.querySelector('[role=alert]')).toBeNull();
      await act(async () => window.dispatchEvent(new MessageEvent('message', { source: window, origin: 'https://www.youtube-nocookie.com', data })));
      expect(el.querySelector('[role=alert]')).toBeNull();
      await act(async () => window.dispatchEvent(new MessageEvent('message', { source: frame.contentWindow, origin: 'https://www.youtube-nocookie.com', data })));
      expect(el.querySelector('[role=alert]')?.textContent).toContain('owner');
      await act(async () => [...el.querySelectorAll('button')].find(b => b.textContent === 'Reload video')!.click());
      expect(el.querySelector('[role=alert]')).toBeNull();
    } finally { await act(async () => root.unmount()); el.remove(); }
  });

});
