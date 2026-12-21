import { getExerciseVideo } from "@/data/workout-videos";
import { WorkoutVideo } from "@/components/workout-video";
import { Button } from "@/components/ui/button";
interface ExerciseVideoPlayerProps { exerciseName: string; muscleGroups?: string[]; sets?: number; reps?: string; onComplete?: () => void; }
export function ExerciseVideoPlayer({ exerciseName, muscleGroups, sets, reps, onComplete }: ExerciseVideoPlayerProps) {
  const demo = getExerciseVideo(exerciseName, exerciseName);
  return <div className="space-y-2"><WorkoutVideo title={exerciseName} videoUrl={demo.videoUrl} thumbnailUrl={demo.thumbnailUrl} duration="" inline /><p className="text-sm text-muted-foreground">{sets ? `${sets} sets` : ''}{reps ? ` · ${reps} reps` : ''}{muscleGroups?.length ? ` · ${muscleGroups.join(', ')}` : ''}</p>{onComplete && <Button size="sm" onClick={onComplete}>Mark exercise complete</Button>}</div>;
}
