export type RirOption = 'Failure' | '0-1' | '1' | '1-2' | '2' | '3+';

export const RIR_OPTIONS: RirOption[] = ['Failure', '0-1', '1', '1-2', '2', '3+'];

export interface ProgramExercise {
  id: string;
  name: string;
  targetWeight: string;
  note?: string;
  sets: number;
  targetReps: string;
  targetRir: string;
}

export interface WorkoutDay {
  id: string;
  programName: string;
  dayName: string;
  exercises: ProgramExercise[];
}

export interface LoggedSet {
  setNumber: number;
  weight: string;
  reps: string;
  rir: RirOption;
  completed: boolean;
}

export interface LoggedExercise {
  exerciseId: string;
  name: string;
  note?: string;
  targetWeight: string;
  targetReps: string;
  targetRir: string;
  sets: LoggedSet[];
}

export interface WorkoutSession {
  id: string;
  dayId: string;
  dayName: string;
  programName: string;
  startedAt: number;
  finishedAt: number;
  durationSeconds: number;
  totalVolumeKg: number;
  completedSetsCount: number;
  exercises: LoggedExercise[];
}

export interface AppSettings {
  defaultRestSeconds: number;
  keepScreenAwake: boolean;
  soundEnabled: boolean;
  vibrationEnabled: boolean;
}

export interface BackupPayload {
  version: number;
  exportedAt: string;
  days: WorkoutDay[];
  sessions: WorkoutSession[];
  settings: AppSettings;
}
