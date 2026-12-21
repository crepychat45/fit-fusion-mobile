import { resolveExerciseVideo } from "./exercise-video-map";

export interface WorkoutVideoData {
  id: string;
  title: string;
  thumbnailUrl: string;
  videoUrl: string;
  duration: string;
  category: string;
  level: string;
  description: string;
  workoutId?: string;
  exerciseId?: string;
}

// No unrelated sample films are used as workout demos.
export const FALLBACK_VIDEO_URLS: string[] = [];

// Unsplash fitness thumbnails
const THUMB_POOL = [
  "https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?w=800&h=450&fit=crop",
  "https://images.unsplash.com/photo-1581009146145-b5ef050c2e1e?w=800&h=450&fit=crop",
  "https://images.unsplash.com/photo-1544367567-0f2fcb009e0b?w=800&h=450&fit=crop",
  "https://images.unsplash.com/photo-1599058917212-d750089bc07e?w=800&h=450&fit=crop",
  "https://images.unsplash.com/photo-1518611012118-696072aa579a?w=800&h=450&fit=crop",
  "https://images.unsplash.com/photo-1518310383802-640c2de311b2?w=800&h=450&fit=crop",
  "https://images.unsplash.com/photo-1594737625785-a6cbdabd333c?w=800&h=450&fit=crop",
  "https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=800&h=450&fit=crop",
];

const hash = (s: string) => {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
};

// Existing workout records without a recorded demo keep an honest empty source.
export const pickVideoUrl = (_key: string) => "";

export const pickThumbnail = (key: string) =>
  THUMB_POOL[hash(key) % THUMB_POOL.length];

const DEMO_NAMES = ["Push-up", "Bodyweight Squat", "Plank", "Lunge", "Glute Bridge", "Burpee", "Jumping Jacks", "Mountain Climber", "Dead Bug", "Bird Dog", "Downward Dog", "Cat-Cow"];
export const workoutVideos: WorkoutVideoData[] = DEMO_NAMES.map((name, i) => {
  const match = resolveExerciseVideo(name);
  return {
    id: `form-${i}`, title: match.title, thumbnailUrl: match.thumbnailUrl,
    videoUrl: match.videoUrl, duration: "", category: i < 5 ? "Strength" : i < 8 ? "Cardio" : "Mobility",
    level: "All", description: "External exercise demonstration. Availability and playback are controlled by YouTube.",
  };
});

/** No whole-workout recording is claimed when none has been supplied. */
export const getWorkoutVideo = (workoutId: string): WorkoutVideoData => ({
  id: `w-${workoutId}`, title: "Workout video", thumbnailUrl: "", videoUrl: "", duration: "",
  category: "Workout", level: "All", description: "No full-session video is attached. Use the exercise demos and written instructions.", workoutId,
});

/** Get a demo video for any exercise — always returns a valid, exercise-specific video. */
export const getExerciseVideo = (
  exerciseId: string,
  exerciseName?: string,
): WorkoutVideoData => {
  const match = resolveExerciseVideo(exerciseName ?? "");
  return {
    id: `auto-e-${exerciseId}`,
    title: exerciseName ? `${exerciseName} — Form Demo` : match.title,
    thumbnailUrl: match.thumbnailUrl,
    videoUrl: match.videoUrl,
    duration: "",
    category: "Exercise",
    level: "All",
    description: `Proper-form demonstration${exerciseName ? ` for ${exerciseName}` : ""}.`,
    exerciseId,
  };
};


