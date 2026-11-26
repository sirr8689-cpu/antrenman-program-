import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Modal,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import * as Notifications from 'expo-notifications';
import { WorkoutDay, WorkoutSession, AppSettings, BackupPayload } from './src/types';
import {
  initializeStorage,
  saveDays,
  saveSessions,
  saveSettings,
} from './src/storage/storage';
import { DEFAULT_SETTINGS } from './src/data/seedProgram';
import { ProgramsScreen } from './src/screens/ProgramsScreen';
import { ActiveWorkoutScreen } from './src/screens/ActiveWorkoutScreen';
import { HistoryScreen } from './src/screens/HistoryScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';

type TabKey = 'programs' | 'history' | 'settings';

export default function App() {
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<TabKey>('programs');

  const [days, setDays] = useState<WorkoutDay[]>([]);
  const [sessions, setSessions] = useState<WorkoutSession[]>([]);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);

  const [activeWorkoutDay, setActiveWorkoutDay] = useState<WorkoutDay | null>(null);
  const [summarySession, setSummarySession] = useState<WorkoutSession | null>(null);

  useEffect(() => {
    (async () => {
      try {
        await Notifications.requestPermissionsAsync();
      } catch {
        // Ignore if denied
      }
      const data = await initializeStorage();
      setDays(data.days);
      setSessions(data.sessions);
      setSettings(data.settings);
      setLoading(false);
    })();
  }, []);

  const handleUpdateDays = async (next: WorkoutDay[]) => {
    setDays(next);
    await saveDays(next);
  };

  const handleUpdateSettings = async (next: AppSettings) => {
    setSettings(next);
    await saveSettings(next);
  };

  const handleFinishWorkout = async (session: WorkoutSession) => {
    const nextSessions = [session, ...sessions];
    setSessions(nextSessions);
    await saveSessions(nextSessions);
    setActiveWorkoutDay(null);
    setSummarySession(session);
  };

  const handleRestoreBackup = async (payload: BackupPayload) => {
    setDays(payload.days);
    setSessions(payload.sessions);
    const mergedSettings = { ...DEFAULT_SETTINGS, ...(payload.settings || {}) };
    setSettings(mergedSettings);
    await Promise.all([
      saveDays(payload.days),
      saveSessions(payload.sessions),
      saveSettings(mergedSettings),
    ]);
  };

  if (loading) {
    return (
      <SafeAreaProvider>
        <View style={styles.loader}>
          <StatusBar style="light" />
          <ActivityIndicator size="large" color="#22C55E" />
        </View>
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
        <StatusBar style="light" />

        {activeWorkoutDay ? (
          <ActiveWorkoutScreen
            day={activeWorkoutDay}
            pastSessions={sessions}
            settings={settings}
            onFinishWorkout={handleFinishWorkout}
            onCancelWorkout={() => setActiveWorkoutDay(null)}
          />
        ) : (
          <>
            <View style={{ flex: 1 }}>
              {activeTab === 'programs' && (
                <ProgramsScreen
                  days={days}
                  onUpdateDays={handleUpdateDays}
                  onStartWorkout={(day) => setActiveWorkoutDay(day)}
                />
              )}
              {activeTab === 'history' && <HistoryScreen sessions={sessions} />}
              {activeTab === 'settings' && (
                <SettingsScreen
                  settings={settings}
                  days={days}
                  sessions={sessions}
                  onUpdateSettings={handleUpdateSettings}
                  onRestoreBackup={handleRestoreBackup}
                />
              )}
            </View>

            <View style={styles.bottomNav}>
              <TouchableOpacity
                style={styles.navItem}
                onPress={() => setActiveTab('programs')}
              >
                <Text style={[styles.navText, activeTab === 'programs' && styles.navTextActive]}>
                  Program
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.navItem}
                onPress={() => setActiveTab('history')}
              >
                <Text style={[styles.navText, activeTab === 'history' && styles.navTextActive]}>
                  Geçmiş
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.navItem}
                onPress={() => setActiveTab('settings')}
              >
                <Text style={[styles.navText, activeTab === 'settings' && styles.navTextActive]}>
                  Ayarlar
                </Text>
              </TouchableOpacity>
            </View>
          </>
        )}

        {/* Antrenman Sonu Özet Modal */}
        <Modal visible={summarySession !== null} transparent animationType="fade">
          <View style={styles.summaryBackdrop}>
            <View style={styles.summaryCard}>
              <Text style={styles.summaryBadge}>ANTRENMAN TAMAMLANDI</Text>
              <Text style={styles.summaryDay}>{summarySession?.dayName}</Text>

              <View style={styles.summaryStats}>
                <View style={styles.statBox}>
                  <Text style={styles.statNum}>
                    {summarySession ? Math.round(summarySession.durationSeconds / 60) : 0} dk
                  </Text>
                  <Text style={styles.statLbl}>Süre</Text>
                </View>
                <View style={styles.statBox}>
                  <Text style={styles.statNum}>{summarySession?.completedSetsCount || 0}</Text>
                  <Text style={styles.statLbl}>Set</Text>
                </View>
                <View style={styles.statBox}>
                  <Text style={styles.statNum}>{summarySession?.totalVolumeKg || 0} kg</Text>
                  <Text style={styles.statLbl}>Tonaj</Text>
                </View>
              </View>

              <TouchableOpacity
                style={styles.summaryCloseBtn}
                onPress={() => {
                  setSummarySession(null);
                  setActiveTab('history');
                }}
              >
                <Text style={styles.summaryCloseText}>Geçmişte Görüntüle</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#0B0D10' },
  loader: {
    flex: 1,
    backgroundColor: '#0B0D10',
    justifyContent: 'center',
    alignItems: 'center',
  },
  bottomNav: {
    flexDirection: 'row',
    backgroundColor: '#161B22',
    borderTopWidth: 1,
    borderTopColor: '#21262D',
    paddingVertical: 10,
  },
  navItem: { flex: 1, alignItems: 'center', paddingVertical: 4 },
  navText: { color: '#8B949E', fontSize: 14, fontWeight: '700' },
  navTextActive: { color: '#22C55E', fontWeight: '900' },
  summaryBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.8)',
    justifyContent: 'center',
    padding: 20,
  },
  summaryCard: {
    backgroundColor: '#161B22',
    borderRadius: 16,
    padding: 22,
    borderWidth: 1,
    borderColor: '#22C55E',
    alignItems: 'center',
  },
  summaryBadge: { color: '#22C55E', fontSize: 12, fontWeight: '800', letterSpacing: 1 },
  summaryDay: { color: '#F0F6FC', fontSize: 22, fontWeight: '900', marginTop: 4 },
  summaryStats: { flexDirection: 'row', gap: 12, marginVertical: 20 },
  statBox: {
    flex: 1,
    backgroundColor: '#0D1117',
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#21262D',
  },
  statNum: { color: '#F0F6FC', fontSize: 18, fontWeight: '900' },
  statLbl: { color: '#8B949E', fontSize: 12, marginTop: 2 },
  summaryCloseBtn: {
    backgroundColor: '#22C55E',
    width: '100%',
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: 'center',
  },
  summaryCloseText: { color: '#052E16', fontWeight: '900', fontSize: 15 },
});
