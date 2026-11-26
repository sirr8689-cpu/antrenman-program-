import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  Alert,
  Modal,
} from 'react-native';
import { useKeepAwake } from 'expo-keep-awake';
import {
  WorkoutDay,
  WorkoutSession,
  LoggedExercise,
  LoggedSet,
  RIR_OPTIONS,
  RirOption,
  AppSettings,
} from '../types';
import {
  getPreviousExerciseSets,
  parseNumericWeight,
  parseFirstRepNumber,
} from '../storage/storage';
import { RestTimerBar } from '../components/RestTimerBar';

interface ActiveWorkoutScreenProps {
  day: WorkoutDay;
  pastSessions: WorkoutSession[];
  settings: AppSettings;
  onFinishWorkout: (session: WorkoutSession) => void;
  onCancelWorkout: () => void;
}

function mapTargetRirToOption(raw: string): RirOption {
  const lower = raw.toLowerCase();
  if (lower.includes('0-1')) return '0-1';
  if (lower.includes('1-2')) return '1-2';
  if (lower === '1' || lower.startsWith('1 ')) return '1';
  if (lower === '2') return '2';
  if (lower.includes('3')) return '3+';
  return 'Failure';
}

export const ActiveWorkoutScreen: React.FC<ActiveWorkoutScreenProps> = ({
  day,
  pastSessions,
  settings,
  onFinishWorkout,
  onCancelWorkout,
}) => {
  if (settings.keepScreenAwake) {
    useKeepAwake();
  }

  const [startedAt] = useState<number>(() => Date.now());
  const [elapsedSec, setElapsedSec] = useState<number>(0);

  const [exercises, setExercises] = useState<LoggedExercise[]>(() =>
    day.exercises.map((ex) => {
      const prevSets = getPreviousExerciseSets(pastSessions, ex.name);
      const defaultRir = mapTargetRirToOption(ex.targetRir);
      const defaultReps = String(parseFirstRepNumber(ex.targetReps) || ex.targetReps);
      const initialSets: LoggedSet[] = Array.from({ length: ex.sets }, (_, i) => {
        const prev = prevSets[i];
        return {
          setNumber: i + 1,
          weight: prev ? prev.weight : ex.targetWeight.replace(/\s*kg$/i, ''),
          reps: prev ? prev.reps : defaultReps,
          rir: prev ? prev.rir : defaultRir,
          completed: false,
        };
      });

      return {
        exerciseId: ex.id,
        name: ex.name,
        note: ex.note,
        targetWeight: ex.targetWeight,
        targetReps: ex.targetReps,
        targetRir: ex.targetRir,
        sets: initialSets,
      };
    })
  );

  const [restEndTimeMs, setRestEndTimeMs] = useState<number | null>(null);
  const [restTotalSec, setRestTotalSec] = useState<number>(settings.defaultRestSeconds);

  const [rirPickerTarget, setRirPickerTarget] = useState<{
    exIndex: number;
    setIndex: number;
  } | null>(null);

  const [addExerciseModal, setAddExerciseModal] = useState(false);
  const [extraExName, setExtraExName] = useState('');
  const [extraExWeight, setExtraExWeight] = useState('');
  const [extraExNote, setExtraExNote] = useState('');

  useEffect(() => {
    const timer = setInterval(() => {
      setElapsedSec(Math.floor((Date.now() - startedAt) / 1000));
    }, 1000);
    return () => clearInterval(timer);
  }, [startedAt]);

  const formatElapsed = (sec: number) => {
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    if (h > 0) {
      return `${h}:${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`;
    }
    return `${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`;
  };

  const updateSetField = (
    exIdx: number,
    setIdx: number,
    field: keyof LoggedSet,
    value: string | boolean
  ) => {
    setExercises((prev) =>
      prev.map((ex, i) => {
        if (i !== exIdx) return ex;
        return {
          ...ex,
          sets: ex.sets.map((s, j) => (j === setIdx ? { ...s, [field]: value } : s)),
        };
      })
    );
  };

  const toggleSetComplete = (exIdx: number, setIdx: number) => {
    const targetSet = exercises[exIdx].sets[setIdx];
    const nextCompleted = !targetSet.completed;
    updateSetField(exIdx, setIdx, 'completed', nextCompleted);

    if (nextCompleted) {
      const dur = settings.defaultRestSeconds;
      setRestTotalSec(dur);
      setRestEndTimeMs(Date.now() + dur * 1000);
    }
  };

  const addSetToExercise = (exIdx: number) => {
    setExercises((prev) =>
      prev.map((ex, i) => {
        if (i !== exIdx) return ex;
        const last = ex.sets[ex.sets.length - 1];
        const nextSet: LoggedSet = {
          setNumber: ex.sets.length + 1,
          weight: last ? last.weight : ex.targetWeight,
          reps: last ? last.reps : '8',
          rir: last ? last.rir : 'Failure',
          completed: false,
        };
        return { ...ex, sets: [...ex.sets, nextSet] };
      })
    );
  };

  const handleAddExtraExercise = () => {
    if (!extraExName.trim()) return;
    const newEx: LoggedExercise = {
      exerciseId: `extra-${Date.now()}`,
      name: extraExName.trim(),
      note: extraExNote.trim() || undefined,
      targetWeight: extraExWeight.trim() || 'BW',
      targetReps: '8-10',
      targetRir: 'Failure',
      sets: [
        {
          setNumber: 1,
          weight: extraExWeight.trim() || 'BW',
          reps: '8',
          rir: 'Failure',
          completed: false,
        },
      ],
    };
    setExercises((prev) => [...prev, newEx]);
    setExtraExName('');
    setExtraExWeight('');
    setExtraExNote('');
    setAddExerciseModal(false);
  };

  const handleFinishPress = () => {
    let completedSetsCount = 0;
    let totalVolumeKg = 0;

    exercises.forEach((ex) => {
      ex.sets.forEach((s) => {
        if (s.completed) {
          completedSetsCount += 1;
          const w = parseNumericWeight(s.weight);
          const r = parseFirstRepNumber(s.reps);
          if (w > 0 && r > 0) {
            totalVolumeKg += w * r;
          }
        }
      });
    });

    if (completedSetsCount === 0) {
      Alert.alert(
        'Tamamlanan Set Yok',
        'Hiçbir seti tamamlandı olarak işaretlemediniz. Yine de bitirmek istiyor musunuz?',
        [
          { text: 'Antrenmana Dön', style: 'cancel' },
          { text: 'İptal Et', style: 'destructive', onPress: onCancelWorkout },
        ]
      );
      return;
    }

    const finishedAt = Date.now();
    const session: WorkoutSession = {
      id: `session-${finishedAt}`,
      dayId: day.id,
      dayName: day.dayName,
      programName: day.programName,
      startedAt,
      finishedAt,
      durationSeconds: Math.floor((finishedAt - startedAt) / 1000),
      totalVolumeKg: Math.round(totalVolumeKg * 10) / 10,
      completedSetsCount,
      exercises,
    };

    onFinishWorkout(session);
  };

  return (
    <View style={styles.container}>
      {/* Üst Canlı Bar */}
      <View style={styles.topBar}>
        <TouchableOpacity
          onPress={() =>
            Alert.alert('Antrenmanı İptal Et', 'Mevcut kayıtlar silinecek. Emin misiniz?', [
              { text: 'Hayır', style: 'cancel' },
              { text: 'Evet, Çık', style: 'destructive', onPress: onCancelWorkout },
            ])
          }
        >
          <Text style={styles.cancelText}>✕ İptal</Text>
        </TouchableOpacity>

        <View style={styles.timerBadge}>
          <Text style={styles.dayLabel}>{day.dayName}</Text>
          <Text style={styles.elapsedText}>⏱ {formatElapsed(elapsedSec)}</Text>
        </View>

        <TouchableOpacity style={styles.finishBtn} onPress={handleFinishPress}>
          <Text style={styles.finishBtnText}>Bitir</Text>
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
        {exercises.map((ex, exIdx) => {
          const prevSets = getPreviousExerciseSets(pastSessions, ex.name);
          return (
            <View key={`${ex.exerciseId}-${exIdx}`} style={styles.exerciseBox}>
              <View style={styles.exHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.exTitle}>
                    {exIdx + 1}. {ex.name}
                  </Text>
                  <Text style={styles.exTargetSub}>
                    Hedef: {ex.targetWeight} • {ex.sets.length}x{ex.targetReps} • RIR {ex.targetRir}
                    {ex.note ? ` (${ex.note})` : ''}
                  </Text>
                </View>
              </View>

              {/* Tablo Başlıkları */}
              <View style={styles.tableHeader}>
                <Text style={[styles.colHeader, { width: 32 }]}>Set</Text>
                <Text style={[styles.colHeader, { flex: 1.1 }]}>Önceki</Text>
                <Text style={[styles.colHeader, { flex: 1.3 }]}>Ağırlık</Text>
                <Text style={[styles.colHeader, { width: 54 }]}>Tekrar</Text>
                <Text style={[styles.colHeader, { width: 64 }]}>RIR</Text>
                <Text style={[styles.colHeader, { width: 40, textAlign: 'center' }]}>✓</Text>
              </View>

              {ex.sets.map((setItem, setIdx) => {
                const prev = prevSets[setIdx];
                const prevLabel = prev
                  ? `${prev.weight} x ${prev.reps}`
                  : '-';

                return (
                  <View
                    key={setItem.setNumber}
                    style={[styles.setRow, setItem.completed && styles.setRowCompleted]}
                  >
                    <View style={[styles.setNumBadge, { width: 32 }]}>
                      <Text style={styles.setNumText}>{setItem.setNumber}</Text>
                    </View>

                    <Text style={[styles.prevText, { flex: 1.1 }]} numberOfLines={1}>
                      {prevLabel}
                    </Text>

                    <TextInput
                      style={[styles.cellInput, { flex: 1.3 }]}
                      value={setItem.weight}
                      onChangeText={(val) => updateSetField(exIdx, setIdx, 'weight', val)}
                      placeholder="kg / BW"
                      placeholderTextColor="#484F58"
                    />

                    <TextInput
                      style={[styles.cellInput, { width: 54, textAlign: 'center' }]}
                      value={setItem.reps}
                      onChangeText={(val) => updateSetField(exIdx, setIdx, 'reps', val)}
                      keyboardType="numeric"
                      placeholder="0"
                      placeholderTextColor="#484F58"
                    />

                    <TouchableOpacity
                      style={[styles.rirChip, { width: 64 }]}
                      onPress={() => setRirPickerTarget({ exIndex: exIdx, setIndex: setIdx })}
                    >
                      <Text style={styles.rirChipText} numberOfLines={1}>
                        {setItem.rir}
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[
                        styles.checkBox,
                        setItem.completed && styles.checkBoxDone,
                      ]}
                      onPress={() => toggleSetComplete(exIdx, setIdx)}
                    >
                      <Text
                        style={[
                          styles.checkMark,
                          setItem.completed && styles.checkMarkDone,
                        ]}
                      >
                        ✓
                      </Text>
                    </TouchableOpacity>
                  </View>
                );
              })}

              <TouchableOpacity
                style={styles.addSetBtn}
                onPress={() => addSetToExercise(exIdx)}
              >
                <Text style={styles.addSetText}>+ Set Ekle</Text>
              </TouchableOpacity>
            </View>
          );
        })}

        <TouchableOpacity
          style={styles.addExtraExBtn}
          onPress={() => setAddExerciseModal(true)}
        >
          <Text style={styles.addExtraExText}>+ Antrenmana Ekstra Hareket Ekle</Text>
        </TouchableOpacity>
      </ScrollView>

      {/* Otomatik Dinlenme Sayacı */}
      <RestTimerBar
        endTimeMs={restEndTimeMs}
        totalDurationSec={restTotalSec}
        vibrationEnabled={settings.vibrationEnabled}
        soundEnabled={settings.soundEnabled}
        onAdjustSeconds={(delta) => {
          if (!restEndTimeMs) return;
          const nextEnd = Math.max(Date.now() + 1000, restEndTimeMs + delta * 1000);
          setRestEndTimeMs(nextEnd);
          setRestTotalSec((prev) => Math.max(10, prev + delta));
        }}
        onDismiss={() => setRestEndTimeMs(null)}
      />

      {/* Hızlı RIR Seçici Modal */}
      <Modal visible={rirPickerTarget !== null} transparent animationType="fade">
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setRirPickerTarget(null)}
        >
          <View style={styles.rirModalCard}>
            <Text style={styles.rirModalTitle}>RIR / Tükeniş Seç</Text>
            <View style={styles.rirGrid}>
              {RIR_OPTIONS.map((opt) => (
                <TouchableOpacity
                  key={opt}
                  style={styles.rirOptionBtn}
                  onPress={() => {
                    if (rirPickerTarget) {
                      updateSetField(
                        rirPickerTarget.exIndex,
                        rirPickerTarget.setIndex,
                        'rir',
                        opt
                      );
                    }
                    setRirPickerTarget(null);
                  }}
                >
                  <Text style={styles.rirOptionText}>{opt}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Canlı Ekstra Hareket Ekleme Modal */}
      <Modal visible={addExerciseModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.rirModalCard}>
            <Text style={styles.rirModalTitle}>Ekstra Hareket Ekle</Text>
            <TextInput
              style={styles.modalInput}
              value={extraExName}
              onChangeText={setExtraExName}
              placeholder="Hareket adı"
              placeholderTextColor="#6E7681"
            />
            <TextInput
              style={styles.modalInput}
              value={extraExWeight}
              onChangeText={setExtraExWeight}
              placeholder="Başlangıç ağırlığı (örn: 20 veya BW)"
              placeholderTextColor="#6E7681"
            />
            <TextInput
              style={styles.modalInput}
              value={extraExNote}
              onChangeText={setExtraExNote}
              placeholder="Not (opsiyonel)"
              placeholderTextColor="#6E7681"
            />
            <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 12 }}>
              <TouchableOpacity
                style={{ padding: 10 }}
                onPress={() => setAddExerciseModal(false)}
              >
                <Text style={{ color: '#8B949E', fontWeight: '700' }}>İptal</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.finishBtn}
                onPress={handleAddExtraExercise}
              >
                <Text style={styles.finishBtnText}>Ekle</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0B0D10' },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: '#161B22',
    borderBottomWidth: 1,
    borderBottomColor: '#21262D',
  },
  cancelText: { color: '#F85149', fontWeight: '700', fontSize: 14 },
  timerBadge: { alignItems: 'center' },
  dayLabel: { color: '#8B949E', fontSize: 11, fontWeight: '700' },
  elapsedText: {
    color: '#F0F6FC',
    fontSize: 17,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  finishBtn: {
    backgroundColor: '#22C55E',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
  },
  finishBtnText: { color: '#052E16', fontWeight: '900', fontSize: 14 },
  scroll: { flex: 1 },
  scrollContent: { padding: 12, paddingBottom: 40, gap: 14 },
  exerciseBox: {
    backgroundColor: '#161B22',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#21262D',
  },
  exHeader: { marginBottom: 10 },
  exTitle: { color: '#F0F6FC', fontSize: 16, fontWeight: '800' },
  exTargetSub: { color: '#8B949E', fontSize: 12, marginTop: 2 },
  tableHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingBottom: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#21262D',
  },
  colHeader: { color: '#6E7681', fontSize: 11, fontWeight: '700' },
  setRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 7,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(48, 54, 61, 0.4)',
  },
  setRowCompleted: {
    backgroundColor: 'rgba(34, 197, 94, 0.1)',
    borderRadius: 8,
    paddingHorizontal: 4,
  },
  setNumBadge: { alignItems: 'center', justifyContent: 'center' },
  setNumText: { color: '#C9D1D9', fontWeight: '800', fontSize: 13 },
  prevText: { color: '#8B949E', fontSize: 11 },
  cellInput: {
    backgroundColor: '#0D1117',
    borderWidth: 1,
    borderColor: '#30363D',
    borderRadius: 7,
    color: '#F0F6FC',
    paddingHorizontal: 8,
    paddingVertical: 7,
    fontSize: 13,
    fontWeight: '700',
  },
  rirChip: {
    backgroundColor: '#21262D',
    borderRadius: 7,
    paddingVertical: 8,
    paddingHorizontal: 4,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#30363D',
  },
  rirChipText: { color: '#FCA5A5', fontSize: 11, fontWeight: '800' },
  checkBox: {
    width: 38,
    height: 36,
    borderRadius: 8,
    backgroundColor: '#21262D',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#30363D',
  },
  checkBoxDone: {
    backgroundColor: '#22C55E',
    borderColor: '#22C55E',
  },
  checkMark: { color: '#6E7681', fontSize: 16, fontWeight: '900' },
  checkMarkDone: { color: '#052E16' },
  addSetBtn: {
    marginTop: 10,
    paddingVertical: 8,
    alignItems: 'center',
    backgroundColor: '#0D1117',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#21262D',
  },
  addSetText: { color: '#58A6FF', fontWeight: '700', fontSize: 13 },
  addExtraExBtn: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#30363D',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  addExtraExText: { color: '#8B949E', fontWeight: '700' },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.75)',
    justifyContent: 'center',
    padding: 20,
  },
  rirModalCard: {
    backgroundColor: '#161B22',
    borderRadius: 14,
    padding: 18,
    borderWidth: 1,
    borderColor: '#30363D',
  },
  rirModalTitle: { color: '#F0F6FC', fontSize: 16, fontWeight: '800', marginBottom: 12 },
  rirGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  rirOptionBtn: {
    width: '30%',
    backgroundColor: '#21262D',
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#30363D',
  },
  rirOptionText: { color: '#F0F6FC', fontWeight: '800', fontSize: 14 },
  modalInput: {
    backgroundColor: '#0D1117',
    borderWidth: 1,
    borderColor: '#30363D',
    borderRadius: 8,
    color: '#F0F6FC',
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 10,
  },
});
