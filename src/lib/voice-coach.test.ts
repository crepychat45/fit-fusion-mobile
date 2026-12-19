import { describe, expect, it } from "vitest";
import { WORKOUT_PREF_DEFAULTS, cueFor, exerciseAnnouncement, restAnnouncement, sanitizeWorkoutPrefs } from "./voice-coach";

describe("voice coach countdown cues", () => {
  it("counts 3, 2, 1 then Go before a workout starts", () => {
    expect([5, 4, 3, 2, 1, 0].map((s) => cueFor("ready", s, 5)?.say)).toEqual([undefined, undefined, "3", "2", "1", "Go"]);
  });

  it("does not speak a number on the opening second, so the opening line is not cut off", () => {
    const first = cueFor("ready", 3, 3);
    expect(first?.say).toBeUndefined();
    expect(first?.tone).toBe("tick");
  });

  it("warns at 10 seconds and announces the end of a rest", () => {
    expect(cueFor("rest", 10, 60)?.say).toBe("10 seconds of rest left");
    expect(cueFor("rest", 0, 60)?.say).toBe("Rest over");
    expect(cueFor("rest", 30, 60)).toBeNull();
  });

  it("calls halfway only on timed holds, and only when switched on", () => {
    expect(cueFor("hold", 15, 30)?.say).toBe("Halfway");
    expect(cueFor("hold", 15, 30, false)).toBeNull();
    expect(cueFor("rest", 30, 60)).toBeNull();
    expect(cueFor("hold", 0, 30)?.say).toBe("Time");
  });

  it("skips the 10-second warning on short timers", () => {
    expect(cueFor("rest", 10, 15)).toBeNull();
  });
});

describe("voice coach announcements", () => {
  it("reads sets and reps exactly as the workout records them", () => {
    expect(exerciseAnnouncement({ name: "Squats", sets: 3, reps: 15 }, 2, 5)).toBe("Exercise 2 of 5. Squats. 3 sets of 15 reps.");
  });

  it("reads a timed hold in seconds", () => {
    expect(exerciseAnnouncement({ name: "Plank", sets: 3, reps: 1, duration: 30 }, 1, 4)).toBe("Exercise 1 of 4. Plank. 3 sets of 30 seconds.");
  });

  it("says nothing about sets or reps that are not recorded", () => {
    expect(exerciseAnnouncement({ name: "Stretch" }, 1, 1)).toBe("Exercise 1 of 1. Stretch.");
  });

  it("names the next exercise during rest", () => {
    expect(restAnnouncement(45, "Lunges")).toBe("Rest 45 seconds. Next: Lunges.");
    expect(restAnnouncement(45)).toBe("Rest 45 seconds.");
  });
});

describe("workout preference clean-up", () => {
  it("keeps valid saved choices and repairs damaged ones", () => {
    const prefs = sanitizeWorkoutPrefs({ restSeconds: 90, voiceCues: true, voiceRate: 9, voiceVolume: "loud", weightUnit: "stone", countdown: -4 });
    expect(prefs.restSeconds).toBe(90);
    expect(prefs.voiceCues).toBe(true);
    expect(prefs.voiceRate).toBe(1.6);
    expect(prefs.voiceVolume).toBe(1);
    expect(prefs.weightUnit).toBe("kg");
    expect(prefs.countdown).toBe(0);
  });

  it("falls back to defaults when nothing usable is stored", () => {
    expect(sanitizeWorkoutPrefs(null)).toEqual(WORKOUT_PREF_DEFAULTS);
  });
});
