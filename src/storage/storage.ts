import AsyncStorage from '@react-native-async-storage/async-storage';
import { WorkoutDay, WorkoutSession, AppSettings, BackupPayload, LoggedSet } from '../types';
import { INITIAL_WORKOUT_DAYS, DEFAULT_SETTINGS } from '../data/seedProgram';

const KEYS = {
  SEEDED: '@ghm_seeded_v1',
  DAYS: '@ghm_days_v1',
  SESSIONS: '@ghm_sessions_v1',
  SETTINGS: '@ghm_settings_v1',
};

export async function initializeStorage(): Promise<{
  days: WorkoutDay[];
  sessions: WorkoutSession[];
  settings: AppSettings;
}> {
  const isSeeded = await AsyncStorage.getItem(KEYS.SEEDED);
  if (!isSeeded) {
    await AsyncStorage.setItem(KEYS.DAYS, JSON.stringify(INITIAL_WORKOUT_DAYS));
    await AsyncStorage.setItem(KEYS.SESSIONS, JSON.stringify([]));
    await AsyncStorage.setItem(KEYS.SETTINGS, JSON.stringify(DEFAULT_SETTINGS));
    await AsyncStorage.setItem(KEYS.SEEDED, 'true');
    return {
      days: INITIAL_WORKOUT_DAYS,
      sessions: [],
      settings: DEFAULT_SETTINGS,
    };
  }

  const [daysRaw, sessionsRaw, settingsRaw] = await Promise.all([
    AsyncStorage.getItem(KEYS.DAYS),
    AsyncStorage.getItem(KEYS.SESSIONS),
    AsyncStorage.getItem(KEYS.SETTINGS),
  ]);

  return {
    days: daysRaw ? JSON.parse(daysRaw) : INITIAL_WORKOUT_DAYS,
    sessions: sessionsRaw ? JSON.parse(sessionsRaw) : [],
    settings: settingsRaw ? { ...DEFAULT_SETTINGS, ...JSON.parse(settingsRaw) } : DEFAULT_SETTINGS,
  };
}

export async function saveDays(days: WorkoutDay[]): Promise<void> {
  await AsyncStorage.setItem(KEYS.DAYS, JSON.stringify(days));
}

export async function saveSessions(sessions: WorkoutSession[]): Promise<void> {
  await AsyncStorage.setItem(KEYS.SESSIONS, JSON.stringify(sessions));
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  await AsyncStorage.setItem(KEYS.SETTINGS, JSON.stringify(settings));
}

export function getPreviousExerciseSets(
  sessions: WorkoutSession[],
  exerciseName: string
): LoggedSet[] {
  const sorted = [...sessions].sort((a, b) => b.finishedAt - a.finishedAt);
  for (const session of sorted) {
    const found = session.exercises.find(
      (ex) => ex.name.trim().toLowerCase() === exerciseName.trim().toLowerCase()
    );
    if (found && found.sets.some((s) => s.completed)) {
      return found.sets;
    }
  }
  return [];
}

export function parseNumericWeight(weightText: string): number {
  if (!weightText) return 0;
  const trimmed = weightText.trim();
  const directMatch = trimmed.match(/^([0-9]+(?:[.,][0-9]+)?)/);
  if (directMatch) {
    return parseFloat(directMatch[1].replace(',', '.'));
  }
  const plusMatch = trimmed.match(/\+\s*([0-9]+(?:[.,][0-9]+)?)/);
  if (plusMatch) {
    return parseFloat(plusMatch[1].replace(',', '.'));
  }
  return 0;
}

export function parseFirstRepNumber(repsText: string): number {
  if (!repsText) return 0;
  const match = repsText.trim().match(/([0-9]+)/);
  return match ? parseInt(match[1], 10) : 0;
}

export function buildBackupPayload(
  days: WorkoutDay[],
  sessions: WorkoutSession[],
  settings: AppSettings
): BackupPayload {
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    days,
    sessions,
    settings,
  };
}
