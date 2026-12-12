import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Surface, Switch, Text } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';

import { NatataColors, NatataRadius, NatataSpacing } from '@/constants/theme';

export default function AccountSettingsScreen() {
  const [notifSchedule, setNotifSchedule] = useState(true);
  const [notifAnnouncement, setNotifAnnouncement] = useState(true);
  const [notifCertificate, setNotifCertificate] = useState(true);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.topHeader}>
        <Pressable style={styles.backBtn} onPress={() => router.back()} hitSlop={8}>
          <MaterialCommunityIcons
            name="arrow-left"
            size={20}
            color={NatataColors.textPrimary}
          />
        </Pressable>
        <View style={styles.headerTextWrap}>
          <Text style={styles.headerTitle}>Pengaturan Akun</Text>
          <Text style={styles.headerSubtitle}>Atur notifikasi dan kenyamanan belajarmu</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        <Surface style={styles.card} elevation={0}>
          <View style={styles.row}>
            <View style={styles.rowText}>
              <Text style={styles.rowTitle}>Pengingat Jadwal Sesi</Text>
              <Text style={styles.rowSub}>Notifikasi sebelum sesi pelatihan dimulai</Text>
            </View>
            <Switch
              value={notifSchedule}
              onValueChange={setNotifSchedule}
              color={NatataColors.primary}
            />
          </View>

          <View style={styles.divider} />

          <View style={styles.row}>
            <View style={styles.rowText}>
              <Text style={styles.rowTitle}>Pengumuman Kelas & Umum</Text>
              <Text style={styles.rowSub}>Info perubahan jadwal atau libur</Text>
            </View>
            <Switch
              value={notifAnnouncement}
              onValueChange={setNotifAnnouncement}
              color={NatataColors.primary}
            />
          </View>

          <View style={styles.divider} />

          <View style={styles.row}>
            <View style={styles.rowText}>
              <Text style={styles.rowTitle}>Info Sertifikat Terbit</Text>
              <Text style={styles.rowSub}>Pemberitahuan saat e-sertifikat siap</Text>
            </View>
            <Switch
              value={notifCertificate}
              onValueChange={setNotifCertificate}
              color={NatataColors.primary}
            />
          </View>
        </Surface>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: NatataColors.background,
  },
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: NatataSpacing.lg,
    paddingVertical: NatataSpacing.md,
    gap: NatataSpacing.md,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: NatataColors.surface,
    borderWidth: 1,
    borderColor: NatataColors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTextWrap: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 19,
    fontWeight: '800',
    color: NatataColors.textPrimary,
  },
  headerSubtitle: {
    fontSize: 12.5,
    color: NatataColors.textSecondary,
  },
  scrollContent: {
    paddingHorizontal: NatataSpacing.lg,
  },
  card: {
    backgroundColor: NatataColors.surface,
    borderRadius: NatataRadius.xl,
    borderWidth: 1,
    borderColor: NatataColors.border,
    paddingHorizontal: NatataSpacing.lg,
    paddingVertical: 6,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    gap: 12,
  },
  rowText: {
    flex: 1,
  },
  rowTitle: {
    fontSize: 14.5,
    fontWeight: '700',
    color: NatataColors.textPrimary,
  },
  rowSub: {
    fontSize: 12,
    color: NatataColors.textMuted,
    marginTop: 2,
  },
  divider: {
    height: 1,
    backgroundColor: NatataColors.divider,
  },
});
