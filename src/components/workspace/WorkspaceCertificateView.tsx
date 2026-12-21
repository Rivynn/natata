import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { Button, Surface, Text } from 'react-native-paper';

import { AnimatedSceneArt } from '@/components/AnimatedSceneArt';
import { NatataColors, NatataRadius, NatataSpacing } from '@/constants/theme';
import { participantService, resolveMediaUrl } from '@/services/participantService';
import { natataAlert, useUiStore } from '@/store/uiStore';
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
  const [zoomOpen, setZoomOpen] = useState(false);

  const previewQuery = useQuery({
    queryKey: ['certificate-print-preview', certificate?.id],
    queryFn: () => participantService.getCertificatePrintPreview(certificate!.id),
    enabled: Boolean(certificate && certificate.status === 'ISSUED'),
  });

  const preview = previewQuery.data;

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
        badgeLabel: 'E-Sertifikat',
      });
    } catch (err) {
      natataAlert.error(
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
      natataAlert.error(
        'Gagal Mencetak',
        err instanceof Error ? err.message : 'Tidak dapat membuka layanan cetak perangkat.'
      );
    } finally {
      setExportMode(null);
    }
  };

  const handleOpenWebPrint = async () => {
    const resolved =
      preview?.printHtmlUrl ||
      resolveMediaUrl(certificate?.fileUrl) ||
      resolveMediaUrl(certificate?.printUrl);
    if (resolved && resolved.startsWith('http')) {
      await WebBrowser.openBrowserAsync(resolved, {
        presentationStyle: WebBrowser.WebBrowserPresentationStyle.FULL_SCREEN,
        toolbarColor: '#062B26',
        controlsColor: '#FFFFFF',
      });
      return;
    }
    natataAlert.info(
      'Gunakan Unduh PDF',
      'Gunakan tombol Unduh / Simpan PDF untuk menyimpan dokumen sertifikat langsung di perangkat Anda.'
    );
  };

  const renderDiplomaSheet = (large = false) => {
    if (!certificate) return null;
    const holder = preview?.participantName || participant.fullName;
    const title = preview?.trainingTitle || training.title;
    const certNo = preview?.certificateNumber || certificate.certificateNumber;
    const scoreText =
      preview?.scoreText ||
      (certificate.finalScore !== null
        ? `Nilai Akhir: ${certificate.finalScore} (${certificate.gradeLabel || 'Lulus'})`
        : 'Dinyatakan Lulus');
    const signer = preview?.signerName || certificate.issuedByName || 'Kepala Dinas / Penyelenggara';

    return (
      <View style={[styles.paperOuter, large && styles.paperOuterLarge]}>
        <View style={styles.paperGoldBorder}>
          <View style={styles.paperInner}>
            {/* Top Crest */}
            <View style={styles.paperHeaderRow}>
              <Image
                source={require('../../../assets/natata-logo.png')}
                style={styles.paperLogo}
                resizeMode="contain"
              />
              <View style={{ flex: 1 }}>
                <Text style={styles.paperIssuer}>SERTIFIKAT KOMPETENSI RESMI</Text>
                <Text style={styles.paperNo}>No: {certNo}</Text>
              </View>
              <View style={styles.paperSeal}>
                <MaterialCommunityIcons name="check-decagram" size={20} color="#D97706" />
              </View>
            </View>

            <View style={styles.paperLine} />

            <Text style={styles.paperGivenTo}>Diberikan dengan bangga kepada:</Text>
            <Text style={[styles.paperHolder, large && { fontSize: 22 }]}>{holder}</Text>
            <Text style={styles.paperDesc}>
              Atas keberhasilan menyelesaikan program pelatihan:
            </Text>
            <Text style={[styles.paperTraining, large && { fontSize: 16 }]}>
              {title}
            </Text>

            <View style={styles.paperScoreChip}>
              <Text style={styles.paperScoreText}>{scoreText}</Text>
            </View>

            {/* Footer: QR Verification + Signer Signature */}
            <View style={styles.paperFooterRow}>
              <View style={styles.paperQrCol}>
                {preview?.qrDataUrl ? (
                  <Image
                    source={{ uri: preview.qrDataUrl }}
                    style={styles.paperQrImg}
                    resizeMode="contain"
                  />
                ) : (
                  <View style={styles.paperQrPlaceholder}>
                    {previewQuery.isLoading ? (
                      <ActivityIndicator size="small" color={NatataColors.primary} />
                    ) : (
                      <MaterialCommunityIcons
                        name="qrcode"
                        size={36}
                        color={NatataColors.primaryDeep}
                      />
                    )}
                  </View>
                )}
                <Text style={styles.paperQrCaption}>Scan Verifikasi</Text>
              </View>

              <View style={styles.paperSignCol}>
                <Text style={styles.paperDate}>
                  Diterbitkan {formatDateId(certificate.issuedAt)}
                </Text>
                {preview?.signatureImageUrl ? (
                  <Image
                    source={{ uri: preview.signatureImageUrl }}
                    style={styles.paperSignatureImg}
                    resizeMode="contain"
                  />
                ) : (
                  <View style={styles.paperSignatureLine} />
                )}
                <Text style={styles.paperSignerName} numberOfLines={1}>
                  {signer}
                </Text>
                <Text style={styles.paperSignerRole}>Penyelenggara Pelatihan</Text>
              </View>
            </View>
          </View>
        </View>
      </View>
    );
  };

  if (certificate && certificate.status === 'ISSUED') {
    return (
      <View style={styles.container}>
        {/* Live Visual PDF Preview Card */}
        <View style={styles.previewHeaderRow}>
          <View style={styles.previewHeaderLeft}>
            <MaterialCommunityIcons
              name="file-document-outline"
              size={18}
              color={NatataColors.primaryDeep}
            />
            <Text style={styles.previewHeading}>Pratinjau E-Sertifikat</Text>
          </View>
          <Pressable
            style={styles.zoomBtn}
            onPress={() => setZoomOpen(true)}
            hitSlop={6}
          >
            <MaterialCommunityIcons
              name="magnify-plus-outline"
              size={15}
              color={NatataColors.primaryDeep}
            />
            <Text style={styles.zoomBtnText}>Perbesar</Text>
          </Pressable>
        </View>

        <Pressable onPress={() => setZoomOpen(true)}>
          {renderDiplomaSheet(false)}
        </Pressable>

        {/* Aksi Cetak / Simpan PDF di HP */}
        <Surface style={styles.actionCard} elevation={0}>
          <Text style={styles.actionTitle}>Unduh & Bagikan Dokumen PDF</Text>
          <Text style={styles.actionDesc}>
            Sertifikat resmi langsung dikonversi ke dokumen PDF siap cetak lengkap dengan QR & tanda tangan digital.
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
              Cetak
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
            onPress={() => void handleOpenWebPrint()}
            textColor={NatataColors.primaryDeep}
          >
            Buka Pratinjau PDF di Browser
          </Button>
        </Surface>

        {/* Modal Full-Screen Zoom Preview */}
        <Modal
          visible={zoomOpen}
          transparent
          animationType="fade"
          onRequestClose={() => setZoomOpen(false)}
        >
          <View style={styles.zoomModalBg}>
            <View style={styles.zoomModalHeader}>
              <Text style={styles.zoomModalTitle}>Pratinjau Dokumen Sertifikat</Text>
              <Pressable
                style={styles.zoomCloseBtn}
                onPress={() => setZoomOpen(false)}
              >
                <MaterialCommunityIcons name="close" size={20} color="#FFFFFF" />
              </Pressable>
            </View>
            <ScrollView
              contentContainerStyle={styles.zoomModalScroll}
              showsVerticalScrollIndicator={false}
            >
              {renderDiplomaSheet(true)}
            </ScrollView>
          </View>
        </Modal>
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
        <AnimatedSceneArt variant="trophy" size={92} />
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
  previewHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  previewHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  previewHeading: {
    fontSize: 15,
    fontWeight: '800',
    color: NatataColors.textPrimary,
  },
  zoomBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: NatataColors.primarySoft,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: NatataRadius.full,
  },
  zoomBtnText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: NatataColors.primaryDeep,
  },
  paperOuter: {
    backgroundColor: '#062B26',
    borderRadius: 22,
    padding: 8,
    shadowColor: '#062B26',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.2,
    shadowRadius: 18,
    elevation: 6,
  },
  paperOuterLarge: {
    width: '100%',
  },
  paperGoldBorder: {
    borderRadius: 16,
    borderWidth: 2,
    borderColor: '#D97706',
    backgroundColor: '#FFFDF7',
    padding: 4,
  },
  paperInner: {
    borderRadius: 13,
    borderWidth: 1,
    borderColor: '#E6D5A8',
    backgroundColor: '#FFFDF9',
    padding: 16,
    alignItems: 'center',
    gap: 6,
  },
  paperHeaderRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  paperLogo: {
    width: 34,
    height: 34,
  },
  paperIssuer: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 1,
    color: '#062B26',
  },
  paperNo: {
    fontSize: 10.5,
    fontWeight: '600',
    color: '#64748B',
  },
  paperSeal: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#FEF3C7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  paperLine: {
    width: '100%',
    height: 1,
    backgroundColor: '#EADCB7',
    marginVertical: 6,
  },
  paperGivenTo: {
    fontSize: 11,
    color: '#64748B',
    fontStyle: 'italic',
  },
  paperHolder: {
    fontSize: 19,
    fontWeight: '800',
    color: '#062B26',
    textAlign: 'center',
  },
  paperDesc: {
    fontSize: 11,
    color: '#64748B',
    textAlign: 'center',
    marginTop: 2,
  },
  paperTraining: {
    fontSize: 14,
    fontWeight: '800',
    color: NatataColors.primaryDeep,
    textAlign: 'center',
    lineHeight: 20,
  },
  paperScoreChip: {
    backgroundColor: NatataColors.primarySoft,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: NatataRadius.full,
    marginTop: 4,
  },
  paperScoreText: {
    fontSize: 11,
    fontWeight: '800',
    color: NatataColors.primaryDeep,
  },
  paperFooterRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    marginTop: 14,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1E6C8',
    gap: 12,
  },
  paperQrCol: {
    alignItems: 'center',
    gap: 3,
  },
  paperQrImg: {
    width: 62,
    height: 62,
    borderRadius: 6,
    backgroundColor: '#FFFFFF',
  },
  paperQrPlaceholder: {
    width: 62,
    height: 62,
    borderRadius: 8,
    backgroundColor: '#F4FAF8',
    borderWidth: 1,
    borderColor: '#D6EBE6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  paperQrCaption: {
    fontSize: 9.5,
    fontWeight: '700',
    color: '#64748B',
  },
  paperSignCol: {
    flex: 1,
    alignItems: 'flex-end',
    gap: 2,
  },
  paperDate: {
    fontSize: 10,
    color: '#64748B',
  },
  paperSignatureImg: {
    width: 108,
    height: 40,
    marginVertical: 2,
  },
  paperSignatureLine: {
    width: 100,
    height: 1,
    backgroundColor: '#94A3B8',
    marginTop: 24,
    marginBottom: 4,
  },
  paperSignerName: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#062B26',
  },
  paperSignerRole: {
    fontSize: 9.5,
    color: '#64748B',
  },
  actionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#E3ECE9',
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
    color: NatataColors.textSecondary,
    lineHeight: 18,
  },
  primaryPdfBtn: {
    borderRadius: NatataRadius.full,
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
    borderRadius: NatataRadius.full,
    borderColor: NatataColors.border,
  },
  zoomModalBg: {
    flex: 1,
    backgroundColor: 'rgba(6, 26, 22, 0.94)',
    paddingTop: 52,
    paddingHorizontal: 16,
  },
  zoomModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 18,
  },
  zoomModalTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  zoomCloseBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  zoomModalScroll: {
    paddingBottom: 40,
  },
  pendingCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#E3ECE9',
    padding: 22,
    alignItems: 'center',
    gap: 10,
  },
  pendingTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: NatataColors.textPrimary,
  },
  pendingDesc: {
    fontSize: 12.5,
    color: NatataColors.textSecondary,
    textAlign: 'center',
    lineHeight: 18,
  },
  checkListBox: {
    width: '100%',
    backgroundColor: NatataColors.background,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: NatataColors.border,
    padding: 14,
    gap: 10,
    marginTop: 6,
  },
  checkListHeading: {
    fontSize: 12.5,
    fontWeight: '800',
    color: NatataColors.textPrimary,
  },
  checkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  checkLabel: {
    flex: 1,
    fontSize: 12.5,
    color: NatataColors.textSecondary,
    lineHeight: 17,
  },
});
