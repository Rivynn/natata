import { MaterialCommunityIcons } from '@expo/vector-icons';
import {
  setAudioModeAsync,
  useAudioPlayer,
  useAudioPlayerStatus,
} from 'expo-audio';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';

import { NatataColors, NatataRadius } from '@/constants/theme';

interface VoiceNoteBubbleProps {
  uri: string;
  title?: string | null;
  isOwn?: boolean;
}

function formatAudioSeconds(seconds?: number): string {
  if (!seconds || Number.isNaN(seconds) || seconds <= 0) return '0:00';
  const total = Math.round(seconds);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function VoiceNoteBubble({ uri, title, isOwn }: VoiceNoteBubbleProps) {
  const player = useAudioPlayer(uri, { updateInterval: 250 });
  const status = useAudioPlayerStatus(player);

  const isPlaying = Boolean(status.playing);
  const duration = status.duration > 0 ? status.duration : 0;
  const current = status.currentTime > 0 ? status.currentTime : 0;
  const progressPct =
    duration > 0 ? Math.min(100, Math.round((current / duration) * 100)) : 0;

  const handleTogglePlay = async () => {
    try {
      await setAudioModeAsync({
        allowsRecording: false,
        playsInSilentMode: true,
      });
      if (isPlaying) {
        player.pause();
      } else {
        if (duration > 0 && current >= duration - 0.15) {
          await player.seekTo(0);
        }
        player.play();
      }
    } catch {
      // Abaikan jika audio gagal diputar sementara
    }
  };

  return (
    <View style={[styles.container, isOwn && styles.containerOwn]}>
      <Pressable
        onPress={() => {
          void handleTogglePlay();
        }}
        style={styles.playBtn}
        hitSlop={6}
      >
        <MaterialCommunityIcons
          name={isPlaying ? 'pause' : 'play'}
          size={20}
          color="#FFFFFF"
        />
      </Pressable>

      <View style={styles.trackArea}>
        <View style={styles.trackRow}>
          <MaterialCommunityIcons
            name="waveform"
            size={16}
            color={NatataColors.primaryDeep}
          />
          <Text style={styles.label} numberOfLines={1}>
            {title && !title.startsWith('voice-note-') ? title : 'Pesan Suara'}
          </Text>
        </View>

        <View style={styles.barBg}>
          <View style={[styles.barFill, { width: `${progressPct}%` }]} />
        </View>

        <Text style={styles.timeText}>
          {isPlaying || current > 0
            ? `${formatAudioSeconds(current)}${duration > 0 ? ` / ${formatAudioSeconds(duration)}` : ''}`
            : duration > 0
            ? formatAudioSeconds(duration)
            : 'Ketuk putar'}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(15, 157, 138, 0.08)',
    borderRadius: NatataRadius.md,
    paddingHorizontal: 10,
    paddingVertical: 8,
    minWidth: 205,
    marginBottom: 4,
  },
  containerOwn: {
    backgroundColor: 'rgba(255, 255, 255, 0.55)',
  },
  playBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: NatataColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  trackArea: {
    flex: 1,
    gap: 4,
  },
  trackRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    color: NatataColors.textPrimary,
    flex: 1,
  },
  barBg: {
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(19, 32, 28, 0.12)',
    overflow: 'hidden',
  },
  barFill: {
    height: 4,
    backgroundColor: NatataColors.primary,
  },
  timeText: {
    fontSize: 10.5,
    fontWeight: '600',
    color: NatataColors.textSecondary,
  },
});
