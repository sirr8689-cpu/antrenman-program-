import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Switch,
  TextInput,
  StyleSheet,
  Alert,
} from 'react-native';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';
import { AppSettings, WorkoutDay, WorkoutSession, BackupPayload } from '../types';
import { buildBackupPayload } from '../storage/storage';
import { INITIAL_WORKOUT_DAYS } from '../data/seedProgram';

interface SettingsScreenProps {
  settings: AppSettings;
  days: WorkoutDay[];
  sessions: WorkoutSession[];
  onUpdateSettings: (next: AppSettings) => void;
  onRestoreBackup: (payload: BackupPayload) => void;
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  settings,
  days,
  sessions,
  onUpdateSettings,
  onRestoreBackup,
}) => {
  const [restInput, setRestInput] = useState(String(settings.defaultRestSeconds));

  const handleSaveRestSeconds = () => {
    const parsed = Math.max(15, Math.min(600, parseInt(restInput, 10) || 150));
    setRestInput(String(parsed));
    onUpdateSettings({ ...settings, defaultRestSeconds: parsed });
    Alert.alert('Kaydedildi', `Varsayılan dinlenme süresi ${parsed} saniye olarak ayarlandı.`);
  };

  const handleExportJson = async () => {
    try {
      const payload = buildBackupPayload(days, sessions, settings);
      const jsonStr = JSON.stringify(payload, null, 2);
      const fileName = `hypertrophy-max-yedek-${new Date().toISOString().slice(0, 10)}.json`;
      const fileUri = `${FileSystem.cacheDirectory}${fileName}`;
      await FileSystem.writeAsStringAsync(fileUri, jsonStr, {
        encoding: FileSystem.EncodingType.UTF8,
      });

      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(fileUri, {
          mimeType: 'application/json',
          dialogTitle: 'Antrenman Yedeğini Paylaş / Kaydet',
        });
      } else {
        Alert.alert('Yedek Oluşturuldu', `Dosya yolu: ${fileUri}`);
      }
    } catch (err) {
      Alert.alert('Hata', 'JSON yedeği oluşturulurken bir sorun oluştu.');
    }
  };

  const handleImportJson = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: 'application/json',
        copyToCacheDirectory: true,
      });

      if (result.canceled || !result.assets || result.assets.length === 0) return;

      const fileUri = result.assets[0].uri;
      const content = await FileSystem.readAsStringAsync(fileUri, {
        encoding: FileSystem.EncodingType.UTF8,
      });
      const parsed: BackupPayload = JSON.parse(content);

      if (!Array.isArray(parsed.days) || !Array.isArray(parsed.sessions)) {
        Alert.alert('Geçersiz Dosya', 'Seçilen JSON dosyası geçerli bir yedek formatında değil.');
        return;
      }

      onRestoreBackup(parsed);
      Alert.alert('Başarılı', 'Tüm antrenman programları ve geçmiş kayıtlar geri yüklendi.');
    } catch {
      Alert.alert('Hata', 'Yedek dosyası okunamadı.');
    }
  };

  const handleResetDefaultProgram = () => {
    Alert.alert(
      'Varsayılan Programa Dön',
      "Guray's Hypertrophy Max (3 Günlük) orijinal listesi geri yüklenecek. Geçmiş antrenmanlarınız korunur.",
      [
        { text: 'İptal', style: 'cancel' },
        {
          text: 'Sıfırla',
          onPress: () => {
            onRestoreBackup({
              version: 1,
              exportedAt: new Date().toISOString(),
              days: INITIAL_WORKOUT_DAYS,
              sessions,
              settings,
            });
            Alert.alert('Tamamlandı', 'Orijinal program geri yüklendi.');
          },
        },
      ]
    );
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.pageTitle}>Ayarlar & Yedekleme</Text>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Dinlenme Sayacı & Ekran</Text>

        <Text style={styles.label}>Varsayılan Dinlenme Süresi (Saniye)</Text>
        <View style={styles.row}>
          <TextInput
            style={styles.input}
            value={restInput}
            onChangeText={setRestInput}
            keyboardType="numeric"
          />
          <TouchableOpacity style={styles.primaryBtn} onPress={handleSaveRestSeconds}>
            <Text style={styles.primaryBtnText}>Uygula</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.switchRow}>
          <Text style={styles.switchLabel}>Antrenmanda Ekranı Açık Tut</Text>
          <Switch
            value={settings.keepScreenAwake}
            onValueChange={(val) => onUpdateSettings({ ...settings, keepScreenAwake: val })}
            trackColor={{ true: '#22C55E', false: '#30363D' }}
          />
        </View>

        <View style={styles.switchRow}>
          <Text style={styles.switchLabel}>Sayaç Bitiminde Titreşim</Text>
          <Switch
            value={settings.vibrationEnabled}
            onValueChange={(val) => onUpdateSettings({ ...settings, vibrationEnabled: val })}
            trackColor={{ true: '#22C55E', false: '#30363D' }}
          />
        </View>

        <View style={styles.switchRow}>
          <Text style={styles.switchLabel}>Arka Plan Bildirim Sesi</Text>
          <Switch
            value={settings.soundEnabled}
            onValueChange={(val) => onUpdateSettings({ ...settings, soundEnabled: val })}
            trackColor={{ true: '#22C55E', false: '#30363D' }}
          />
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>JSON Veri Yedekleme (%100 Çevrimdışı)</Text>
        <Text style={styles.desc}>
          Yeni bir APK sürümü kurmadan önce verilerinizi JSON olarak dışa aktarın; kurulumdan
          sonra tek dokunuşla geri yükleyin.
        </Text>

        <TouchableOpacity style={styles.exportBtn} onPress={handleExportJson}>
          <Text style={styles.exportBtnText}>⬆ Verileri JSON Olarak Dışa Aktar (Export)</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.importBtn} onPress={handleImportJson}>
          <Text style={styles.importBtnText}>⬇ JSON Yedeğinden Geri Yükle (Import)</Text>
        </TouchableOpacity>
      </View>

      <TouchableOpacity style={styles.resetBtn} onPress={handleResetDefaultProgram}>
        <Text style={styles.resetBtnText}>Orijinal 3 Günlük Programı Geri Yükle</Text>
      </TouchableOpacity>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0B0D10' },
  content: { padding: 16, paddingBottom: 40, gap: 14 },
  pageTitle: { color: '#F0F6FC', fontSize: 22, fontWeight: '800' },
  card: {
    backgroundColor: '#161B22',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#21262D',
    gap: 12,
  },
  cardTitle: { color: '#F0F6FC', fontSize: 16, fontWeight: '800' },
  label: { color: '#8B949E', fontSize: 12, fontWeight: '600' },
  row: { flexDirection: 'row', gap: 10 },
  input: {
    flex: 1,
    backgroundColor: '#0D1117',
    borderWidth: 1,
    borderColor: '#30363D',
    borderRadius: 8,
    color: '#F0F6FC',
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    fontWeight: '700',
  },
  primaryBtn: {
    backgroundColor: '#22C55E',
    paddingHorizontal: 18,
    justifyContent: 'center',
    borderRadius: 8,
  },
  primaryBtnText: { color: '#052E16', fontWeight: '800' },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 4,
  },
  switchLabel: { color: '#E6EDF3', fontSize: 14, fontWeight: '600' },
  desc: { color: '#8B949E', fontSize: 13, lineHeight: 18 },
  exportBtn: {
    backgroundColor: '#22C55E',
    paddingVertical: 13,
    borderRadius: 10,
    alignItems: 'center',
  },
  exportBtnText: { color: '#052E16', fontWeight: '800', fontSize: 14 },
  importBtn: {
    backgroundColor: '#21262D',
    borderWidth: 1,
    borderColor: '#30363D',
    paddingVertical: 13,
    borderRadius: 10,
    alignItems: 'center',
  },
  importBtnText: { color: '#E6EDF3', fontWeight: '700', fontSize: 14 },
  resetBtn: {
    paddingVertical: 12,
    alignItems: 'center',
  },
  resetBtnText: { color: '#F85149', fontSize: 13, fontWeight: '600' },
});
