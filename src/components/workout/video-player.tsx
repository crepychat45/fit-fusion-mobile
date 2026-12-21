import { WorkoutVideo } from "@/components/workout-video";
interface VideoPlayerProps { videoUrl: string; thumbnailUrl?: string; title?: string; onEnded?: () => void; autoPlay?: boolean; }
/** One playback implementation for previews, exercises and the workout session. */
export function VideoPlayer({ title = "Exercise demo", thumbnailUrl = "", ...props }: VideoPlayerProps) {
  return <WorkoutVideo {...props} title={title} thumbnailUrl={thumbnailUrl} duration="" inline />;
}
