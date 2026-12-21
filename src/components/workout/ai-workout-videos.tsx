import { workoutVideos } from "@/data/workout-videos";
import { WorkoutVideo } from "@/components/workout-video";
export function AIWorkoutVideos() {
  return <div className="space-y-4"><div><h2 className="font-semibold">Exercise video library</h2><p className="text-sm text-muted-foreground">Linked exercise demonstrations, not AI-generated films. No unverified ratings, instructors or calorie claims.</p></div><div className="grid gap-3 sm:grid-cols-2">{workoutVideos.map(v => <WorkoutVideo key={v.id} title={v.title} videoUrl={v.videoUrl} thumbnailUrl={v.thumbnailUrl} duration="" />)}</div></div>;
}
