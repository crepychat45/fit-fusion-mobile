import { z } from 'npm:zod@4';
export const coachInputSchema = z.object({
  messages: z.array(z.object({ role: z.enum(['user', 'assistant']), content: z.string().min(1).max(8000) })).min(1).max(30),
  model: z.enum(['google/gemini-3.8-flash', 'google/gemini-3.1-pro-preview', 'openai/gpt-6-luna']).default('google/gemini-3.8-flash'),
  language: z.string().max(35).regex(/^[a-z]{2,3}(?:-[a-z0-9]{2,8})*$/i).default('en'),
  coach: z.enum(['balanced', 'strength', 'nutrition', 'recovery']).default('balanced'),
});
export const workoutInputSchema = z.object({
  goal: z.string().trim().min(1).max(200),
  duration: z.number().min(5).max(120).default(30),
  equipment: z.string().max(200).default('none'),
  level: z.enum(['beginner', 'intermediate', 'advanced']).default('beginner'),
  focus: z.string().max(100).default('full body'),
});
export const COACH_INSTRUCTIONS = {
  balanced: 'Cover training, nutrition and recovery with practical, safe guidance.',
  strength: 'Focus on sets, repetitions, technique and gradual training progression; ask about experience and constraints.',
  nutrition: 'Give practical meal guidance with labeled estimates; ask about preferences and allergies before suggesting targets.',
  recovery: 'Focus on mobility, sleep habits and rest; do not infer recovery or diagnose from session duration.',
} as const;
