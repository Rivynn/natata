import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useMutation } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import type { ComponentRef } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { Text } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { NatataColors, NatataRadius, NatataSpacing } from '@/constants/theme';
import { participantService } from '@/services/participantService';
import { natataAlert } from '@/store/uiStore';
import type { AiChatMessageDTO } from '@/types/api.types';

const QUICK_PROMPTS = [
  'Jadwal kelas saya hari ini',
  'Cek status pendaftaran pelatihan saya',
  'Rekomendasi pelatihan yang sedang dibuka',
  'Cara mendapatkan e-sertifikat pelatihan',
];

export default function AiAssistantScreen() {
  const insets = useSafeAreaInsets();
  const listRef = useRef<ComponentRef<typeof FlatList<AiChatMessageDTO>>>(null);

  const [draft, setDraft] = useState('');
  const [messages, setMessages] = useState<AiChatMessageDTO[]>([
    {
      id: 'welcome-ai',
      role: 'assistant',
      content:
        'Halo! Saya Nata, Asisten Virtual AI DISKOP. Tanyakan jadwal pelatihan hari ini, status pendaftaran, rekomendasi kelas, atau bantuan lainnya.',
      createdAt: new Date().toISOString(),
    },
  ]);

  const sendMutation = useMutation({
    mutationFn: async (text: string) => {
      const history = messages.map(m => ({ role: m.role, content: m.content }));
      return participantService.sendAiChatMessage(text, history);
    },
    onSuccess: res => {
      const aiMsg: AiChatMessageDTO = {
        id: `ai-${Date.now()}`,
        role: 'assistant',
        content: res.reply,
        createdAt: new Date().toISOString(),
      };
      setMessages(prev => [...prev, aiMsg]);
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 100);
    },
    onError: err => {
      natataAlert.error(
        'Asisten AI Sedang Sibuk',
        err instanceof Error
          ? err.message
          : 'Gagal mendapatkan respons dari Asisten AI Nata.'
      );
    },
  });

  const escalateMutation = useMutation({
    mutationFn: () => {
      const lastUser = [...messages].reverse().find(m => m.role === 'user');
      return participantService.escalateAiChatToAdmin(lastUser?.content);
    },
    onSuccess: res => {
      if (res.roomId) {
        router.push({
          pathname: '/chat/[roomId]',
          params: {
            roomId: res.roomId,
            title: 'Admin DISKOP',
            subtitle: 'Bantuan Langsung',
          },
        });
      } else {
        natataAlert.success('Terhubung ke Admin', res.message);
      }
    },
    onError: err => {
      natataAlert.error(
        'Gagal Eskalasi',
        err instanceof Error ? err.message : 'Belum dapat menghubungi Admin.'
      );
    },
  });

  const handleSend = (overrideText?: string) => {
    const clean = (overrideText ?? draft).trim();
    if (!clean || sendMutation.isPending) return;

    const userMsg: AiChatMessageDTO = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: clean,
      createdAt: new Date().toISOString(),
    };
    setMessages(prev => [...prev, userMsg]);
    if (!overrideText) setDraft('');
    setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 80);
    sendMutation.mutate(clean);
  };

  return (
    <KeyboardAvoidingView
      style={[styles.container, { paddingTop: insets.top }]}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      {/* Header */}
      <View style={styles.header}>
        <Pressable style={styles.backBtn} onPress={() => router.back()} hitSlop={8}>
          <MaterialCommunityIcons
            name="arrow-left"
            size={20}
            color={NatataColors.textPrimary}
          />
        </Pressable>

        <View style={styles.aiAvatarWrap}>
          <Image
            source={require('../../assets/natata-logo.png')}
            style={styles.aiAvatarLogo}
            resizeMode="contain"
          />
        </View>

        <View style={styles.headerMeta}>
          <Text style={styles.headerTitle} numberOfLines={1}>
            Nata · Asisten AI
          </Text>
          <Text style={styles.headerSub} numberOfLines={1}>
            Aktif 24/7 • Terhubung ke data pelatihan
          </Text>
        </View>

        <Pressable
          style={styles.escalateBtn}
          disabled={escalateMutation.isPending}
          onPress={() => {
            natataAlert.confirm({
              title: 'Hubungkan ke Admin?',
              message:
                'Percakapan ini akan diteruskan ke ruang obrolan Admin DISKOP untuk bantuan langsung.',
              confirmText: 'Hubungkan',
              cancelText: 'Batal',
              onConfirm: () => escalateMutation.mutate(),
            });
          }}
        >
          {escalateMutation.isPending ? (
            <ActivityIndicator size={14} color={NatataColors.primaryDeep} />
          ) : (
            <>
              <MaterialCommunityIcons
                name="headset"
                size={15}
                color={NatataColors.primaryDeep}
              />
              <Text style={styles.escalateText}>Admin</Text>
            </>
          )}
        </Pressable>
      </View>

      {/* Messages */}
      <FlatList
        ref={listRef}
        data={messages}
        keyExtractor={item => item.id}
        contentContainerStyle={styles.feedContent}
        showsVerticalScrollIndicator={false}
        renderItem={({ item }) => {
          const isUser = item.role === 'user';
          return (
            <View
              style={[
                styles.msgRow,
                isUser ? styles.msgRowUser : styles.msgRowAi,
              ]}
            >
              <View
                style={[
                  styles.bubble,
                  isUser ? styles.bubbleUser : styles.bubbleAi,
                ]}
              >
                {!isUser ? (
                  <View style={styles.aiBadgeRow}>
                    <MaterialCommunityIcons
                      name="star-four-points"
                      size={12}
                      color={NatataColors.primaryDeep}
                    />
                    <Text style={styles.aiBadgeLabel}>Nata AI</Text>
                  </View>
                ) : null}
                <Text
                  style={[styles.msgText, isUser && { color: '#FFFFFF' }]}
                >
                  {item.content}
                </Text>
              </View>
            </View>
          );
        }}
        ListFooterComponent={
          sendMutation.isPending ? (
            <View style={styles.typingPill}>
              <ActivityIndicator size="small" color={NatataColors.primary} />
              <Text style={styles.typingText}>Nata sedang mengetik...</Text>
            </View>
          ) : undefined
        }
      />

      {/* Quick Prompts */}
      <View style={styles.promptsWrap}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.promptsContent}
        >
          {QUICK_PROMPTS.map(prompt => (
            <Pressable
              key={prompt}
              style={styles.promptChip}
              disabled={sendMutation.isPending}
              onPress={() => handleSend(prompt)}
            >
              <Text style={styles.promptChipText}>{prompt}</Text>
            </Pressable>
          ))}
        </ScrollView>
      </View>

      {/* Composer */}
      <View
        style={[
          styles.composerWrap,
          { paddingBottom: Math.max(insets.bottom, 10) },
        ]}
      >
        <TextInput
          value={draft}
          onChangeText={setDraft}
          placeholder="Tanya Nata seputar pelatihanmu..."
          placeholderTextColor={NatataColors.textMuted}
          style={styles.input}
          multiline
          maxLength={1000}
        />
        <Pressable
          disabled={!draft.trim() || sendMutation.isPending}
          onPress={() => handleSend()}
          style={[
            styles.sendBtn,
            (!draft.trim() || sendMutation.isPending) && styles.sendBtnDisabled,
          ]}
        >
          <MaterialCommunityIcons name="send" size={18} color="#FFFFFF" />
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: NatataColors.background,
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
  aiAvatarWrap: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: NatataColors.primarySoft,
    borderWidth: 1,
    borderColor: NatataColors.primarySoftBorder,
    padding: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  aiAvatarLogo: {
    width: '100%',
    height: '100%',
  },
  headerMeta: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: NatataColors.textPrimary,
  },
  headerSub: {
    fontSize: 11.5,
    color: NatataColors.textSecondary,
  },
  escalateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: NatataColors.primarySoft,
    borderWidth: 1,
    borderColor: NatataColors.primarySoftBorder,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: NatataRadius.full,
  },
  escalateText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: NatataColors.primaryDeep,
  },
  feedContent: {
    padding: NatataSpacing.lg,
    gap: 10,
  },
  msgRow: {
    flexDirection: 'row',
  },
  msgRowUser: {
    justifyContent: 'flex-end',
  },
  msgRowAi: {
    justifyContent: 'flex-start',
  },
  bubble: {
    maxWidth: '84%',
    borderRadius: 16,
    paddingHorizontal: 13,
    paddingVertical: 10,
    gap: 4,
  },
  bubbleUser: {
    backgroundColor: NatataColors.primary,
    borderBottomRightRadius: 4,
  },
  bubbleAi: {
    backgroundColor: NatataColors.surface,
    borderWidth: 1,
    borderColor: NatataColors.border,
    borderBottomLeftRadius: 4,
  },
  aiBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  aiBadgeLabel: {
    fontSize: 10.5,
    fontWeight: '800',
    color: NatataColors.primaryDeep,
  },
  msgText: {
    fontSize: 13.5,
    lineHeight: 20,
    color: NatataColors.textPrimary,
  },
  typingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    alignSelf: 'flex-start',
    backgroundColor: NatataColors.surface,
    borderRadius: NatataRadius.full,
    borderWidth: 1,
    borderColor: NatataColors.border,
    paddingHorizontal: 12,
    paddingVertical: 7,
    marginTop: 4,
  },
  typingText: {
    fontSize: 12,
    color: NatataColors.textSecondary,
  },
  promptsWrap: {
    flexShrink: 0,
    height: 44,
    backgroundColor: NatataColors.surface,
    borderTopWidth: 1,
    borderTopColor: NatataColors.border,
  },
  promptsContent: {
    paddingHorizontal: NatataSpacing.md,
    gap: 8,
    alignItems: 'center',
  },
  promptChip: {
    backgroundColor: NatataColors.primarySoft,
    borderWidth: 1,
    borderColor: NatataColors.primarySoftBorder,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: NatataRadius.full,
  },
  promptChipText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: NatataColors.primaryDeep,
  },
  composerWrap: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    paddingHorizontal: NatataSpacing.md,
    paddingTop: 8,
    backgroundColor: NatataColors.surface,
  },
  input: {
    flex: 1,
    minHeight: 42,
    maxHeight: 110,
    backgroundColor: NatataColors.background,
    borderWidth: 1,
    borderColor: NatataColors.border,
    borderRadius: 21,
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
});
