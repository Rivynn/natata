import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { useState } from 'react';
import { Alert, Linking, StyleSheet, View } from 'react-native';
import { Button, Surface, Text } from 'react-native-paper';

import { NatataColors, NatataRadius, NatataSpacing } from '@/constants/theme';
import { participantService, resolveMediaUrl } from '@/services/participantService';
import { useUiStore } from '@/store/uiStore';
import type { ParticipantTrainingCertificateDTO } from '@/types/api.types';

interface WorkspaceCertificateViewProps {
  data: ParticipantTrainingCertificateDTO;
}

function formatDateId(iso?: string | null): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '-';
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(d);
}

export function WorkspaceCertificateView({ data }: WorkspaceCertificateViewProps) {
  const openQuickAction = useUiStore(state => state.openQuickAction);
  const showNotificationPopup = useUiStore(state => state.showNotificationPopup);
  const { training, participant, assessment, certificate } = data;
  const [exportMode, setExportMode] = useState<'pdf' | 'print' | null>(null);

  const handleDownloadPdf = async () => {
    if (!certificate || exportMode) return;
    setExportMode('pdf');
    try {
      const html = await participantService.fetchCertificatePrintHtml(
        certificate,
        participant.fullName
      );
      const { uri } = await Print.printToFileAsync({
        html,
        base64: false,
      });

      const canShare = await Sharing.isAvailableAsync();
      if (canShare) {
        await Sharing.shareAsync(uri, {
          mimeType: 'application/pdf',
          UTI: 'com.adobe.pdf',
          dialogTitle: 'Simpan atau Bagikan Sertifikat PDF',
        });
      }

      showNotificationPopup({
        title: 'Sertifikat PDF Siap',
        message: `${certificate.certificateNumber} berhasil dikonversi menjadi file PDF.`,
        variant: 'success',
        badgeLabel: 'Sertifikat',
      });
    } catch (err) {
      Alert.alert(
        'Gagal Membuat PDF',
        err instanceof Error ? err.message : 'Tidak dapat mengonversi sertifikat ke PDF.'
      );
    } finally {
      setExportMode(null);
    }
  };

  const handlePrintDirect = async () => {
    if (!certificate || exportMode) return;
    setExportMode('print');
    try {
      const html = await participantService.fetchCertificatePrintHtml(
        certificate,
        participant.fullName
      );
      await Print.printAsync({ html });
      showNotificationPopup({
        title: 'Cetak Sertifikat',
        message: 'Dialog cetak dokumen berhasil dibuka.',
        variant: 'info',
        badgeLabel: 'Cetak',
      });
    } catch (err) {
      Alert.alert(
        'Gagal Mencetak',
        err instanceof Error ? err.message : 'Tidak dapat membuka layanan cetak perangkat.'
      );
    } finally {
      setExportMode(null);
    }
  };

  const handleOpenWebPrint = () => {
    const resolved =
      resolveMediaUrl(certificate?.fileUrl) || resolveMediaUrl(certificate?.printUrl);
    if (resolved && resolved.startsWith('http')) {
      void Linking.openURL(resolved);
      return;
    }
    Alert.alert(
      'Tautan Web Tidak Tersedia',
      'Gunakan tombol Unduh / Simpan PDF di atas untuk menyimpan sertifikat langsung di HP.'
    );
  };

  if (certificate && certificate.status === 'ISSUED') {
    return (
      <View style={styles.container}>
        {/* Kartu Piagam Sertifikat Premium */}
        <View style={styles.diplomaOuter}>
          <View style={styles.diplomaInner}>
            <View style={styles.diplomaDecoCircle} />
            <View style={styles.diplomaTop}>
              <View style={styles.emblemBox}>
                <MaterialCommunityIcons
                  name="certificate"
                  size={26}
                  color="#FFFFFF"
                />
              </View>
              <View style={styles.issuedPill}>
                <Text style={styles.issuedPillText}>SERTIFIKAT RESMI</Text>
              </View>
            </View>

            <Text style={styles.diplomaSub}>Diberikan dengan bangga kepada:</Text>
            <Text style={styles.holderName}>{participant.fullName}</Text>
            <Text style={styles.trainingTitle}>{training.title}</Text>

            <View style={styles.diplomaDivider} />

            <View style={styles.diplomaMetaGrid}>
              <View style={styles.diplomaMetaBox}>
                <Text style={styles.diplomaMetaLabel}>Nomor Sertifikat</Text>
                <Text style={styles.diplomaMetaVal}>{certificate.certificateNumber}</Text>
              </View>
              <View style={styles.diplomaMetaBox}>
                <Text style={styles.diplomaMetaLabel}>Tanggal Terbit</Text>
                <Text style={styles.diplomaMetaVal}>{formatDateId(certificate.issuedAt)}</Text>
              </View>
              <View style={styles.diplomaMetaBox}>
                <Text style={styles.diplomaMetaLabel}>Nilai Akhir</Text>
                <Text style={styles.diplomaMetaVal}>
                  {certificate.finalScore !== null
                    ? `${certificate.finalScore} (${certificate.gradeLabel || 'Lulus'})`
                    : 'Lulus'}
                </Text>
              </View>
              <View style={styles.diplomaMetaBox}>
                <Text style={styles.diplomaMetaLabel}>Penandatangan</Text>
                <Text style={styles.diplomaMetaVal} numberOfLines={1}>
                  {certificate.issuedByName || 'Penyelenggara Resmi'}
                </Text>
              </View>
            </View>
          </View>
        </View>

        {/* Aksi Cetak / Simpan PDF di HP */}
        <Surface style={styles.actionCard} elevation={0}>
          <Text style={styles.actionTitle}>Simpan & Cetak Sertifikat</Text>
          <Text style={styles.actionDesc}>
            Halaman cetak resmi otomatis dikonversi menjadi dokumen PDF siap simpan atau bagikan di HP.
          </Text>

          <Button
            mode="contained"
            icon="file-pdf-box"
            loading={exportMode === 'pdf'}
            disabled={exportMode !== null}
            onPress={() => void handleDownloadPdf()}
            style={styles.primaryPdfBtn}
            contentStyle={styles.btnContent}
          >
            Unduh / Simpan PDF
          </Button>

          <View style={styles.secondaryRow}>
            <Button
              mode="outlined"
              icon="printer-outline"
              loading={exportMode === 'print'}
              disabled={exportMode !== null}
              onPress={() => void handlePrintDirect()}
              style={styles.secondaryBtn}
            >
              Cetak Langsung
            </Button>
            <Button
              mode="outlined"
              icon="shield-check-outline"
              onPress={() => openQuickAction('verify_cert')}
              style={styles.secondaryBtn}
            >
              Verifikasi
            </Button>
          </View>

          <Button
            mode="text"
            icon="open-in-new"
            onPress={handleOpenWebPrint}
            textColor={NatataColors.primaryDeep}
          >
            Buka Versi Cetak Web
          </Button>
        </Surface>
      </View>
    );
  }

  const checklist = [
    {
      label: `Kehadiran Sesi (${participant.attendedSessions}/${participant.totalSessions} sesi • ${participant.attendanceRatePercent}%)`,
      done: participant.attendanceRatePercent >= 75,
    },
    {
      label: `Nilai Akhir Minimal ${training.passingScore}`,
      done: Boolean(assessment?.isPassed),
    },
    {
      label: 'Status Pelatihan Selesai & Validasi Admin',
      done: training.status === 'COMPLETED' && certificate?.status === 'ISSUED',
    },
  ];

  return (
    <View style={styles.container}>
      <Surface style={styles.pendingCard} elevation={0}>
        <View style={styles.pendingIconWrap}>
          <MaterialCommunityIcons
            name="certificate-outline"
            size={34}
            color={NatataColors.primaryDeep}
          />
        </View>
        <Text style={styles.pendingTitle}>E-Sertifikat Belum Terbit</Text>
        <Text style={styles.pendingDesc}>
          {training.certificateNote ||
            'Sertifikat digital diterbitkan otomatis setelah seluruh sesi selesai dan syarat kelulusan terpenuhi.'}
        </Text>

        <View style={styles.checkListBox}>
          <Text style={styles.checkListHeading}>Syarat Penerbitan Sertifikat</Text>
          {checklist.map(item => (
            <View key={item.label} style={styles.checkRow}>
              <MaterialCommunityIcons
                name={item.done ? 'check-circle' : 'clock-outline'}
                size={18}
                color={item.done ? NatataColors.success : NatataColors.warning}
              />
              <Text style={styles.checkLabel}>{item.label}</Text>
            </View>
          ))}
        </View>
      </Surface>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: NatataSpacing.md,
  },
  diplomaOuter: {
    backgroundColor: '#0B7B6F',
    borderRadius: NatataRadius.xl,
    padding: 5,
    borderWidth: 1,
    borderColor: '#0F9D8A',
  },
  diplomaInner: {
    borderRadius: NatataRadius.lg,
    borderWidth: 1,
    borderColor: 'rgba(167, 243, 208, 0.35)',
    padding: NatataSpacing.lg,
    gap: 8,
    overflow: 'hidden',
  },
  diplomaDecoCircle: {
    position: 'absolute',
    top: -40,
    right: -40,
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  diplomaTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  emblemBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  issuedPill: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: NatataRadius.full,
  },
  issuedPillText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.6,
  },
  diplomaSub: {
    fontSize: 12,
    color: '#CCFBF1',
  },
  holderName: {
    fontSize: 20,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  trainingTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#E6F6F3',
    lineHeight: 20,
  },
  diplomaDivider: {
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.22)',
    marginVertical: 6,
  },
  diplomaMetaGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  diplomaMetaBox: {
    width: '47%',
  },
  diplomaMetaLabel: {
    fontSize: 10.5,
    color: '#A7F3D0',
  },
  diplomaMetaVal: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#FFFFFF',
    marginTop: 1,
  },
  actionCard: {
    backgroundColor: NatataColors.surface,
    borderRadius: NatataRadius.xl,
    borderWidth: 1,
    borderColor: NatataColors.border,
    padding: NatataSpacing.lg,
    gap: 10,
  },
  actionTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: NatataColors.textPrimary,
  },
  actionDesc: {
    fontSize: 12.5,
    lineHeight: 18,
    color: NatataColors.textSecondary,
  },
  primaryPdfBtn: {
    borderRadius: NatataRadius.md,
    backgroundColor: NatataColors.primary,
    marginTop: 2,
  },
  btnContent: {
    height: 46,
  },
  secondaryRow: {
    flexDirection: 'row',
    gap: 10,
  },
  secondaryBtn: {
    flex: 1,
    borderRadius: NatataRadius.md,
    borderColor: NatataColors.primarySoftBorder,
  },
  pendingCard: {
    backgroundColor: NatataColors.surface,
    borderRadius: NatataRadius.xl,
    borderWidth: 1,
    borderColor: NatataColors.border,
    padding: NatataSpacing.lg,
    alignItems: 'center',
    gap: 10,
  },
  pendingIconWrap: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: NatataColors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pendingTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: NatataColors.textPrimary,
  },
  pendingDesc: {
    fontSize: 13,
    lineHeight: 19,
    color: NatataColors.textSecondary,
    textAlign: 'center',
  },
  checkListBox: {
    width: '100%',
    backgroundColor: NatataColors.background,
    borderRadius: NatataRadius.lg,
    padding: 13,
    gap: 9,
    marginTop: 4,
  },
  checkListHeading: {
    fontSize: 12.5,
    fontWeight: '800',
    color: NatataColors.textPrimary,
  },
  checkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  checkLabel: {
    flex: 1,
    fontSize: 12.5,
    color: NatataColors.textSecondary,
  },
});
