import { memo } from "react";
import { Activity, CheckCircle2, Clock, Dumbbell, Flame, Heart, ListPlus, PlayCircle, StretchHorizontal, Video, Zap } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { TiltCard } from "@/components/ui/tilt-card";
import type { Workout } from "@/data/workouts";

const CATEGORY_ICON = { strength: Dumbbell, cardio: Activity, hiit: Zap, flexibility: StretchHorizontal } as const;

/** "today", "yesterday" or "N days ago" in the visitor's local calendar. */
export function daysAgoLabel(iso: string, now = new Date()) {
  const then = new Date(iso);
  if (Number.isNaN(then.getTime())) return null;
  const startOf = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((startOf(now) - startOf(then)) / 86400000);
  if (days <= 0) return "today";
  if (days === 1) return "yesterday";
  return `${days} days ago`;
}

export interface WorkoutCardProps {
  workout: Workout;
  index: number;
  favorite: boolean;
  queued: boolean;
  /** Completed sessions recorded for this workout, and when the latest one finished. */
  timesDone: number;
  lastDoneAt?: string;
  onFavorite: (id: string) => void;
  onQueue: (id: string) => void;
  onPreview?: (workout: Workout) => void;
  onStart: (id: string) => void;
}

export const WorkoutCard = memo(function WorkoutCard({ workout, index, favorite, queued, timesDone, lastDoneAt, onFavorite, onQueue, onPreview, onStart }: WorkoutCardProps) {
  const Icon = CATEGORY_ICON[workout.category] ?? Dumbbell;
  const last = lastDoneAt ? daysAgoLabel(lastDoneAt) : null;
  const exercises = workout.exercises?.length ?? 0;
  return (
    <TiltCard index={index} data-testid={`workout-card-${workout.id}`}>
      <Card className="accent-rail h-full overflow-hidden border-border/30 bg-card/70 p-4">
        <div className="flex items-start gap-3">
          <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-primary/20 to-accent-foreground/10 text-primary ring-1 ring-primary/15">
            <Icon className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="line-clamp-2 break-words text-base font-semibold leading-tight text-foreground">{workout.title}</h3>
            <p className="mt-0.5 line-clamp-2 text-sm text-muted-foreground">{workout.description}</p>
          </div>
          <Button variant="ghost" size="icon" className="-mr-1 -mt-1 h-9 w-9 shrink-0 rounded-full" aria-pressed={favorite}
            aria-label={favorite ? `Remove ${workout.title} from saved` : `Save ${workout.title}`} onClick={() => onFavorite(workout.id)}>
            <Heart className={favorite ? "fill-destructive text-destructive transition-transform scale-110" : "text-muted-foreground transition-transform"} />
          </Button>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1 rounded-full bg-muted/40 px-2 py-0.5"><Clock className="h-3.5 w-3.5" />{workout.duration} min</span>
          {exercises > 0 && <span className="inline-flex items-center gap-1 rounded-full bg-muted/40 px-2 py-0.5"><Flame className="h-3.5 w-3.5" />{exercises} exercises</span>}
          {workout.calories != null && <span className="inline-flex items-center gap-1 rounded-full bg-muted/40 px-2 py-0.5"><Zap className="h-3.5 w-3.5" />~{workout.calories} cal</span>}
          <Badge variant="outline" className="h-5 px-1.5 py-0 text-[10px] capitalize">{workout.level}</Badge>
          <Badge variant="secondary" className="h-5 px-1.5 py-0 text-[10px] capitalize">{workout.category}</Badge>
        </div>

        <div className="mt-3 flex items-center justify-between gap-2">
          <div className="min-w-0 text-xs">
            {timesDone > 0 ? (
              <span className="inline-flex items-center gap-1 font-medium text-primary">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">Done {timesDone}×{last ? ` · ${last}` : ""}</span>
              </span>
            ) : <span className="text-muted-foreground">Not done yet</span>}
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <Button size="sm" variant="ghost" className="h-8 px-2" disabled={queued}
              aria-label={queued ? `${workout.title} is in the queue` : `Add ${workout.title} to queue`} onClick={() => onQueue(workout.id)}>
              <ListPlus className="h-3.5 w-3.5" />
            </Button>
            {workout.videoUrl && onPreview && (
              <Button size="sm" variant="outline" className="h-8 rounded-lg text-xs" onClick={() => onPreview(workout)}><Video className="mr-1 h-3.5 w-3.5" />Watch</Button>
            )}
            <Button size="sm" className="h-8 rounded-lg text-xs shadow-sm" onClick={() => onStart(workout.id)}>
              <PlayCircle className="mr-1 h-3.5 w-3.5" />{timesDone > 0 ? "Again" : "Start"}
            </Button>
          </div>
        </div>
      </Card>
    </TiltCard>
  );
});
