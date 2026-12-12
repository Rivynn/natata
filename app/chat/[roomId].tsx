import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
} from 'expo-audio';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ComponentRef } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { Text } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { VoiceNoteBubble } from '../../src/components/chat/VoiceNoteBubble';
import { NatataColors, NatataRadius, NatataSpacing } from '../../src/constants/theme';
import { participantService } from '../../src/services/participantService';
import { natataAlert } from '../../src/store/uiStore';
import type { ChatCallMode, ChatMessageItem } from '../../src/types/api.types';

const EMOJI_CATEGORIES = [
  {
    key: 'frequent',
    label: 'Sering',
    emojis: ['😀', '😂', '🙏', '👍', '❤️', '🔥', '👏', '🎉', '😊', '🙌', '💯', '✅'],
  },
  {
    key: 'expression',
    label: 'Ekspresi',
    emojis: ['😄', '😁', '🤩', '🥳', '😅', '🤔', '🤝', '💪', '👌', '✨', '🫡', '😍'],
  },
  {
    key: 'study',
    label: 'Belajar',
    emojis: ['📚', '📝', '💻', '📷', '🎓', '🏆', '📌', '⏰', '💡', '📊', '🚀', '🌟'],
  },
] as const;

function formatMessageTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatFileSize(bytes?: number | null): string {
  if (!bytes || bytes <= 0) return 'Lampiran';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'N';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function isAudioAttachment(item: ChatMessageItem): boolean {
  if (!item.attachmentUrl) return false;
  if (item.type === 'AUDIO') return true;
  if (item.attachmentMime?.toLowerCase().startsWith('audio/')) return true;
  const target = (item.attachmentName || item.attachmentUrl).toLowerCase();
  return /\.(m4a|mp3|ogg|wav|webm|aac)(\?.*)?$/.test(target);
}

function formatRecordDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export default function ChatRoomScreen() {
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { roomId, title: paramTitle, subtitle: paramSubtitle } = useLocalSearchParams<{
    roomId: string;
    title?: string;
    subtitle?: string;
  }>();

  const resolvedRoomId = Array.isArray(roomId) ? roomId[0] : roomId || '';
  const listRef = useRef<ComponentRef<typeof FlatList<ChatMessageItem>>>(null);

  const [draft, setDraft] = useState('');
  const [replyTo, setReplyTo] = useState<ChatMessageItem | null>(null);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [emojiCategory, setEmojiCategory] = useState<string>('frequent');
  const [attachMenuOpen, setAttachMenuOpen] = useState(false);
  const [pendingMedia, setPendingMedia] = useState<{
    uri: string;
    name: string;
    type: string;
    size?: number;
    isDocument?: boolean;
  } | null>(null);
  const [previewImageUrl, setPreviewImageUrl] = useState<string | null>(null);

  // Voice note recorder
  const audioRecorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const [isRecordingAudio, setIsRecordingAudio] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [isSendingVoice, setIsSendingVoice] = useState(false);

  useEffect(() => {
    if (!isRecordingAudio) {
      setRecordSeconds(0);
      return;
    }
    const timer = setInterval(() => {
      setRecordSeconds(s => s + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [isRecordingAudio]);

  const workspaceQuery = useQuery({
    queryKey: ['chat-workspace'],
    queryFn: () => participantService.getChatWorkspace(),
  });

  const roomMeta = useMemo(
    () => workspaceQuery.data?.rooms.find(r => r.id === resolvedRoomId) ?? null,
    [workspaceQuery.data, resolvedRoomId]
  );

  const messagesQuery = useQuery({
    queryKey: ['chat-messages', resolvedRoomId],
    queryFn: () => participantService.getChatMessages(resolvedRoomId),
    enabled: Boolean(resolvedRoomId),
    refetchInterval: 8000,
  });

  useEffect(() => {
    if (!resolvedRoomId) return;
    void participantService.markChatRoomRead(resolvedRoomId).then(() => {
      void queryClient.invalidateQueries({ queryKey: ['chat-workspace'] });
      void queryClient.invalidateQueries({ queryKey: ['header-badges'] });
    });
  }, [resolvedRoomId, messagesQuery.data?.length, queryClient]);

  useEffect(() => {
    if ((messagesQuery.data?.length ?? 0) > 0) {
      const timer = setTimeout(() => {
        listRef.current?.scrollToEnd({ animated: true });
      }, 120);
      return () => clearTimeout(timer);
    }
  }, [messagesQuery.data?.length]);

  const sendMutation = useMutation({
    mutationFn: async (payload: {
      body: string;
      replyToId?: string;
      media?: { uri: string; name: string; type: string; size?: number } | null;
    }) => {
      const uploaded = payload.media
        ? await participantService.uploadChatMedia(payload.media)
        : undefined;
      return participantService.sendChatMessage(
        resolvedRoomId,
        payload.body,
        payload.replyToId,
        uploaded
      );
    },
    onSuccess: () => {
      setDraft('');
      setReplyTo(null);
      setPendingMedia(null);
      setEmojiOpen(false);
      void queryClient.invalidateQueries({ queryKey: ['chat-messages', resolvedRoomId] });
      void queryClient.invalidateQueries({ queryKey: ['chat-workspace'] });
      setTimeout(() => {
        listRef.current?.scrollToEnd({ animated: true });
      }, 100);
    },
    onError: error => {
      natataAlert.error(
        'Gagal Mengirim',
        error instanceof Error ? error.message : 'Tidak dapat mengirim pesan saat ini.'
      );
    },
  });

  const handlePickGallery = async () => {
    setAttachMenuOpen(false);
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      natataAlert.warning(
        'Izin Diperlukan',
        'Izinkan akses galeri untuk mengirim foto ke obrolan.'
      );
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      quality: 0.85,
    });

    if (result.canceled || !result.assets?.[0]) return;
    const asset = result.assets[0];
    setPendingMedia({
      uri: asset.uri,
      name: asset.fileName || `chat-img-${Date.now()}.jpg`,
      type: asset.mimeType || 'image/jpeg',
      size: asset.fileSize,
    });
  };

  const handleTakePhoto = async () => {
    setAttachMenuOpen(false);
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      natataAlert.warning(
        'Izin Kamera Diperlukan',
        'Izinkan akses kamera untuk memotret gambar.'
      );
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      quality: 0.85,
    });

    if (result.canceled || !result.assets?.[0]) return;
    const asset = result.assets[0];
    setPendingMedia({
      uri: asset.uri,
      name: asset.fileName || `camera-${Date.now()}.jpg`,
      type: asset.mimeType || 'image/jpeg',
      size: asset.fileSize,
    });
  };

  const handlePickDocument = async () => {
    setAttachMenuOpen(false);
    try {
      const result = await DocumentPicker.getDocumentAsync({
        copyToCacheDirectory: true,
        multiple: false,
        type: '*/*',
      });
      if (result.canceled || !result.assets?.[0]) return;
      const asset = result.assets[0];
      setPendingMedia({
        uri: asset.uri,
        name: asset.name || `dokumen-${Date.now()}`,
        type: asset.mimeType || 'application/octet-stream',
        size: asset.size,
        isDocument: true,
      });
    } catch {
      natataAlert.error(
        'Gagal Memilih Berkas',
        'Tidak dapat membaca berkas dari perangkat.'
      );
    }
  };

  const handleStartVoiceRecord = async () => {
    if (isRecordingAudio || isSendingVoice) return;
    try {
      const perm = await requestRecordingPermissionsAsync();
      if (!perm.granted) {
        natataAlert.warning(
          'Izin Mikrofon Diperlukan',
          'Izinkan akses mikrofon untuk merekam pesan suara (Voice Note).'
        );
        return;
      }
      await setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
      });
      await audioRecorder.prepareToRecordAsync();
      audioRecorder.record();
      setEmojiOpen(false);
      setAttachMenuOpen(false);
      setIsRecordingAudio(true);
    } catch (err) {
      natataAlert.error(
        'Rekaman Gagal Dimulai',
        err instanceof Error ? err.message : 'Pastikan mikrofon tidak digunakan aplikasi lain.'
      );
    }
  };

  const handleCancelVoiceRecord = async () => {
    try {
      await audioRecorder.stop();
    } catch {
      // Abaikan
    } finally {
      setIsRecordingAudio(false);
      await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch(
        () => {}
      );
    }
  };

  const handleSendVoiceRecord = async () => {
    if (!isRecordingAudio || isSendingVoice) return;
    setIsSendingVoice(true);
    try {
      await audioRecorder.stop();
      setIsRecordingAudio(false);
      await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch(
        () => {}
      );
      const uri = audioRecorder.uri;
      if (!uri) {
        natataAlert.error('Rekaman Kosong', 'Suara gagal tersimpan. Silakan coba ulangi.');
        return;
      }
      const durationLabel = formatRecordDuration(recordSeconds);
      await sendMutation.mutateAsync({
        body: `Pesan suara (${durationLabel})`,
        replyToId: replyTo?.id,
        media: {
          uri,
          name: `voice-note-${Date.now()}.m4a`,
          type: 'audio/m4a',
        },
      });
    } catch (err) {
      natataAlert.error(
        'Gagal Mengirim Voice Note',
        err instanceof Error ? err.message : 'Silakan coba kembali.'
      );
    } finally {
      setIsSendingVoice(false);
    }
  };

  const handleOpenCall = (callMode: ChatCallMode) => {
    router.push({
      pathname: '/chat/call',
      params: {
        roomId: resolvedRoomId,
        mode: callMode,
        title: displayTitle,
        roomType: roomMeta?.type || 'DIRECT',
        ...(avatarUrl ? { avatarUrl } : {}),
      },
    });
  };

  const handleInsertEmoji = (emoji: string) => {
    setDraft(prev => `${prev}${emoji}`);
  };

  const handleSend = () => {
    const trimmed = draft.trim();
    if ((!trimmed && !pendingMedia) || sendMutation.isPending) return;
    sendMutation.mutate({
      body: trimmed,
      replyToId: replyTo?.id,
      media: pendingMedia,
    });
  };

  const displayTitle = roomMeta?.title || paramTitle || 'Ruang Obrolan';
  const displaySubtitle =
    roomMeta?.type === 'TRAINING_GROUP'
      ? `${roomMeta.memberCount} anggota • ${roomMeta.trainingCode || 'Grup Kelas'}`
      : roomMeta?.peerUser?.roleLabel || paramSubtitle || 'Percakapan Langsung';
  const avatarUrl = roomMeta?.avatarUrl || roomMeta?.peerUser?.avatarUrl;
  const isReadOnly = Boolean(roomMeta?.isReadOnly || roomMeta?.canSendMessage === false);
  const messages = messagesQuery.data ?? [];
  const activeEmojiList =
    EMOJI_CATEGORIES.find(c => c.key === emojiCategory)?.emojis ?? EMOJI_CATEGORIES[0].emojis;
  const canSend = Boolean((draft.trim() || pendingMedia) && !sendMutation.isPending);

  return (
    <KeyboardAvoidingView
      style={[styles.container, { paddingTop: insets.top }]}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={0}
    >
      {/* Top Bar */}
      <View style={styles.header}>
        <Pressable style={styles.backBtn} onPress={() => router.back()} hitSlop={8}>
          <MaterialCommunityIcons
            name="arrow-left"
            size={20}
            color={NatataColors.textPrimary}
          />
        </Pressable>

        {avatarUrl ? (
          <Image source={{ uri: avatarUrl }} style={styles.headerAvatar} />
        ) : (
          <View style={styles.headerAvatarPlaceholder}>
            {roomMeta?.type === 'TRAINING_GROUP' ? (
              <MaterialCommunityIcons
                name="account-group-outline"
                size={19}
                color={NatataColors.primaryDeep}
              />
            ) : (
              <Text style={styles.headerInitial}>{getInitials(displayTitle)}</Text>
            )}
          </View>
        )}

        <View style={styles.headerMeta}>
          <Text style={styles.headerTitle} numberOfLines={1}>
            {displayTitle}
          </Text>
          <Text style={styles.headerSub} numberOfLines={1}>
            {displaySubtitle}
          </Text>
        </View>

        <View style={styles.headerCallActions}>
          <Pressable
            onPress={() => handleOpenCall('AUDIO')}
            style={styles.callIconBtn}
            hitSlop={6}
            accessibilityLabel="Telepon suara"
          >
            <MaterialCommunityIcons
              name="phone-outline"
              size={20}
              color={NatataColors.primaryDeep}
            />
          </Pressable>
          <Pressable
            onPress={() => handleOpenCall('VIDEO')}
            style={styles.callIconBtn}
            hitSlop={6}
            accessibilityLabel="Panggilan video"
          >
            <MaterialCommunityIcons
              name="video-outline"
              size={21}
              color={NatataColors.primaryDeep}
            />
          </Pressable>
        </View>
      </View>

      {/* Message Feed */}
      {messagesQuery.isLoading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator color={NatataColors.primary} size="large" />
          <Text style={styles.loadingText}>Memuat percakapan...</Text>
        </View>
      ) : (
        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={item => item.id}
          contentContainerStyle={styles.feedContent}
          ListEmptyComponent={
            <View style={styles.emptyWrap}>
              <Text style={styles.emptyBanner}>
                Belum ada pesan di ruang obrolan ini. Kirim sapaan, foto, atau pertanyaan pertama Anda.
              </Text>
            </View>
          }
          renderItem={({ item }) => {
            if (item.type === 'SYSTEM') {
              return (
                <View style={styles.systemRow}>
                  <View style={styles.systemPill}>
                    <Text style={styles.systemText}>{item.body}</Text>
                  </View>
                </View>
              );
            }

            const isOwn = item.isOwn;
            const showSenderName = !isOwn && roomMeta?.type === 'TRAINING_GROUP';

            return (
              <View style={[styles.msgRow, isOwn ? styles.msgRowOwn : styles.msgRowPeer]}>
                <Pressable
                  onLongPress={() => setReplyTo(item)}
                  style={[styles.bubble, isOwn ? styles.bubbleOwn : styles.bubblePeer]}
                >
                  {showSenderName ? (
                    <Text style={styles.senderName}>
                      {item.senderName}
                      {item.senderRoleLabel ? ` • ${item.senderRoleLabel}` : ''}
                    </Text>
                  ) : null}

                  {item.replyTo ? (
                    <View style={styles.replyQuote}>
                      <Text style={styles.replyQuoteAuthor} numberOfLines={1}>
                        {item.replyTo.senderName}
                      </Text>
                      <Text style={styles.replyQuoteBody} numberOfLines={2}>
                        {item.replyTo.body || item.replyTo.attachmentName || 'Lampiran media'}
                      </Text>
                    </View>
                  ) : null}

                  {item.type === 'IMAGE' && item.attachmentUrl ? (
                    <Pressable
                      onPress={() => setPreviewImageUrl(item.attachmentUrl)}
                      style={styles.mediaImageWrap}
                    >
                      <Image
                        source={{ uri: item.attachmentUrl }}
                        style={styles.mediaImage}
                        resizeMode="cover"
                      />
                    </Pressable>
                  ) : null}

                  {(item.type === 'FILE' || item.type === 'AUDIO') && item.attachmentUrl ? (
                    isAudioAttachment(item) ? (
                      <VoiceNoteBubble
                        uri={item.attachmentUrl}
                        title={item.attachmentName}
                        isOwn={isOwn}
                      />
                    ) : (
                      <Pressable
                        style={styles.fileCard}
                        onPress={() => {
                          if (item.attachmentUrl) {
                            void Linking.openURL(item.attachmentUrl);
                          }
                        }}
                      >
                        <View style={styles.fileIconWrap}>
                          <MaterialCommunityIcons
                            name="file-document-outline"
                            size={20}
                            color={NatataColors.primaryDeep}
                          />
                        </View>
                        <View style={styles.fileMeta}>
                          <Text style={styles.fileName} numberOfLines={1}>
                            {item.attachmentName || 'Dokumen Lampiran'}
                          </Text>
                          <Text style={styles.fileSize}>
                            {formatFileSize(item.attachmentSize)}
                          </Text>
                        </View>
                        <MaterialCommunityIcons
                          name="download-outline"
                          size={18}
                          color={NatataColors.primaryDeep}
                        />
                      </Pressable>
                    )
                  ) : null}

                  {item.body ? <Text style={styles.msgBody}>{item.body}</Text> : null}

                  <View style={styles.msgFooter}>
                    <Pressable
                      onPress={() => setReplyTo(item)}
                      hitSlop={6}
                      style={styles.replyTrigger}
                    >
                      <MaterialCommunityIcons
                        name="reply"
                        size={12}
                        color={NatataColors.textMuted}
                      />
                    </Pressable>
                    <Text style={styles.msgTime}>
                      {formatMessageTime(item.createdAt)}
                    </Text>
                    {isOwn ? (
                      <MaterialCommunityIcons
                        name={item.isDelivered || item.isRead ? 'check-all' : 'check'}
                        size={14}
                        color={item.isRead ? NatataColors.primary : NatataColors.textMuted}
                      />
                    ) : null}
                  </View>
                </Pressable>
              </View>
            );
          }}
        />
      )}

      {/* Composer */}
      <View
        style={[
          styles.composerContainer,
          { paddingBottom: Math.max(insets.bottom, 10) },
        ]}
      >
        {replyTo ? (
          <View style={styles.replyBanner}>
            <View style={styles.replyBannerBar} />
            <View style={styles.replyBannerContent}>
              <Text style={styles.replyBannerAuthor} numberOfLines={1}>
                Membalas {replyTo.senderName}
              </Text>
              <Text style={styles.replyBannerText} numberOfLines={1}>
                {replyTo.body || replyTo.attachmentName || 'Lampiran'}
              </Text>
            </View>
            <Pressable onPress={() => setReplyTo(null)} hitSlop={8}>
              <MaterialCommunityIcons
                name="close"
                size={18}
                color={NatataColors.textSecondary}
              />
            </Pressable>
          </View>
        ) : null}

        {pendingMedia ? (
          <View style={styles.pendingMediaBanner}>
            {pendingMedia.isDocument ? (
              <View style={styles.pendingDocIcon}>
                <MaterialCommunityIcons
                  name="file-document-outline"
                  size={24}
                  color={NatataColors.primaryDeep}
                />
              </View>
            ) : (
              <Image
                source={{ uri: pendingMedia.uri }}
                style={styles.pendingThumb}
                resizeMode="cover"
              />
            )}
            <View style={styles.pendingMeta}>
              <Text style={styles.pendingTitle}>
                {pendingMedia.isDocument ? 'Berkas siap dikirim' : 'Foto siap dikirim'}
              </Text>
              <Text style={styles.pendingName} numberOfLines={1}>
                {pendingMedia.name}
                {pendingMedia.size ? ` • ${formatFileSize(pendingMedia.size)}` : ''}
              </Text>
            </View>
            <Pressable
              onPress={() => setPendingMedia(null)}
              style={styles.pendingRemoveBtn}
              hitSlop={8}
            >
              <MaterialCommunityIcons
                name="close-circle"
                size={20}
                color={NatataColors.error}
              />
            </Pressable>
          </View>
        ) : null}

        {attachMenuOpen ? (
          <View style={styles.attachBar}>
            <Pressable style={styles.attachOption} onPress={() => void handlePickGallery()}>
              <View style={[styles.attachIconBox, { backgroundColor: '#DCFCE7' }]}>
                <MaterialCommunityIcons
                  name="image-multiple-outline"
                  size={20}
                  color="#15803D"
                />
              </View>
              <Text style={styles.attachOptionText}>Galeri Foto</Text>
            </Pressable>
            <Pressable style={styles.attachOption} onPress={() => void handleTakePhoto()}>
              <View style={[styles.attachIconBox, { backgroundColor: '#E0F2FE' }]}>
                <MaterialCommunityIcons
                  name="camera-outline"
                  size={20}
                  color="#0369A1"
                />
              </View>
              <Text style={styles.attachOptionText}>Kamera</Text>
            </Pressable>
            <Pressable style={styles.attachOption} onPress={() => void handlePickDocument()}>
              <View style={[styles.attachIconBox, { backgroundColor: '#FEF3C7' }]}>
                <MaterialCommunityIcons
                  name="file-document-outline"
                  size={20}
                  color="#B45309"
                />
              </View>
              <Text style={styles.attachOptionText}>Dokumen / File</Text>
            </Pressable>
          </View>
        ) : null}

        {isReadOnly ? (
          <View style={styles.readOnlyBar}>
            <MaterialCommunityIcons
              name="lock-outline"
              size={15}
              color={NatataColors.textSecondary}
            />
            <Text style={styles.readOnlyText}>
              Ruang obrolan ini bersifat satu arah (hanya baca).
            </Text>
          </View>
        ) : isRecordingAudio ? (
          <View style={styles.recordingBar}>
            <Pressable
              onPress={() => void handleCancelVoiceRecord()}
              style={styles.cancelRecBtn}
              hitSlop={6}
            >
              <MaterialCommunityIcons
                name="trash-can-outline"
                size={20}
                color={NatataColors.error}
              />
            </Pressable>

            <View style={styles.recStatusWrap}>
              <View style={styles.recPulseDot} />
              <Text style={styles.recTimerText}>
                Merekam Suara • {formatRecordDuration(recordSeconds)}
              </Text>
            </View>

            <Pressable
              disabled={isSendingVoice}
              onPress={() => void handleSendVoiceRecord()}
              style={styles.sendBtn}
            >
              {isSendingVoice ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <MaterialCommunityIcons name="send" size={18} color="#FFFFFF" />
              )}
            </Pressable>
          </View>
        ) : (
          <View style={styles.composerRow}>
            <Pressable
              style={[styles.toolBtn, emojiOpen && styles.toolBtnActive]}
              onPress={() => {
                setEmojiOpen(prev => !prev);
                setAttachMenuOpen(false);
              }}
              hitSlop={6}
            >
              <MaterialCommunityIcons
                name={emojiOpen ? 'keyboard-outline' : 'emoticon-happy-outline'}
                size={21}
                color={emojiOpen ? NatataColors.primaryDeep : NatataColors.textSecondary}
              />
            </Pressable>

            <TextInput
              value={draft}
              onChangeText={setDraft}
              onFocus={() => {
                setEmojiOpen(false);
                setAttachMenuOpen(false);
              }}
              placeholder={
                pendingMedia ? 'Tambahkan keterangan lampiran...' : 'Tulis pesan...'
              }
              placeholderTextColor={NatataColors.textMuted}
              style={styles.composerInput}
              multiline
              maxLength={2000}
            />

            <Pressable
              style={[styles.toolBtn, attachMenuOpen && styles.toolBtnActive]}
              onPress={() => {
                setAttachMenuOpen(prev => !prev);
                setEmojiOpen(false);
              }}
              hitSlop={6}
            >
              <MaterialCommunityIcons
                name="paperclip"
                size={21}
                color={attachMenuOpen ? NatataColors.primaryDeep : NatataColors.textSecondary}
              />
            </Pressable>

            {canSend ? (
              <Pressable
                style={[styles.sendBtn, !canSend && styles.sendBtnDisabled]}
                disabled={!canSend}
                onPress={handleSend}
              >
                {sendMutation.isPending ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <MaterialCommunityIcons name="send" size={18} color="#FFFFFF" />
                )}
              </Pressable>
            ) : (
              <Pressable
                style={styles.micBtn}
                onPress={() => void handleStartVoiceRecord()}
                accessibilityLabel="Rekam voice note"
              >
                <MaterialCommunityIcons name="microphone" size={20} color="#FFFFFF" />
              </Pressable>
            )}
          </View>
        )}

        {/* Inline Emoji Picker */}
        {emojiOpen && !isReadOnly ? (
          <View style={styles.emojiDrawer}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.emojiCatRow}
            >
              {EMOJI_CATEGORIES.map(cat => {
                const active = emojiCategory === cat.key;
                return (
                  <Pressable
                    key={cat.key}
                    style={[styles.emojiCatPill, active && styles.emojiCatPillActive]}
                    onPress={() => setEmojiCategory(cat.key)}
                  >
                    <Text
                      style={[
                        styles.emojiCatText,
                        active && styles.emojiCatTextActive,
                      ]}
                    >
                      {cat.label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
            <View style={styles.emojiGrid}>
              {activeEmojiList.map(em => (
                <Pressable
                  key={em}
                  style={styles.emojiCell}
                  onPress={() => handleInsertEmoji(em)}
                >
                  <Text style={styles.emojiChar}>{em}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        ) : null}
      </View>

      {/* Lightbox Image Preview */}
      <Modal
        visible={Boolean(previewImageUrl)}
        transparent
        animationType="fade"
        onRequestClose={() => setPreviewImageUrl(null)}
      >
        <View style={styles.lightboxBackdrop}>
          <Pressable
            style={[styles.lightboxClose, { top: insets.top + 14 }]}
            onPress={() => setPreviewImageUrl(null)}
            hitSlop={10}
          >
            <MaterialCommunityIcons name="close" size={24} color="#FFFFFF" />
          </Pressable>
          {previewImageUrl ? (
            <Image
              source={{ uri: previewImageUrl }}
              style={styles.lightboxImg}
              resizeMode="contain"
            />
          ) : null}
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F0F5F3',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: NatataSpacing.lg,
    paddingVertical: 11,
    backgroundColor: NatataColors.surface,
    borderBottomWidth: 1,
    borderBottomColor: NatataColors.border,
    gap: 10,
  },
  backBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: NatataColors.background,
    borderWidth: 1,
    borderColor: NatataColors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
  },
  headerAvatarPlaceholder: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: NatataColors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerInitial: {
    fontSize: 13.5,
    fontWeight: '700',
    color: NatataColors.primaryDeep,
  },
  headerMeta: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: NatataColors.textPrimary,
  },
  headerSub: {
    fontSize: 11.5,
    color: NatataColors.textSecondary,
    marginTop: 1,
  },
  headerCallActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  callIconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: NatataColors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  loadingText: {
    fontSize: 13,
    color: NatataColors.textSecondary,
  },
  feedContent: {
    paddingHorizontal: 14,
    paddingVertical: 14,
    gap: 8,
  },
  emptyWrap: {
    marginTop: 32,
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  emptyBanner: {
    backgroundColor: NatataColors.surface,
    borderWidth: 1,
    borderColor: NatataColors.border,
    borderRadius: NatataRadius.lg,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 12.5,
    color: NatataColors.textSecondary,
    textAlign: 'center',
  },
  systemRow: {
    alignItems: 'center',
    marginVertical: 4,
  },
  systemPill: {
    backgroundColor: '#E1EFEA',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: NatataRadius.full,
  },
  systemText: {
    fontSize: 11.5,
    color: NatataColors.primaryDeep,
    fontWeight: '600',
  },
  msgRow: {
    flexDirection: 'row',
    marginVertical: 2,
  },
  msgRowOwn: {
    justifyContent: 'flex-end',
  },
  msgRowPeer: {
    justifyContent: 'flex-start',
  },
  bubble: {
    maxWidth: '82%',
    borderRadius: 16,
    paddingHorizontal: 11,
    paddingTop: 8,
    paddingBottom: 6,
    borderWidth: 1,
  },
  bubbleOwn: {
    backgroundColor: '#DCF5F0',
    borderColor: '#BBE6DE',
    borderBottomRightRadius: 4,
  },
  bubblePeer: {
    backgroundColor: NatataColors.surface,
    borderColor: NatataColors.border,
    borderBottomLeftRadius: 4,
  },
  senderName: {
    fontSize: 11.5,
    fontWeight: '700',
    color: NatataColors.primaryDeep,
    marginBottom: 4,
  },
  replyQuote: {
    backgroundColor: 'rgba(15, 157, 138, 0.08)',
    borderLeftWidth: 3,
    borderLeftColor: NatataColors.primary,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 5,
    marginBottom: 5,
  },
  replyQuoteAuthor: {
    fontSize: 11,
    fontWeight: '700',
    color: NatataColors.primaryDeep,
  },
  replyQuoteBody: {
    fontSize: 11.5,
    color: NatataColors.textSecondary,
  },
  mediaImageWrap: {
    borderRadius: 12,
    overflow: 'hidden',
    marginBottom: 5,
    backgroundColor: NatataColors.surfaceMuted,
  },
  mediaImage: {
    width: 220,
    height: 160,
  },
  fileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(255,255,255,0.75)',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: NatataColors.border,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginBottom: 5,
    minWidth: 190,
  },
  fileIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 8,
    backgroundColor: NatataColors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fileMeta: {
    flex: 1,
  },
  fileName: {
    fontSize: 12.5,
    fontWeight: '700',
    color: NatataColors.textPrimary,
  },
  fileSize: {
    fontSize: 11,
    color: NatataColors.textMuted,
  },
  msgBody: {
    fontSize: 14,
    lineHeight: 20,
    color: NatataColors.textPrimary,
  },
  msgFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 4,
    marginTop: 4,
  },
  replyTrigger: {
    marginRight: 4,
  },
  msgTime: {
    fontSize: 10.5,
    color: NatataColors.textMuted,
  },
  composerContainer: {
    backgroundColor: NatataColors.surface,
    borderTopWidth: 1,
    borderTopColor: NatataColors.border,
    paddingHorizontal: 10,
    paddingTop: 8,
  },
  replyBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: NatataColors.background,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
    marginBottom: 8,
    gap: 8,
  },
  replyBannerBar: {
    width: 3,
    height: 28,
    borderRadius: 2,
    backgroundColor: NatataColors.primary,
  },
  replyBannerContent: {
    flex: 1,
  },
  replyBannerAuthor: {
    fontSize: 11.5,
    fontWeight: '700',
    color: NatataColors.primaryDeep,
  },
  replyBannerText: {
    fontSize: 12,
    color: NatataColors.textSecondary,
  },
  pendingMediaBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: NatataColors.primarySoft,
    borderRadius: 12,
    padding: 8,
    marginBottom: 8,
    gap: 10,
  },
  pendingThumb: {
    width: 46,
    height: 46,
    borderRadius: 8,
    backgroundColor: NatataColors.surfaceMuted,
  },
  pendingDocIcon: {
    width: 46,
    height: 46,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pendingMeta: {
    flex: 1,
  },
  pendingTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: NatataColors.primaryDeep,
  },
  pendingName: {
    fontSize: 11.5,
    color: NatataColors.textSecondary,
  },
  pendingRemoveBtn: {
    padding: 4,
  },
  attachBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingVertical: 8,
    paddingHorizontal: 4,
    marginBottom: 6,
    borderBottomWidth: 1,
    borderBottomColor: NatataColors.border,
  },
  attachOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: NatataColors.background,
    borderRadius: NatataRadius.full,
    borderWidth: 1,
    borderColor: NatataColors.border,
    paddingRight: 14,
    paddingLeft: 6,
    paddingVertical: 5,
  },
  attachIconBox: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  attachOptionText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: NatataColors.textPrimary,
  },
  composerRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 6,
  },
  toolBtn: {
    width: 38,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toolBtnActive: {
    backgroundColor: NatataColors.primarySoft,
  },
  composerInput: {
    flex: 1,
    minHeight: 42,
    maxHeight: 110,
    backgroundColor: NatataColors.background,
    borderRadius: 21,
    borderWidth: 1,
    borderColor: NatataColors.border,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
    color: NatataColors.textPrimary,
  },
  sendBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: NatataColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnDisabled: {
    backgroundColor: '#9DC9C2',
  },
  micBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: NatataColors.primaryDeep,
    alignItems: 'center',
    justifyContent: 'center',
  },
  recordingBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: NatataColors.errorSoft,
    borderRadius: NatataRadius.full,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  cancelRecBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  recStatusWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  recPulseDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: NatataColors.error,
  },
  recTimerText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#991B1B',
  },
  emojiDrawer: {
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: NatataColors.border,
  },
  emojiCatRow: {
    gap: 8,
    paddingBottom: 8,
  },
  emojiCatPill: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: NatataRadius.full,
    backgroundColor: NatataColors.background,
  },
  emojiCatPillActive: {
    backgroundColor: NatataColors.primarySoft,
  },
  emojiCatText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: NatataColors.textSecondary,
  },
  emojiCatTextActive: {
    color: NatataColors.primaryDeep,
    fontWeight: '700',
  },
  emojiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
    paddingBottom: 6,
  },
  emojiCell: {
    width: '16%',
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
  },
  emojiChar: {
    fontSize: 24,
  },
  readOnlyBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
  },
  readOnlyText: {
    fontSize: 12.5,
    color: NatataColors.textSecondary,
  },
  lightboxBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.92)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  lightboxClose: {
    position: 'absolute',
    right: 16,
    zIndex: 10,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  lightboxImg: {
    width: '94%',
    height: '78%',
  },
});
