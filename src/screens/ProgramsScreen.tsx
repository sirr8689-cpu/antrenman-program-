import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Modal,
  TextInput,
  Alert,
} from 'react-native';
import { WorkoutDay, ProgramExercise } from '../types';

interface ProgramsScreenProps {
  days: WorkoutDay[];
  onUpdateDays: (updated: WorkoutDay[]) => void;
  onStartWorkout: (day: WorkoutDay) => void;
}

export const ProgramsScreen: React.FC<ProgramsScreenProps> = ({
  days,
  onUpdateDays,
  onStartWorkout,
}) => {
  const [selectedDayId, setSelectedDayId] = useState<string>(days[0]?.id || '');
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [newDayModalVisible, setNewDayModalVisible] = useState(false);

  const [newProgramName, setNewProgramName] = useState("Guray's Hypertrophy Max");
  const [newDayName, setNewDayName] = useState('');

  const [editingExercise, setEditingExercise] = useState<ProgramExercise | null>(null);
  const [exName, setExName] = useState('');
  const [exWeight, setExWeight] = useState('');
  const [exNote, setExNote] = useState('');
  const [exSets, setExSets] = useState('2');
  const [exReps, setExReps] = useState('6-8');
  const [exRir, setExRir] = useState('Failure');

  const activeDay = days.find((d) => d.id === selectedDayId) || days[0];

  const openAddExerciseModal = () => {
    setEditingExercise(null);
    setExName('');
    setExWeight('');
    setExNote('');
    setExSets('2');
    setExReps('6-8');
    setExRir('Failure');
    setEditModalVisible(true);
  };

  const openEditExerciseModal = (ex: ProgramExercise) => {
    setEditingExercise(ex);
    setExName(ex.name);
    setExWeight(ex.targetWeight);
    setExNote(ex.note || '');
    setExSets(String(ex.sets));
    setExReps(ex.targetReps);
    setExRir(ex.targetRir);
    setEditModalVisible(true);
  };

  const saveExercise = () => {
    if (!activeDay || !exName.trim()) {
      Alert.alert('Eksik Bilgi', 'Hareket adını girmelisiniz.');
      return;
    }
    const parsedSets = Math.max(1, parseInt(exSets, 10) || 2);
    const payload: ProgramExercise = {
      id: editingExercise ? editingExercise.id : `ex-${Date.now()}`,
      name: exName.trim(),
      targetWeight: exWeight.trim() || 'BW',
      note: exNote.trim() || undefined,
      sets: parsedSets,
      targetReps: exReps.trim() || '6-8',
      targetRir: exRir.trim() || '1',
    };

    const updatedDays = days.map((d) => {
      if (d.id !== activeDay.id) return d;
      if (editingExercise) {
        return {
          ...d,
          exercises: d.exercises.map((item) => (item.id === editingExercise.id ? payload : item)),
        };
      }
      return {
        ...d,
        exercises: [...d.exercises, payload],
      };
    });

    onUpdateDays(updatedDays);
    setEditModalVisible(false);
  };

  const deleteExercise = (exId: string) => {
    if (!activeDay) return;
    Alert.alert('Hareketi Sil', 'Bu hareketi programdan kaldırmak istiyor musunuz?', [
      { text: 'Vazgeç', style: 'cancel' },
      {
        text: 'Sil',
        style: 'destructive',
        onPress: () => {
          const updated = days.map((d) =>
            d.id === activeDay.id
              ? { ...d, exercises: d.exercises.filter((e) => e.id !== exId) }
              : d
          );
          onUpdateDays(updated);
        },
      },
    ]);
  };

  const moveExercise = (index: number, direction: -1 | 1) => {
    if (!activeDay) return;
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= activeDay.exercises.length) return;
    const copy = [...activeDay.exercises];
    const [removed] = copy.splice(index, 1);
    copy.splice(targetIdx, 0, removed);
    const updated = days.map((d) => (d.id === activeDay.id ? { ...d, exercises: copy } : d));
    onUpdateDays(updated);
  };

  const handleCreateDay = () => {
    if (!newDayName.trim()) {
      Alert.alert('Eksik Bilgi', 'Gün adını girin (örn: CUMARTESİ veya ÜST VÜCUT).');
      return;
    }
    const created: WorkoutDay = {
      id: `day-${Date.now()}`,
      programName: newProgramName.trim() || 'Özel Program',
      dayName: newDayName.trim().toUpperCase(),
      exercises: [],
    };
    const next = [...days, created];
    onUpdateDays(next);
    setSelectedDayId(created.id);
    setNewDayName('');
    setNewDayModalVisible(false);
  };

  const handleDeleteDay = (dayId: string) => {
    if (days.length <= 1) {
      Alert.alert('Uyarı', 'En az 1 antrenman günü kalmalıdır.');
      return;
    }
    Alert.alert('Günü Sil', 'Bu antrenman gününü silmek istediğinize emin misiniz?', [
      { text: 'İptal', style: 'cancel' },
      {
        text: 'Sil',
        style: 'destructive',
        onPress: () => {
          const filtered = days.filter((d) => d.id !== dayId);
          onUpdateDays(filtered);
          setSelectedDayId(filtered[0].id);
        },
      },
    ]);
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View>
          <Text style={styles.programSubtitle}>
            {activeDay?.programName || "Guray's Hypertrophy Max"}
          </Text>
          <Text style={styles.headerTitle}>Antrenman Programı</Text>
        </View>
        <TouchableOpacity style={styles.newDayBtn} onPress={() => setNewDayModalVisible(true)}>
          <Text style={styles.newDayBtnText}>+ Gün Ekle</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.tabsRow}
        contentContainerStyle={styles.tabsContent}
      >
        {days.map((day) => {
          const isSelected = activeDay?.id === day.id;
          return (
            <TouchableOpacity
              key={day.id}
              style={[styles.dayTab, isSelected && styles.dayTabActive]}
              onPress={() => setSelectedDayId(day.id)}
              onLongPress={() => handleDeleteDay(day.id)}
            >
              <Text style={[styles.dayTabText, isSelected && styles.dayTabTextActive]}>
                {day.dayName}
              </Text>
              <Text style={styles.dayTabCount}>{day.exercises.length} hareket</Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {activeDay && (
        <ScrollView style={styles.listArea} contentContainerStyle={styles.listContent}>
          <TouchableOpacity
            style={styles.startHeroBtn}
            onPress={() => onStartWorkout(activeDay)}
            activeOpacity={0.85}
          >
            <Text style={styles.startHeroBtnText}>▶ ANTRENMANI BAŞLAT ({activeDay.dayName})</Text>
          </TouchableOpacity>

          {activeDay.exercises.map((ex, idx) => (
            <View key={ex.id} style={styles.exerciseCard}>
              <View style={styles.cardTopRow}>
                <View style={styles.titleBlock}>
                  <Text style={styles.exerciseIndex}>{idx + 1}.</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.exerciseName}>{ex.name}</Text>
                    {ex.note ? <Text style={styles.noteBadge}>Not: {ex.note}</Text> : null}
                  </View>
                </View>

                <View style={styles.orderControls}>
                  <TouchableOpacity
                    style={styles.iconBtn}
                    onPress={() => moveExercise(idx, -1)}
                    disabled={idx === 0}
                  >
                    <Text style={[styles.iconBtnText, idx === 0 && styles.disabledText]}>▲</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.iconBtn}
                    onPress={() => moveExercise(idx, 1)}
                    disabled={idx === activeDay.exercises.length - 1}
                  >
                    <Text
                      style={[
                        styles.iconBtnText,
                        idx === activeDay.exercises.length - 1 && styles.disabledText,
                      ]}
                    >
                      ▼
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>

              <View style={styles.metaRow}>
                <View style={styles.pill}>
                  <Text style={styles.pillLabel}>Hedef:</Text>
                  <Text style={styles.pillValue}>{ex.targetWeight}</Text>
                </View>
                <View style={styles.pill}>
                  <Text style={styles.pillValue}>
                    {ex.sets} Set x {ex.targetReps}
                  </Text>
                </View>
                <View style={[styles.pill, styles.rirPill]}>
                  <Text style={styles.rirPillText}>RIR {ex.targetRir}</Text>
                </View>
              </View>

              <View style={styles.cardFooter}>
                <TouchableOpacity onPress={() => openEditExerciseModal(ex)}>
                  <Text style={styles.editLink}>Düzenle</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => deleteExercise(ex.id)}>
                  <Text style={styles.deleteLink}>Sil</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))}

          <TouchableOpacity style={styles.addExerciseBtn} onPress={openAddExerciseModal}>
            <Text style={styles.addExerciseText}>+ Bu Güne Hareket Ekle</Text>
          </TouchableOpacity>
        </ScrollView>
      )}

      {/* Hareket Ekle / Düzenle Modal */}
      <Modal visible={editModalVisible} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>
              {editingExercise ? 'Hareketi Düzenle' : 'Yeni Hareket Ekle'}
            </Text>

            <Text style={styles.inputLabel}>Hareket Adı</Text>
            <TextInput
              style={styles.input}
              value={exName}
              onChangeText={setExName}
              placeholder="Örn: Leg Press"
              placeholderTextColor="#6E7681"
            />

            <View style={styles.rowInputs}>
              <View style={{ flex: 1 }}>
                <Text style={styles.inputLabel}>Hedef Ağırlık</Text>
                <TextInput
                  style={styles.input}
                  value={exWeight}
                  onChangeText={setExWeight}
                  placeholder="260 kg / BW / Full Stack"
                  placeholderTextColor="#6E7681"
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.inputLabel}>Not (Opsiyonel)</Text>
                <TextInput
                  style={styles.input}
                  value={exNote}
                  onChangeText={setExNote}
                  placeholder="Tek Kol / Kablo"
                  placeholderTextColor="#6E7681"
                />
              </View>
            </View>

            <View style={styles.rowInputs}>
              <View style={{ flex: 1 }}>
                <Text style={styles.inputLabel}>Set Sayısı</Text>
                <TextInput
                  style={styles.input}
                  value={exSets}
                  onChangeText={setExSets}
                  keyboardType="numeric"
                  placeholder="2"
                  placeholderTextColor="#6E7681"
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.inputLabel}>Hedef Tekrar</Text>
                <TextInput
                  style={styles.input}
                  value={exReps}
                  onChangeText={setExReps}
                  placeholder="6-8"
                  placeholderTextColor="#6E7681"
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.inputLabel}>Hedef RIR</Text>
                <TextInput
                  style={styles.input}
                  value={exRir}
                  onChangeText={setExRir}
                  placeholder="Failure"
                  placeholderTextColor="#6E7681"
                />
              </View>
            </View>

            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => setEditModalVisible(false)}
              >
                <Text style={styles.cancelBtnText}>İptal</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.saveBtn} onPress={saveExercise}>
                <Text style={styles.saveBtnText}>Kaydet</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Yeni Gün Ekle Modal */}
      <Modal visible={newDayModalVisible} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Yeni Antrenman Günü</Text>
            <Text style={styles.inputLabel}>Program Adı</Text>
            <TextInput
              style={styles.input}
              value={newProgramName}
              onChangeText={setNewProgramName}
              placeholder="Guray's Hypertrophy Max"
              placeholderTextColor="#6E7681"
            />
            <Text style={styles.inputLabel}>Gün Adı</Text>
            <TextInput
              style={styles.input}
              value={newDayName}
              onChangeText={setNewDayName}
              placeholder="Örn: CUMARTESİ veya ÜST VÜCUT"
              placeholderTextColor="#6E7681"
            />
            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => setNewDayModalVisible(false)}
              >
                <Text style={styles.cancelBtnText}>İptal</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.saveBtn} onPress={handleCreateDay}>
                <Text style={styles.saveBtnText}>Oluştur</Text>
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
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 10,
  },
  programSubtitle: { color: '#22C55E', fontSize: 12, fontWeight: '700', letterSpacing: 0.5 },
  headerTitle: { color: '#F0F6FC', fontSize: 22, fontWeight: '800' },
  newDayBtn: {
    backgroundColor: '#161B22',
    borderWidth: 1,
    borderColor: '#30363D',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  newDayBtnText: { color: '#E6EDF3', fontWeight: '700', fontSize: 13 },
  tabsRow: { maxHeight: 62, borderBottomWidth: 1, borderBottomColor: '#21262D' },
  tabsContent: { paddingHorizontal: 16, gap: 10, alignItems: 'center' },
  dayTab: {
    backgroundColor: '#161B22',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#21262D',
  },
  dayTabActive: {
    backgroundColor: 'rgba(34, 197, 94, 0.14)',
    borderColor: '#22C55E',
  },
  dayTabText: { color: '#8B949E', fontWeight: '800', fontSize: 14 },
  dayTabTextActive: { color: '#22C55E' },
  dayTabCount: { color: '#6E7681', fontSize: 11, marginTop: 1 },
  listArea: { flex: 1 },
  listContent: { padding: 16, paddingBottom: 40, gap: 12 },
  startHeroBtn: {
    backgroundColor: '#22C55E',
    paddingVertical: 15,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 4,
  },
  startHeroBtnText: { color: '#052E16', fontSize: 15, fontWeight: '900', letterSpacing: 0.4 },
  exerciseCard: {
    backgroundColor: '#161B22',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#21262D',
  },
  cardTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  titleBlock: { flexDirection: 'row', flex: 1, gap: 8 },
  exerciseIndex: { color: '#22C55E', fontWeight: '800', fontSize: 16 },
  exerciseName: { color: '#F0F6FC', fontWeight: '700', fontSize: 16 },
  noteBadge: {
    color: '#FBBF24',
    fontSize: 12,
    fontWeight: '600',
    marginTop: 2,
  },
  orderControls: { flexDirection: 'row', gap: 6 },
  iconBtn: {
    backgroundColor: '#21262D',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  iconBtnText: { color: '#C9D1D9', fontSize: 12, fontWeight: '700' },
  disabledText: { color: '#484F58' },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  pill: {
    flexDirection: 'row',
    backgroundColor: '#0D1117',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
    gap: 4,
    borderWidth: 1,
    borderColor: '#21262D',
  },
  pillLabel: { color: '#8B949E', fontSize: 12 },
  pillValue: { color: '#E6EDF3', fontSize: 12, fontWeight: '700' },
  rirPill: { borderColor: 'rgba(248, 113, 113, 0.4)', backgroundColor: 'rgba(248, 113, 113, 0.1)' },
  rirPillText: { color: '#FCA5A5', fontSize: 12, fontWeight: '700' },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 16,
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#21262D',
  },
  editLink: { color: '#58A6FF', fontSize: 13, fontWeight: '600' },
  deleteLink: { color: '#F85149', fontSize: 13, fontWeight: '600' },
  addExerciseBtn: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#30363D',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 4,
  },
  addExerciseText: { color: '#8B949E', fontWeight: '700', fontSize: 14 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.75)',
    justifyContent: 'center',
    padding: 16,
  },
  modalCard: {
    backgroundColor: '#161B22',
    borderRadius: 14,
    padding: 18,
    borderWidth: 1,
    borderColor: '#30363D',
  },
  modalTitle: { color: '#F0F6FC', fontSize: 18, fontWeight: '800', marginBottom: 12 },
  inputLabel: { color: '#8B949E', fontSize: 12, fontWeight: '600', marginBottom: 4, marginTop: 8 },
  input: {
    backgroundColor: '#0D1117',
    borderWidth: 1,
    borderColor: '#30363D',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: '#F0F6FC',
    fontSize: 14,
  },
  rowInputs: { flexDirection: 'row', gap: 10 },
  modalButtons: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 18 },
  cancelBtn: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 8 },
  cancelBtnText: { color: '#8B949E', fontWeight: '700' },
  saveBtn: { backgroundColor: '#22C55E', paddingHorizontal: 18, paddingVertical: 10, borderRadius: 8 },
  saveBtnText: { color: '#052E16', fontWeight: '800' },
});
