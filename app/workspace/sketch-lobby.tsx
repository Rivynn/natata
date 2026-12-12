import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { Button, Surface, Switch, Text } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';

import { WorkspaceErrorState } from '@/components/workspace/WorkspaceErrorState';
import { WorkspaceSubHeader } from '@/components/workspace/WorkspaceSubHeader';
import { NatataColors, NatataRadius, NatataSpacing } from '@/constants/theme';
import { participantService } from '@/services/participantService';
import { natataAlert, useUiStore } from '@/store/uiStore';

const MAX_PLAYER_OPTIONS = [4, 6, 8, 12];
const ROUND_OPTIONS = [2, 3, 5];
const DURATION_OPTIONS = [45, 60, 90];

export default function SketchLobbyScreen() {
  const { trainingId, arenaId, arenaTitle } = useLocalSearchParams<{
    trainingId?: string;
    arenaId?: string;
    arenaTitle?: string;
  }>();
  const paramTrainingId = Array.isArray(trainingId) ? trainingId[0] : trainingId;
  const paramArenaId = Array.isArray(arenaId) ? arenaId[0] : arenaId;
  const paramArenaTitle = Array.isArray(arenaTitle) ? arenaTitle[0] : arenaTitle;

  const storedId = useUiStore(s => s.activeWorkspaceTrainingId);
  const resolvedTrainingId = paramTrainingId || storedId || '';
  const resolvedArenaId = paramArenaId || '';

  const queryClient = useQueryClient();

  const [joinCode, setJoinCode] = useState('');
  const [createVisible, setCreateVisible] = useState(false);
  const [roomName, setRoomName] = useState('Room Sketsa Kelas');
  const [maxPlayers, setMaxPlayers] = useState(8);
  const [totalRounds, setTotalRounds] = useState(3);
  const [drawDurationSec, setDrawDurationSec] = useState(60);
  const [isSoloDemo, setIsSoloDemo] = useState(false);

  const roomsQuery = useQuery({
    queryKey: ['sketch-rooms', resolvedTrainingId, resolvedArenaId],
    queryFn: () =>
      participantService.getSketchRooms(resolvedTrainingId, resolvedArenaId),
    enabled: Boolean(resolvedTrainingId && resolvedArenaId),
    refetchInterval: 4000,
  });

  const navigateToRoom = (roomId: string) => {
    router.push({
      pathname: '/workspace/sketch-room',
      params: {
        trainingId: resolvedTrainingId,
        arenaId: resolvedArenaId,
        roomId,
      },
    });
  };

  const joinMutation = useMutation({
    mutationFn: (roomIdOrCode: string) =>
      participantService.joinSketchRoom(
        resolvedTrainingId,
        resolvedArenaId,
        roomIdOrCode
      ),
    onSuccess: room => {
      setJoinCode('');
      void queryClient.invalidateQueries({
        queryKey: ['sketch-rooms', resolvedTrainingId, resolvedArenaId],
      });
      navigateToRoom(room.id);
    },
    onError: err => {
      natataAlert.error(
        'Gagal Bergabung',
        err instanceof Error ? err.message : 'Room tidak ditemukan atau penuh.'
      );
    },
  });

  const createMutation = useMutation({
    mutationFn: () =>
      participantService.createSketchRoom(resolvedTrainingId, resolvedArenaId, {
        name: roomName.trim() || 'Room Sketsa Kelas',
        maxPlayers,
        totalRounds,
        drawDurationSec,
        isSoloDemo,
      }),
    onSuccess: room => {
      setCreateVisible(false);
      void queryClient.invalidateQueries({
        queryKey: ['sketch-rooms', resolvedTrainingId, resolvedArenaId],
      });
      navigateToRoom(room.id);
    },
    onError: err => {
      natataAlert.error(
        'Gagal Membuat Room',
        err instanceof Error ? err.message : 'Silakan coba lagi.'
      );
    },
  });

  const rooms = roomsQuery.data ?? [];

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <WorkspaceSubHeader
        title="Arena Sketsa Live"
        subtitle={paramArenaTitle || 'Tebak Gambar Real-Time'}
      />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={roomsQuery.isRefetching}
            onRefresh={() => {
              void roomsQuery.refetch();
            }}
            tintColor={NatataColors.primary}
            colors={[NatataColors.primary]}
          />
        }
      >
        {/* Quick Join by Code */}
        <Surface style={styles.joinCard} elevation={0}>
          <Text style={styles.joinTitle}>Gabung Pakai Kode Room</Text>
          <Text style={styles.joinSub}>
            Masukkan kode room 6 karakter dari teman atau instruktur
          </Text>
          <View style={styles.joinRow}>
            <TextInput
              value={joinCode}
              onChangeText={t => setJoinCode(t.toUpperCase())}
              placeholder="Contoh: SKT42A"
              placeholderTextColor={NatataColors.textMuted}
              autoCapitalize="characters"
              maxLength={12}
              style={styles.codeInput}
            />
            <Button
              mode="contained"
              loading={joinMutation.isPending}
              disabled={!joinCode.trim() || joinMutation.isPending}
              onPress={() => joinMutation.mutate(joinCode.trim())}
              style={styles.joinBtn}
            >
              Gabung
            </Button>
          </View>
        </Surface>

        {/* Active Rooms Section Header */}
        <View style={styles.sectionHeaderRow}>
          <View>
            <Text style={styles.sectionTitle}>Room Aktif ({rooms.length})</Text>
            <Text style={styles.sectionSub}>
              Diperbarui otomatis setiap 4 detik
            </Text>
          </View>
          <Button
            mode="contained"
            icon="plus"
            onPress={() => setCreateVisible(true)}
            style={styles.createBtn}
            labelStyle={styles.createBtnLabel}
          >
            Buat Room Baru
          </Button>
        </View>

        {roomsQuery.isLoading ? (
          <View style={styles.centerBox}>
            <ActivityIndicator size="large" color={NatataColors.primary} />
            <Text style={styles.loadingText}>Mencari room aktif...</Text>
          </View>
        ) : roomsQuery.isError ? (
          <WorkspaceErrorState
            message={
              roomsQuery.error instanceof Error
                ? roomsQuery.error.message
                : undefined
            }
            onRetry={() => {
              void roomsQuery.refetch();
            }}
          />
        ) : rooms.length === 0 ? (
          <Surface style={styles.emptyCard} elevation={0}>
            <View style={styles.emptyIconWrap}>
              <MaterialCommunityIcons
                name="brush"
                size={34}
                color={NatataColors.primary}
              />
            </View>
            <Text style={styles.emptyTitle}>Belum Ada Room Aktif</Text>
            <Text style={styles.emptyDesc}>
              Buat room baru untuk bermain tebak gambar bersama peserta kelas atau aktifkan Mode Latihan Solo.
            </Text>
          </Surface>
        ) : (
          rooms.map(room => {
            const isWaiting = room.status === 'WAITING';
            const isPlaying = room.status === 'PLAYING';
            const statusBg = isWaiting
              ? NatataColors.primarySoft
              : isPlaying
              ? NatataColors.warningSoft
              : NatataColors.surfaceMuted;
            const statusColor = isWaiting
              ? NatataColors.primaryDeep
              : isPlaying
              ? '#B45309'
              : NatataColors.textMuted;
            const statusLabel = isWaiting
              ? 'Menunggu'
              : isPlaying
              ? 'Berlangsung'
              : 'Selesai';

            return (
              <Pressable
                key={room.id}
                onPress={() => joinMutation.mutate(room.id)}
                style={({ pressed }) => [pressed && { opacity: 0.92 }]}
              >
                <Surface style={styles.roomCard} elevation={0}>
                  <View style={styles.roomTopRow}>
                    <View style={styles.roomCodeBadge}>
                      <Text style={styles.roomCodeText}>{room.roomCode}</Text>
                    </View>
                    <View style={[styles.statusPill, { backgroundColor: statusBg }]}>
                      <Text style={[styles.statusText, { color: statusColor }]}>
                        {statusLabel}
                      </Text>
                    </View>
                  </View>

                  <Text style={styles.roomName}>{room.name}</Text>

                  <View style={styles.roomMetaRow}>
                    <Text style={styles.roomMetaText}>
                      Host: {room.hostName || 'Peserta'}
                    </Text>
                    <Text style={styles.roomMetaText}>
                      {room.playerCount}/{room.maxPlayers} Pemain • {room.totalRounds}{' '}
                      Ronde • {room.drawDurationSec}d
                    </Text>
                  </View>
                </Surface>
              </Pressable>
            );
          })
        )}
      </ScrollView>

      {/* Create Room Modal */}
      <Modal
        visible={createVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setCreateVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Buat Room Sketsa Baru</Text>
              <Pressable
                onPress={() => setCreateVisible(false)}
                hitSlop={8}
                style={styles.closeBtn}
              >
                <MaterialCommunityIcons
                  name="close"
                  size={20}
                  color={NatataColors.textSecondary}
                />
              </Pressable>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.modalBody}
              keyboardShouldPersistTaps="handled"
            >
              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Nama Room</Text>
                <TextInput
                  value={roomName}
                  onChangeText={setRoomName}
                  placeholder="Room Sketsa Kelas"
                  placeholderTextColor={NatataColors.textMuted}
                  style={styles.modalInput}
                />
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Maksimal Pemain</Text>
                <View style={styles.pillRow}>
                  {MAX_PLAYER_OPTIONS.map(n => (
                    <Pressable
                      key={n}
                      onPress={() => setMaxPlayers(n)}
                      style={[
                        styles.optPill,
                        maxPlayers === n && styles.optPillActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.optPillText,
                          maxPlayers === n && styles.optPillTextActive,
                        ]}
                      >
                        {n} Orang
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Jumlah Ronde</Text>
                <View style={styles.pillRow}>
                  {ROUND_OPTIONS.map(r => (
                    <Pressable
                      key={r}
                      onPress={() => setTotalRounds(r)}
                      style={[
                        styles.optPill,
                        totalRounds === r && styles.optPillActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.optPillText,
                          totalRounds === r && styles.optPillTextActive,
                        ]}
                      >
                        {r} Ronde
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Durasi Gambar per Giliran</Text>
                <View style={styles.pillRow}>
                  {DURATION_OPTIONS.map(d => (
                    <Pressable
                      key={d}
                      onPress={() => setDrawDurationSec(d)}
                      style={[
                        styles.optPill,
                        drawDurationSec === d && styles.optPillActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.optPillText,
                          drawDurationSec === d && styles.optPillTextActive,
                        ]}
                      >
                        {d} Detik
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>

              <View style={styles.switchRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.fieldLabel}>Mode Latihan Solo</Text>
                  <Text style={styles.switchSub}>
                    Bisa langsung dimulai meskipun hanya 1 pemain
                  </Text>
                </View>
                <Switch
                  value={isSoloDemo}
                  onValueChange={setIsSoloDemo}
                  color={NatataColors.primary}
                />
              </View>

              <Button
                mode="contained"
                loading={createMutation.isPending}
                disabled={createMutation.isPending}
                onPress={() => createMutation.mutate()}
                style={styles.submitRoomBtn}
                contentStyle={{ height: 46 }}
              >
                Buat & Masuk Room
              </Button>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: NatataColors.background,
  },
  scrollContent: {
    padding: NatataSpacing.lg,
    paddingBottom: 40,
    gap: 14,
  },
  joinCard: {
    backgroundColor: NatataColors.surface,
    borderRadius: NatataRadius.xl,
    borderWidth: 1,
    borderColor: NatataColors.primarySoftBorder,
    padding: NatataSpacing.lg,
    gap: 6,
  },
  joinTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: NatataColors.textPrimary,
  },
  joinSub: {
    fontSize: 12,
    color: NatataColors.textSecondary,
  },
  joinRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 6,
    alignItems: 'center',
  },
  codeInput: {
    flex: 1,
    backgroundColor: NatataColors.background,
    borderWidth: 1,
    borderColor: NatataColors.border,
    borderRadius: NatataRadius.md,
    paddingHorizontal: 12,
    height: 44,
    fontSize: 14.5,
    fontWeight: '800',
    letterSpacing: 1.5,
    color: NatataColors.textPrimary,
  },
  joinBtn: {
    borderRadius: NatataRadius.md,
    backgroundColor: NatataColors.primary,
    height: 44,
    justifyContent: 'center',
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginTop: 4,
  },
  sectionTitle: {
    fontSize: 15.5,
    fontWeight: '800',
    color: NatataColors.textPrimary,
  },
  sectionSub: {
    fontSize: 11.5,
    color: NatataColors.textSecondary,
  },
  createBtn: {
    borderRadius: NatataRadius.full,
    backgroundColor: NatataColors.primaryDeep,
  },
  createBtnLabel: {
    fontSize: 12,
    fontWeight: '700',
  },
  centerBox: {
    paddingVertical: 40,
    alignItems: 'center',
    gap: 10,
  },
  loadingText: {
    fontSize: 13,
    color: NatataColors.textSecondary,
  },
  emptyCard: {
    backgroundColor: NatataColors.surface,
    borderRadius: NatataRadius.xl,
    borderWidth: 1,
    borderColor: NatataColors.border,
    padding: NatataSpacing.xl,
    alignItems: 'center',
    gap: 8,
  },
  emptyIconWrap: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: NatataColors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    fontSize: 15.5,
    fontWeight: '800',
    color: NatataColors.textPrimary,
    marginTop: 4,
  },
  emptyDesc: {
    fontSize: 12.5,
    lineHeight: 18,
    color: NatataColors.textSecondary,
    textAlign: 'center',
  },
  roomCard: {
    backgroundColor: NatataColors.surface,
    borderRadius: NatataRadius.xl,
    borderWidth: 1,
    borderColor: NatataColors.border,
    padding: NatataSpacing.lg,
    gap: 8,
  },
  roomTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  roomCodeBadge: {
    backgroundColor: NatataColors.surfaceMuted,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: NatataRadius.sm,
  },
  roomCodeText: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1,
    color: NatataColors.textPrimary,
  },
  statusPill: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: NatataRadius.full,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '800',
  },
  roomName: {
    fontSize: 15.5,
    fontWeight: '800',
    color: NatataColors.textPrimary,
  },
  roomMetaRow: {
    gap: 2,
  },
  roomMetaText: {
    fontSize: 12,
    color: NatataColors.textSecondary,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(19, 32, 28, 0.45)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: NatataColors.surface,
    borderTopLeftRadius: NatataRadius.xl,
    borderTopRightRadius: NatataRadius.xl,
    maxHeight: '85%',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: NatataSpacing.lg,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: NatataColors.border,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: NatataColors.textPrimary,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: NatataColors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBody: {
    padding: NatataSpacing.lg,
    paddingBottom: 32,
    gap: 16,
  },
  fieldGroup: {
    gap: 8,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '800',
    color: NatataColors.textPrimary,
  },
  modalInput: {
    backgroundColor: NatataColors.background,
    borderWidth: 1,
    borderColor: NatataColors.border,
    borderRadius: NatataRadius.md,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 14,
    color: NatataColors.textPrimary,
  },
  pillRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  optPill: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: NatataRadius.full,
    backgroundColor: NatataColors.background,
    borderWidth: 1,
    borderColor: NatataColors.border,
  },
  optPillActive: {
    backgroundColor: NatataColors.primary,
    borderColor: NatataColors.primary,
  },
  optPillText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: NatataColors.textSecondary,
  },
  optPillTextActive: {
    color: '#FFFFFF',
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: NatataColors.background,
    borderRadius: NatataRadius.md,
    padding: 12,
    borderWidth: 1,
    borderColor: NatataColors.border,
  },
  switchSub: {
    fontSize: 11.5,
    color: NatataColors.textSecondary,
    marginTop: 2,
  },
  submitRoomBtn: {
    borderRadius: NatataRadius.lg,
    backgroundColor: NatataColors.primary,
    marginTop: 4,
  },
});
