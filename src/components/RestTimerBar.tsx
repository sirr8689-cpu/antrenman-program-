import React, { useEffect, useState, useRef } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Vibration, Platform } from 'react-native';
import * as Haptics from 'expo-haptics';
import * as Notifications from 'expo-notifications';

interface RestTimerBarProps {
  endTimeMs: number | null;
  totalDurationSec: number;
  vibrationEnabled: boolean;
  soundEnabled: boolean;
  onAdjustSeconds: (deltaSec: number) => void;
  onDismiss: () => void;
}

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export const RestTimerBar: React.FC<RestTimerBarProps> = ({
  endTimeMs,
  totalDurationSec,
  vibrationEnabled,
  soundEnabled,
  onAdjustSeconds,
  onDismiss,
}) => {
  const [remainingSec, setRemainingSec] = useState<number>(0);
  const completedRef = useRef<boolean>(false);
  const notifIdRef = useRef<string | null>(null);

  useEffect(() => {
    completedRef.current = false;
    if (!endTimeMs) {
      setRemainingSec(0);
      if (notifIdRef.current) {
        Notifications.cancelScheduledNotificationAsync(notifIdRef.current).catch(() => {});
        notifIdRef.current = null;
      }
      return;
    }

    const scheduleBgNotification = async () => {
      try {
        if (notifIdRef.current) {
          await Notifications.cancelScheduledNotificationAsync(notifIdRef.current);
        }
        const secondsFromNow = Math.max(1, Math.round((endTimeMs - Date.now()) / 1000));
        const id = await Notifications.scheduleNotificationAsync({
          content: {
            title: 'Dinlenme Bitti!',
            body: 'Sıradaki sete geçme zamanı.',
            sound: soundEnabled ? 'default' : undefined,
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
            seconds: secondsFromNow,
          },
        });
        notifIdRef.current = id;
      } catch {
        // Notification permissions may be restricted on some devices
      }
    };

    scheduleBgNotification();

    const updateTick = () => {
      const diffMs = endTimeMs - Date.now();
      const left = Math.max(0, Math.ceil(diffMs / 1000));
      setRemainingSec(left);

      if (left <= 0 && !completedRef.current) {
        completedRef.current = true;
        if (vibrationEnabled) {
          if (Platform.OS === 'android') {
            Vibration.vibrate([0, 350, 150, 350]);
          } else {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          }
        }
        onDismiss();
      }
    };

    updateTick();
    const interval = setInterval(updateTick, 250);
    return () => clearInterval(interval);
  }, [endTimeMs, vibrationEnabled, soundEnabled]);

  if (!endTimeMs) return null;

  const mins = Math.floor(remainingSec / 60);
  const secs = remainingSec % 60;
  const formatted = `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  const progress = totalDurationSec > 0 ? Math.min(1, Math.max(0, remainingSec / totalDurationSec)) : 0;

  return (
    <View style={styles.container}>
      <View style={[styles.progressFill, { width: `${progress * 100}%` }]} />
      <View style={styles.content}>
        <View>
          <Text style={styles.label}>DİNLENME SAYACI</Text>
          <Text style={styles.timerText}>{formatted}</Text>
        </View>

        <View style={styles.actions}>
          <TouchableOpacity style={styles.adjustBtn} onPress={() => onAdjustSeconds(-15)}>
            <Text style={styles.adjustText}>-15 sn</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.adjustBtn} onPress={() => onAdjustSeconds(30)}>
            <Text style={styles.adjustText}>+30 sn</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.skipBtn}
            onPress={() => {
              if (notifIdRef.current) {
                Notifications.cancelScheduledNotificationAsync(notifIdRef.current).catch(() => {});
              }
              onDismiss();
            }}
          >
            <Text style={styles.skipText}>Atla</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#161B22',
    borderTopWidth: 1,
    borderTopColor: '#22C55E',
    overflow: 'hidden',
  },
  progressFill: {
    position: 'absolute',
    top: 0,
    left: 0,
    bottom: 0,
    backgroundColor: 'rgba(34, 197, 94, 0.16)',
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  label: {
    color: '#86EFAC',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  timerText: {
    color: '#FFFFFF',
    fontSize: 26,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  adjustBtn: {
    backgroundColor: '#21262D',
    borderWidth: 1,
    borderColor: '#30363D',
    paddingHorizontal: 11,
    paddingVertical: 9,
    borderRadius: 8,
  },
  adjustText: {
    color: '#E6EDF3',
    fontWeight: '700',
    fontSize: 13,
  },
  skipBtn: {
    backgroundColor: '#22C55E',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 8,
  },
  skipText: {
    color: '#052E16',
    fontWeight: '800',
    fontSize: 13,
  },
});
