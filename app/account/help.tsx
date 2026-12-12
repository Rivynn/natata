import { Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Button, Surface, Text } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';

import { NatataColors, NatataRadius, NatataSpacing } from '@/constants/theme';

const FAQ_ITEMS = [
  {
    q: 'Bagaimana cara melakukan absensi saat pelatihan?',
    a: 'Tekan tombol bulat logo Natata di tengah bawah, lalu pilih Scan QR atau Absen Peserta untuk memasukkan kode sesi dari pelatih.',
  },
  {
    q: 'Apakah Registrasi Wajah wajib dilakukan?',
    a: 'Tidak wajib (opsional). Namun jika diaktifkan, proses check-in kehadiran di lokasi pelatihan menjadi lebih cepat.',
  },
  {
    q: 'Di mana saya bisa melihat sertifikat dan survei pasca?',
    a: 'Buka tab Riwayat di menu bawah. Di sana tersedia riwayat pelatihan, pengisian survei pasca, dan pelatihan yang kamu tandai.',
  },
];

export default function HelpCenterScreen() {
  const handleOpenPortal = async () => {
    const url = 'https://natasyadvn.my.id';
    const supported = await Linking.canOpenURL(url);
    if (supported) {
      await Linking.openURL(url);
    }
  };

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
          <Text style={styles.headerTitle}>Pusat Bantuan</Text>
          <Text style={styles.headerSubtitle}>Pertanyaan yang sering ditanyakan peserta</Text>
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        <View style={styles.faqList}>
          {FAQ_ITEMS.map(item => (
            <Surface key={item.q} style={styles.faqCard} elevation={0}>
              <Text style={styles.faqQ}>{item.q}</Text>
              <Text style={styles.faqA}>{item.a}</Text>
            </Surface>
          ))}
        </View>

        <Button
          mode="outlined"
          icon="web"
          onPress={() => void handleOpenPortal()}
          style={styles.portalBtn}
          textColor={NatataColors.primaryDeep}
        >
          Buka Portal Web Natata
        </Button>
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
    paddingBottom: 36,
    gap: NatataSpacing.lg,
  },
  faqList: {
    gap: NatataSpacing.md,
  },
  faqCard: {
    backgroundColor: NatataColors.surface,
    borderRadius: NatataRadius.lg,
    borderWidth: 1,
    borderColor: NatataColors.border,
    padding: NatataSpacing.lg,
    gap: 6,
  },
  faqQ: {
    fontSize: 14.5,
    fontWeight: '700',
    color: NatataColors.textPrimary,
  },
  faqA: {
    fontSize: 13,
    lineHeight: 19,
    color: NatataColors.textSecondary,
  },
  portalBtn: {
    borderRadius: NatataRadius.md,
    borderColor: NatataColors.primarySoftBorder,
    backgroundColor: NatataColors.primarySoft,
  },
});
