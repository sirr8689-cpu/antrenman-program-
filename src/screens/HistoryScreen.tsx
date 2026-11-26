import React, { useState, useMemo } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet } from 'react-native';
import Svg, { Polyline, Circle, Line } from 'react-native-svg';
import { WorkoutSession } from '../types';
import { parseNumericWeight } from '../storage/storage';

interface HistoryScreenProps {
  sessions: WorkoutSession[];
}

export const HistoryScreen: React.FC<HistoryScreenProps> = ({ sessions }) => {
  const sortedSessions = useMemo(
    () => [...sessions].sort((a, b) => b.finishedAt - a.finishedAt),
    [sessions]
  );

  const uniqueExercises = useMemo(() => {
    const names = new Set<string>();
    sortedSessions.forEach((s) => s.exercises.forEach((e) => names.add(e.name)));
    return Array.from(names);
  }, [sortedSessions]);

  const [selectedExercise, setSelectedExercise] = useState<string>(uniqueExercises[0] || '');

  const chartPoints = useMemo(() => {
    const targetName = selectedExercise || uniqueExercises[0];
    if (!targetName) return [];
    const chronological = [...sortedSessions].reverse();
    const points: { dateLabel: string; maxWeight: number; rawLabel: string }[] = [];

    chronological.forEach((s) => {
      const ex = s.exercises.find((e) => e.name === targetName);
      if (!ex) return;
      const completed = ex.sets.filter((st) => st.completed);
      if (completed.length === 0) return;
      let maxW = 0;
      let label = completed[0].weight;
      completed.forEach((st) => {
        const num = parseNumericWeight(st.weight);
        if (num >= maxW) {
          maxW = num;
          label = `${st.weight} x ${st.reps}`;
        }
      });
      const d = new Date(s.finishedAt);
      points.push({
        dateLabel: `${d.getDate()}/${d.getMonth() + 1}`,
        maxWeight: maxW,
        rawLabel: label,
      });
    });

    return points;
  }, [sortedSessions, selectedExercise, uniqueExercises]);

  const formatDuration = (sec: number) => {
    const mins = Math.round(sec / 60);
    return `${mins} dk`;
  };

  if (sortedSessions.length === 0) {
    return (
      <View style={styles.emptyContainer}>
        <Text style={styles.emptyTitle}>Henüz Kayıtlı Antrenman Yok</Text>
        <Text style={styles.emptySub}>
          Program sekmesinden bir gün seçip "Antrenmanı Başlat" dediğinde kayıtların ve gelişim
          grafiklerin burada görünecek.
        </Text>
      </View>
    );
  }

  const maxVal = Math.max(...chartPoints.map((p) => p.maxWeight), 1);
  const minVal = Math.min(...chartPoints.map((p) => p.maxWeight), 0);
  const span = Math.max(maxVal - minVal, 1);

  const svgWidth = 300;
  const svgHeight = 110;
  const polylineCoords = chartPoints
    .map((pt, idx) => {
      const x =
        chartPoints.length === 1
          ? svgWidth / 2
          : 16 + (idx / (chartPoints.length - 1)) * (svgWidth - 32);
      const y = svgHeight - 16 - ((pt.maxWeight - minVal) / span) * (svgHeight - 32);
      return `${x},${y}`;
    })
    .join(' ');

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.pageTitle}>Geçmiş & Gelişim</Text>

      {/* Gelişim Grafiği Kartı */}
      {uniqueExercises.length > 0 && (
        <View style={styles.chartCard}>
          <Text style={styles.sectionLabel}>EGZERSİZ BAZLI GELİŞİM</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={{ marginVertical: 8 }}
            contentContainerStyle={{ gap: 8 }}
          >
            {uniqueExercises.map((name) => {
              const active = (selectedExercise || uniqueExercises[0]) === name;
              return (
                <TouchableOpacity
                  key={name}
                  style={[styles.exPill, active && styles.exPillActive]}
                  onPress={() => setSelectedExercise(name)}
                >
                  <Text style={[styles.exPillText, active && styles.exPillTextActive]}>{name}</Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {chartPoints.length > 0 ? (
            <View style={styles.svgBox}>
              <Svg width="100%" height={svgHeight} viewBox={`0 0 ${svgWidth} ${svgHeight}`}>
                <Line
                  x1="12"
                  y1={svgHeight - 16}
                  x2={svgWidth - 12}
                  y2={svgHeight - 16}
                  stroke="#30363D"
                  strokeWidth="1"
                />
                {chartPoints.length > 1 && (
                  <Polyline
                    fill="none"
                    stroke="#22C55E"
                    strokeWidth="3"
                    points={polylineCoords}
                  />
                )}
                {chartPoints.map((pt, idx) => {
                  const x =
                    chartPoints.length === 1
                      ? svgWidth / 2
                      : 16 + (idx / (chartPoints.length - 1)) * (svgWidth - 32);
                  const y =
                    svgHeight - 16 - ((pt.maxWeight - minVal) / span) * (svgHeight - 32);
                  return <Circle key={idx} cx={x} cy={y} r="4.5" fill="#22C55E" />;
                })}
              </Svg>
              <View style={styles.chartLabelsRow}>
                {chartPoints.map((pt, i) => (
                  <Text key={i} style={styles.chartTickText}>
                    {pt.dateLabel}: {pt.rawLabel}
                  </Text>
                ))}
              </View>
            </View>
          ) : (
            <Text style={styles.noChartData}>Bu hareket için sayısal veri bulunamadı.</Text>
          )}
        </View>
      )}

      {/* Antrenman Listesi */}
      <Text style={styles.sectionLabel}>TAMAMLANAN ANTRENMANLAR ({sortedSessions.length})</Text>
      {sortedSessions.map((session) => {
        const dateStr = new Date(session.finishedAt).toLocaleDateString('tr-TR', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        });
        return (
          <View key={session.id} style={styles.sessionCard}>
            <View style={styles.sessionTop}>
              <Text style={styles.sessionDay}>{session.dayName}</Text>
              <Text style={styles.sessionDate}>{dateStr}</Text>
            </View>
            <View style={styles.statsRow}>
              <Text style={styles.statChip}>⏱ {formatDuration(session.durationSeconds)}</Text>
              <Text style={styles.statChip}>✓ {session.completedSetsCount} Set</Text>
              <Text style={styles.statChip}>⚖️ {session.totalVolumeKg} kg Tonaj</Text>
            </View>
            <View style={{ marginTop: 8, gap: 4 }}>
              {session.exercises.map((ex, i) => {
                const doneSets = ex.sets.filter((s) => s.completed);
                if (doneSets.length === 0) return null;
                return (
                  <Text key={i} style={styles.sessionExLine}>
                    • {ex.name}:{' '}
                    {doneSets.map((s) => `${s.weight}x${s.reps} (${s.rir})`).join(', ')}
                  </Text>
                );
              })}
            </View>
          </View>
        );
      })}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0B0D10' },
  content: { padding: 16, paddingBottom: 40, gap: 12 },
  pageTitle: { color: '#F0F6FC', fontSize: 22, fontWeight: '800' },
  sectionLabel: { color: '#8B949E', fontSize: 11, fontWeight: '800', letterSpacing: 0.7 },
  chartCard: {
    backgroundColor: '#161B22',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#21262D',
  },
  exPill: {
    backgroundColor: '#0D1117',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#30363D',
  },
  exPillActive: { borderColor: '#22C55E', backgroundColor: 'rgba(34, 197, 94, 0.14)' },
  exPillText: { color: '#8B949E', fontSize: 12, fontWeight: '700' },
  exPillTextActive: { color: '#22C55E' },
  svgBox: { marginTop: 6 },
  chartLabelsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  chartTickText: { color: '#C9D1D9', fontSize: 11 },
  noChartData: { color: '#6E7681', fontSize: 12, marginTop: 8 },
  sessionCard: {
    backgroundColor: '#161B22',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#21262D',
  },
  sessionTop: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  sessionDay: { color: '#22C55E', fontWeight: '800', fontSize: 15 },
  sessionDate: { color: '#8B949E', fontSize: 12 },
  statsRow: { flexDirection: 'row', gap: 10, flexWrap: 'wrap' },
  statChip: {
    backgroundColor: '#0D1117',
    color: '#E6EDF3',
    fontSize: 12,
    fontWeight: '700',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  sessionExLine: { color: '#C9D1D9', fontSize: 12 },
  emptyContainer: {
    flex: 1,
    backgroundColor: '#0B0D10',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 28,
  },
  emptyTitle: { color: '#F0F6FC', fontSize: 18, fontWeight: '800', marginBottom: 8 },
  emptySub: { color: '#8B949E', fontSize: 14, textAlign: 'center', lineHeight: 20 },
});
