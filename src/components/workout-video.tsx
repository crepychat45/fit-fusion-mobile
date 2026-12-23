import React, { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Play, Pause, RotateCcw, ExternalLink, PictureInPicture2, Maximize } from "lucide-react";
import { playbackFailure, safeVideoUrl, youtubeEmbedUrl, youtubeVideoId, youtubePlaybackError } from "@/lib/video-source";
import { safeJsonParse } from "@/lib/safe-storage";

interface WorkoutVideoProps {
  title: string; thumbnailUrl: string; videoUrl: string; duration: string;
  mirror?: boolean; inline?: boolean; autoPlay?: boolean; loop?: boolean; onEnded?: () => void;
}
function InlinePlayer({ title, thumbnailUrl, videoUrl, autoPlay = false, loop = false, onEnded, mirror = false }: WorkoutVideoProps) {
  const ref = useRef<HTMLVideoElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const [started, setStarted] = useState(autoPlay);
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  const [speed, setSpeed] = useState(1);
  const source = safeVideoUrl(videoUrl);
  const youtube = youtubeEmbedUrl(videoUrl, started, loop, window.location.origin);
  const id = youtubeVideoId(videoUrl);
  useEffect(() => { setStarted(autoPlay); setPlaying(false); setError(""); setSpeed(1); }, [videoUrl, autoPlay]);
  useEffect(() => {
    if (!youtube || !started) return;
    const receive = (event: MessageEvent) => {
      if (event.source !== frame.current?.contentWindow || event.origin !== 'https://www.youtube-nocookie.com') return;
      const data = typeof event.data === 'string' && event.data.length < 32768 ? safeJsonParse<Record<string, unknown> | null>(event.data, null) : null;
      if (!data) return;
      if (data.event === 'onError') { const message = youtubePlaybackError(data.info); if (message) { setError(message); setPlaying(false); } }
      if (data.event === 'onStateChange') { setPlaying(data.info === 1); if (data.info === 1) setError(''); if (data.info === 0) onEnded?.(); }
    };
    window.addEventListener('message', receive);
    return () => window.removeEventListener('message', receive);
  }, [youtube, started, onEnded]);
  const frameCommand = (func: string, args: unknown[] = []) => frame.current?.contentWindow?.postMessage(JSON.stringify({ event: 'command', func, args }), 'https://www.youtube-nocookie.com');
  const play = () => {
    const video = ref.current;
    if (!video) return;
    setError("");
    video.play().catch(e => { setPlaying(false); setError(playbackFailure(e)); });
  };
  const retry = () => { setError(""); setRevision(n => n + 1); setStarted(true); };
  if (!source) return <div className="rounded-xl border bg-muted/40 p-6 text-center"><p className="font-medium">No video attached</p><p className="mt-1 text-sm text-muted-foreground">Use this exercise's written instructions. No substitute clip is shown.</p></div>;
  const original = id ? `https://www.youtube.com/watch?v=${id}` : source;
  return <section aria-label={`${title} video player`} className="overflow-hidden rounded-xl border bg-card text-card-foreground">
    <div className={`relative aspect-video bg-black ${mirror && (!youtube || started) ? "scale-x-[-1]" : ""}`}>
      {youtube ? started ? <iframe ref={frame} key={`${youtube}-${revision}`} src={youtube} title={`${title} video`} className="h-full w-full border-0" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" onLoad={() => { frame.current?.contentWindow?.postMessage(JSON.stringify({ event: 'listening', id: id }), 'https://www.youtube-nocookie.com'); frameCommand('addEventListener', ['onError']); frameCommand('addEventListener', ['onStateChange']); }} /> : <div className="flex h-full flex-col items-center justify-center gap-3 p-4 text-white">
        <p className="text-center text-sm">YouTube exercise demo · loads when you press Play</p><Button onClick={() => setStarted(true)}><Play className="mr-2 h-4 w-4" />Play video</Button>
      </div> : <video key={`${source}-${revision}`} ref={ref} src={source} poster={thumbnailUrl || undefined} controls playsInline preload="metadata" autoPlay={autoPlay} muted={autoPlay} loop={loop} className="h-full w-full object-contain"
        onPlay={() => { setPlaying(true); setError(""); }} onPause={() => setPlaying(false)} onEnded={() => { setPlaying(false); onEnded?.(); }}
        onLoadedMetadata={e => { e.currentTarget.playbackRate = speed; }} onError={() => { setPlaying(false); setError('The video source is unavailable or unsupported. Retry or open the original video.'); }} />}
    </div>
    <div className="flex flex-wrap items-center gap-2 p-3">
      {youtube && started && <Button size="sm" variant="outline" onClick={() => frameCommand(playing ? 'pauseVideo' : 'playVideo')}>{playing ? 'Pause video' : 'Play video'}</Button>}
      {!youtube && <>
        <Button size="sm" variant="outline" onClick={() => playing ? ref.current?.pause() : play()}>{playing ? <Pause className="mr-1 h-4 w-4" /> : <Play className="mr-1 h-4 w-4" />}{playing ? "Pause video" : "Play video"}</Button>
        <Button size="sm" variant="outline" onClick={() => { const v = ref.current; if (v && Number.isFinite(v.duration)) v.currentTime = Math.max(0, v.currentTime - 10); }}>−10 sec</Button>
        <Button size="sm" variant="outline" onClick={() => { const v = ref.current; if (v && Number.isFinite(v.duration)) v.currentTime = Math.min(v.duration, v.currentTime + 10); }}>+10 sec</Button>
        <Button size="sm" variant="outline" aria-label={`Playback speed ${speed}x`} onClick={() => { const next = speed >= 1.5 ? .5 : speed + .25; if (ref.current) ref.current.playbackRate = next; setSpeed(next); }}>{speed}x</Button>
        {document.pictureInPictureEnabled && <Button size="sm" variant="outline" aria-label="Picture in picture" onClick={() => { const v = ref.current; if (!v || v.readyState === 0) return; (document.pictureInPictureElement ? document.exitPictureInPicture() : v.requestPictureInPicture()).catch(() => setError('Picture in picture is unavailable in this browser.')); }}><PictureInPicture2 className="h-4 w-4" /></Button>}
        <Button size="sm" variant="outline" aria-label="Fullscreen" onClick={() => { const v = ref.current as HTMLVideoElement & { webkitEnterFullscreen?: () => void }; if (v?.requestFullscreen) v.requestFullscreen().catch(() => setError('Fullscreen is unavailable here. Try the native video controls.')); else v?.webkitEnterFullscreen?.(); }}><Maximize className="h-4 w-4" /></Button>
      </>}
      <Button size="sm" variant="outline" onClick={retry}><RotateCcw className="mr-1 h-4 w-4" />Reload video</Button>
      <Button size="sm" variant="outline" asChild><a href={original} target="_blank" rel="noopener noreferrer"><ExternalLink className="mr-1 h-4 w-4" />Open original video</a></Button>
    </div>
    {youtube && <p className="px-3 pb-3 text-xs text-muted-foreground">If YouTube blocks this embedded video, use Open original video. Speed, sound and fullscreen are in YouTube's controls.</p>}
    {error && <p role="alert" className="px-3 pb-3 text-sm text-destructive">{error}</p>}
  </section>;
}
export function WorkoutVideo(props: WorkoutVideoProps) {
  if (props.inline) return <InlinePlayer {...props} />;
  return <Dialog><DialogTrigger asChild><button type="button" className="w-full text-left" aria-label={`Watch ${props.title}`}><Card className="overflow-hidden"><div className="flex aspect-video items-center justify-center bg-muted"><Play className="h-10 w-10 text-primary" /></div><CardContent className="p-3"><h3 className="font-medium">{props.title}</h3></CardContent></Card></button></DialogTrigger><DialogContent className="max-w-3xl"><DialogHeader><DialogTitle>{props.title}</DialogTitle></DialogHeader><InlinePlayer {...props} /></DialogContent></Dialog>;
}
