import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  KeyboardAvoidingView,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { Button, Surface, Text } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path, SvgXml } from 'react-native-svg';

import { WorkspaceErrorState } from '@/components/workspace/WorkspaceErrorState';
import { WorkspaceSubHeader } from '@/components/workspace/WorkspaceSubHeader';
import { NatataColors, NatataRadius, NatataSpacing } from '@/constants/theme';
import { participantService } from '@/services/participantService';
import { realtimeSocket } from '@/services/realtimeSocket';
import { useAuthStore } from '@/store/authStore';
import { natataAlert, useUiStore } from '@/store/uiStore';
import type { SketchRoomMessageDTO } from '@/types/api.types';

interface StrokeItem {
  d: string;
  color: string;
  width: number;
}

interface LiveSegment {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  color: string;
  size: number;
}

const BRUSH_COLORS = [
  '#111827',
  '#E11D48',
  '#2563EB',
  '#059669',
  '#D97706',
  '#7C3AED',
];
const BRUSH_WIDTHS = [3, 6, 10];
const BASE64_ALPHABET =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

function utf8ToBase64(input: string): string {
  const bytes: number[] = [];
  for (let i = 0; i < input.length; i++) {
    const code = input.charCodeAt(i);
    if (code < 0x80) {
      bytes.push(code);
    } else if (code < 0x800) {
      bytes.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
    } else if (code >= 0xd800 && code <= 0xdbff && i + 1 < input.length) {
      const next = input.charCodeAt(++i);
      const cp = 0x10000 + (((code - 0xd800) << 10) | (next - 0xdc00));
      bytes.push(
        0xf0 | (cp >> 18),
        0x80 | ((cp >> 12) & 0x3f),
        0x80 | ((cp >> 6) & 0x3f),
        0x80 | (cp & 0x3f)
      );
    } else {
      bytes.push(
        0xe0 | (code >> 12),
        0x80 | ((code >> 6) & 0x3f),
        0x80 | (code & 0x3f)
      );
    }
  }
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const b1 = bytes[i];
    const has2 = i + 1 < bytes.length;
    const has3 = i + 2 < bytes.length;
    const b2 = has2 ? bytes[i + 1] : 0;
    const b3 = has3 ? bytes[i + 2] : 0;
    out += BASE64_ALPHABET[b1 >> 2];
    out += BASE64_ALPHABET[((b1 & 3) << 4) | (b2 >> 4)];
    out += has2 ? BASE64_ALPHABET[((b2 & 15) << 2) | (b3 >> 6)] : '=';
    out += has3 ? BASE64_ALPHABET[b3 & 63] : '=';
  }
  return out;
}

function base64ToUtf8(b64: string): string {
  const clean = b64.replace(/[^A-Za-z0-9+/=]/g, '');
  const bytes: number[] = [];
  for (let i = 0; i < clean.length; i += 4) {
    const e1 = BASE64_ALPHABET.indexOf(clean[i] ?? 'A');
    const e2 = BASE64_ALPHABET.indexOf(clean[i + 1] ?? 'A');
    const c3 = clean[i + 2];
    const c4 = clean[i + 3];
    const e3 = c3 === '=' ? -1 : BASE64_ALPHABET.indexOf(c3 ?? 'A');
    const e4 = c4 === '=' ? -1 : BASE64_ALPHABET.indexOf(c4 ?? 'A');
    if (e1 < 0 || e2 < 0) continue;
    bytes.push((e1 << 2) | (e2 >> 4));
    if (e3 >= 0) bytes.push(((e2 & 15) << 4) | (e3 >> 2));
    if (e4 >= 0) bytes.push(((e3 & 3) << 6) | e4);
  }
  let out = '';
  let i = 0;
  while (i < bytes.length) {
    const b0 = bytes[i++];
    if (b0 < 0x80) {
      out += String.fromCharCode(b0);
    } else if (b0 < 0xe0 && i < bytes.length) {
      const b1 = bytes[i++];
      out += String.fromCharCode(((b0 & 0x1f) << 6) | (b1 & 0x3f));
    } else if (b0 < 0xf0 && i + 1 < bytes.length) {
      const b1 = bytes[i++];
      const b2 = bytes[i++];
      out += String.fromCharCode(
        ((b0 & 0x0f) << 12) | ((b1 & 0x3f) << 6) | (b2 & 0x3f)
      );
    } else if (i + 2 < bytes.length) {
      const b1 = bytes[i++];
      const b2 = bytes[i++];
      const b3 = bytes[i++];
      const cp =
        ((b0 & 0x07) << 18) |
        ((b1 & 0x3f) << 12) |
        ((b2 & 0x3f) << 6) |
        (b3 & 0x3f);
      const adj = cp - 0x10000;
      out += String.fromCharCode(0xd800 + (adj >> 10), 0xdc00 + (adj & 0x3ff));
    }
  }
  return out;
}

function buildSvgDataUrl(
  strokes: StrokeItem[],
  width: number,
  height: number
): string {
  const safeW = Math.max(100, Math.round(width));
  const safeH = Math.max(100, Math.round(height));
  const paths = strokes
    .map(
      s =>
        `<path d="${s.d}" stroke="${s.color}" stroke-width="${s.width}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`
    )
    .join('');
  const svgXml = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${safeW} ${safeH}" width="${safeW}" height="${safeH}"><rect width="100%" height="100%" fill="#FFFFFF"/>${paths}</svg>`;
  return `data:image/svg+xml;base64,${utf8ToBase64(svgXml)}`;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'P';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export default function SketchRoomScreen() {
  const { trainingId, arenaId, roomId } = useLocalSearchParams<{
    trainingId?: string;
    arenaId?: string;
    roomId?: string;
  }>();
  const paramTrainingId = Array.isArray(trainingId) ? trainingId[0] : trainingId;
  const paramArenaId = Array.isArray(arenaId) ? arenaId[0] : arenaId;
  const paramRoomId = Array.isArray(roomId) ? roomId[0] : roomId;

  const storedId = useUiStore(s => s.activeWorkspaceTrainingId);
  const resolvedTrainingId = paramTrainingId || storedId || '';
  const resolvedArenaId = paramArenaId || '';
  const resolvedRoomId = paramRoomId || '';
  const currentUserId = useAuthStore(s => s.user?.id);
  const currentUserName = useAuthStore(s => s.user?.fullName || 'Kamu');
  const [optimisticMsgs, setOptimisticMsgs] = useState<SketchRoomMessageDTO[]>([]);

  const queryClient = useQueryClient();

  const roomQuery = useQuery({
    queryKey: [
      'sketch-room-state',
      resolvedTrainingId,
      resolvedArenaId,
      resolvedRoomId,
    ],
    queryFn: () =>
      participantService.getSketchRoomState(
        resolvedTrainingId,
        resolvedArenaId,
        resolvedRoomId
      ),
    enabled: Boolean(resolvedTrainingId && resolvedArenaId && resolvedRoomId),
    refetchInterval: 2000,
  });

  const room = roomQuery.data;
  const isDrawer = Boolean(
    room?.viewerCanDraw ||
      (currentUserId && room?.currentDrawerUserId === currentUserId)
  );

  // Canvas state
  const [strokes, setStrokes] = useState<StrokeItem[]>([]);
  const [activeStroke, setActiveStroke] = useState<StrokeItem | null>(null);
  const [remoteLiveSegments, setRemoteLiveSegments] = useState<LiveSegment[]>([]);
  const [sseConnected, setSseConnected] = useState(false);
  const [brushColor, setBrushColor] = useState(BRUSH_COLORS[0]);
  const [brushWidth, setBrushWidth] = useState(BRUSH_WIDTHS[1]);
  const [canvasSize, setCanvasSize] = useState({ width: 340, height: 240 });
  const [guessText, setGuessText] = useState('');
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);

  // Refs so PanResponder always sees latest brush/canvas values
  const strokesRef = useRef<StrokeItem[]>([]);
  const activeStrokeRef = useRef<StrokeItem | null>(null);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);
  const pendingSegmentsRef = useRef<LiveSegment[]>([]);
  const flushTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const currentRoundRef = useRef<number>(room?.currentRound ?? 1);
  const brushColorRef = useRef(brushColor);
  const brushWidthRef = useRef(brushWidth);
  const canvasSizeRef = useRef(canvasSize);
  const isDrawerRef = useRef(isDrawer);

  strokesRef.current = strokes;
  currentRoundRef.current = room?.currentRound ?? 1;
  brushColorRef.current = brushColor;
  brushWidthRef.current = brushWidth;
  canvasSizeRef.current = canvasSize;
  isDrawerRef.current = isDrawer;

  // Reset local & live remote canvas when round or drawer changes
  useEffect(() => {
    setStrokes([]);
    strokesRef.current = [];
    setActiveStroke(null);
    activeStrokeRef.current = null;
    setRemoteLiveSegments([]);
  }, [room?.currentRound, room?.currentDrawerUserId]);

  // WebSocket Real-Time Channel untuk Arena Sketsa (sketch:join / stroke / clear / room_sync)
  useEffect(() => {
    if (!resolvedRoomId) return;

    const joinRoom = () => {
      realtimeSocket.send({ type: 'sketch:join', roomId: resolvedRoomId });
    };

    const unsubStatus = realtimeSocket.subscribeStatus(connected => {
      setSseConnected(connected);
      if (connected) {
        joinRoom();
      }
    });

    if (realtimeSocket.isConnected()) {
      joinRoom();
    } else {
      void realtimeSocket.connect();
    }

    const unsubMsg = realtimeSocket.subscribe(msg => {
      const msgRoomId =
        typeof msg.roomId === 'string'
          ? msg.roomId
          : typeof (msg.data as { roomId?: string } | undefined)?.roomId === 'string'
            ? (msg.data as { roomId?: string }).roomId
            : null;
      if (msgRoomId && msgRoomId !== resolvedRoomId) return;

      if (msg.type === 'sketch:stroke_segment' || msg.type === 'stroke_segment') {
        const seg = (msg.data && typeof msg.data === 'object'
          ? msg.data
          : msg) as Partial<LiveSegment>;
        if (
          typeof seg.x0 === 'number' &&
          typeof seg.y0 === 'number' &&
          typeof seg.x1 === 'number' &&
          typeof seg.y1 === 'number'
        ) {
          setRemoteLiveSegments(prev => [
            ...prev.slice(-900),
            {
              x0: seg.x0!,
              y0: seg.y0!,
              x1: seg.x1!,
              y1: seg.y1!,
              color: seg.color || '#111827',
              size: seg.size || 5,
            },
          ]);
        }
      } else if (msg.type === 'sketch:stroke_batch' || msg.type === 'stroke_batch') {
        const payload = (msg.data && typeof msg.data === 'object'
          ? msg.data
          : msg) as { segments?: LiveSegment[] };
        if (Array.isArray(payload.segments) && payload.segments.length > 0) {
          setRemoteLiveSegments(prev => [
            ...prev.slice(-900),
            ...payload.segments!,
          ]);
        }
      } else if (msg.type === 'sketch:canvas_clear' || msg.type === 'canvas_clear') {
        setRemoteLiveSegments([]);
      } else if (
        msg.type === 'sketch:room_sync' ||
        msg.type === 'sketch:canvas_snapshot' ||
        msg.type === 'room_sync' ||
        msg.type === 'canvas_snapshot'
      ) {
        void queryClient.invalidateQueries({
          queryKey: [
            'sketch-room-state',
            resolvedTrainingId,
            resolvedArenaId,
            resolvedRoomId,
          ],
        });
      }
    });

    return () => {
      realtimeSocket.send({ type: 'sketch:leave', roomId: resolvedRoomId });
      unsubStatus();
      unsubMsg();
    };
  }, [resolvedTrainingId, resolvedArenaId, resolvedRoomId, queryClient]);

  const flushStrokeSegments = useCallback(() => {
    if (flushTimerRef.current) {
      clearTimeout(flushTimerRef.current);
      flushTimerRef.current = null;
    }
    if (pendingSegmentsRef.current.length === 0) return;
    const batch = pendingSegmentsRef.current.splice(0);

    // Prioritas 1: Kirim langsung via WebSocket (zero lag lintas Android <-> Web)
    const sentViaWs = realtimeSocket.send({
      type: 'sketch:stroke_batch',
      roomId: resolvedRoomId,
      round: currentRoundRef.current,
      normalized: true,
      segments: batch.map(s => ({ ...s, normalized: true })),
    });

    // Fallback HTTP bila WebSocket sedang reconnect
    if (!sentViaWs) {
      void participantService.broadcastSketchStroke(
        resolvedTrainingId,
        resolvedArenaId,
        resolvedRoomId,
        {
          type: 'stroke_batch',
          round: currentRoundRef.current,
          segments: batch,
        }
      );
    }
  }, [resolvedTrainingId, resolvedArenaId, resolvedRoomId]);

  const queueSegment = useCallback(
    (seg: LiveSegment) => {
      // Kirim instan per-segmen jika WebSocket terhubung untuk animasi kuas super mulus
      const sentInstant = realtimeSocket.send({
        type: 'sketch:stroke_segment',
        roomId: resolvedRoomId,
        round: currentRoundRef.current,
        x0: seg.x0,
        y0: seg.y0,
        x1: seg.x1,
        y1: seg.y1,
        normalized: true,
        color: seg.color,
        size: seg.size,
      });
      if (sentInstant) return;

      pendingSegmentsRef.current.push(seg);
      if (!flushTimerRef.current) {
        flushTimerRef.current = setTimeout(() => {
          flushStrokeSegments();
        }, 80);
      }
    },
    [resolvedRoomId, flushStrokeSegments]
  );

  // Countdown from room.roundEndsAt
  useEffect(() => {
    if (!room?.roundEndsAt || room.status !== 'PLAYING') {
      setSecondsLeft(null);
      return;
    }
    const updateTimer = () => {
      const diff = Math.max(
        0,
        Math.ceil((new Date(room.roundEndsAt!).getTime() - Date.now()) / 1000)
      );
      setSecondsLeft(Number.isNaN(diff) ? null : diff);
    };
    updateTimer();
    const timer = setInterval(updateTimer, 1000);
    return () => clearInterval(timer);
  }, [room?.roundEndsAt, room?.status]);

  const pushCanvasSnapshot = useCallback(
    async (nextStrokes: StrokeItem[]) => {
      try {
        if (nextStrokes.length === 0) {
          await participantService.saveSketchCanvas(
            resolvedTrainingId,
            resolvedArenaId,
            resolvedRoomId,
            null
          );
          return;
        }
        const dataUrl = buildSvgDataUrl(
          nextStrokes,
          canvasSizeRef.current.width,
          canvasSizeRef.current.height
        );
        await participantService.saveSketchCanvas(
          resolvedTrainingId,
          resolvedArenaId,
          resolvedRoomId,
          dataUrl
        );
      } catch {
        // Biarkan menggambar tetap lancar walau sinkronisasi sementara gagal
      }
    },
    [resolvedTrainingId, resolvedArenaId, resolvedRoomId]
  );

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => isDrawerRef.current,
        onMoveShouldSetPanResponder: () => isDrawerRef.current,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: evt => {
          if (!isDrawerRef.current) return;
          const x = Math.round(evt.nativeEvent.locationX);
          const y = Math.round(evt.nativeEvent.locationY);
          lastPointRef.current = { x, y };
          const next: StrokeItem = {
            d: `M ${x} ${y} L ${x + 0.1} ${y + 0.1}`,
            color: brushColorRef.current,
            width: brushWidthRef.current,
          };
          activeStrokeRef.current = next;
          setActiveStroke(next);
        },
        onPanResponderMove: evt => {
          if (!isDrawerRef.current || !activeStrokeRef.current) return;
          const x = Math.round(evt.nativeEvent.locationX);
          const y = Math.round(evt.nativeEvent.locationY);
          const prevPt = lastPointRef.current ?? { x, y };
          lastPointRef.current = { x, y };
          const updated: StrokeItem = {
            ...activeStrokeRef.current,
            d: `${activeStrokeRef.current.d} L ${x} ${y}`,
          };
          activeStrokeRef.current = updated;
          setActiveStroke(updated);

          const cw = Math.max(1, canvasSizeRef.current.width);
          const ch = Math.max(1, canvasSizeRef.current.height);
          queueSegment({
            x0: Number((prevPt.x / cw).toFixed(4)),
            y0: Number((prevPt.y / ch).toFixed(4)),
            x1: Number((x / cw).toFixed(4)),
            y1: Number((y / ch).toFixed(4)),
            color: brushColorRef.current,
            size: brushWidthRef.current,
          });
        },
        onPanResponderRelease: () => {
          if (!isDrawerRef.current || !activeStrokeRef.current) return;
          const finished = activeStrokeRef.current;
          const nextStrokes = [...strokesRef.current, finished];
          strokesRef.current = nextStrokes;
          activeStrokeRef.current = null;
          lastPointRef.current = null;
          setStrokes(nextStrokes);
          setActiveStroke(null);
          flushStrokeSegments();
          void pushCanvasSnapshot(nextStrokes);
        },
        onPanResponderTerminate: () => {
          activeStrokeRef.current = null;
          lastPointRef.current = null;
          setActiveStroke(null);
          flushStrokeSegments();
        },
      }),
    [pushCanvasSnapshot, queueSegment, flushStrokeSegments]
  );

  const handleUndoStroke = () => {
    if (strokes.length === 0) return;
    const next = strokes.slice(0, -1);
    strokesRef.current = next;
    setStrokes(next);
    void pushCanvasSnapshot(next);
  };

  const handleClearCanvas = () => {
    strokesRef.current = [];
    setStrokes([]);
    setActiveStroke(null);
    const sentViaWs = realtimeSocket.send({
      type: 'sketch:canvas_clear',
      roomId: resolvedRoomId,
      round: currentRoundRef.current,
    });
    if (!sentViaWs) {
      void participantService.broadcastSketchStroke(
        resolvedTrainingId,
        resolvedArenaId,
        resolvedRoomId,
        { type: 'canvas_clear', round: currentRoundRef.current }
      );
    }
    void pushCanvasSnapshot([]);
  };

  const startMutation = useMutation({
    mutationFn: (allowSoloOverride: boolean) =>
      participantService.startSketchRoom(
        resolvedTrainingId,
        resolvedArenaId,
        resolvedRoomId,
        allowSoloOverride
      ),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: [
          'sketch-room-state',
          resolvedTrainingId,
          resolvedArenaId,
          resolvedRoomId,
        ],
      });
    },
    onError: err => {
      natataAlert.error(
        'Belum Bisa Mulai',
        err instanceof Error ? err.message : 'Gagal memulai permainan.'
      );
    },
  });

  const chatMutation = useMutation({
    mutationFn: (text: string) =>
      participantService.sendSketchRoomChat(
        resolvedTrainingId,
        resolvedArenaId,
        resolvedRoomId,
        text
      ),
    onMutate: text => {
      const clean = text.trim();
      setGuessText('');
      const tempId = `local-${Date.now()}`;
      setOptimisticMsgs(prev => [
        ...prev,
        {
          id: tempId,
          roundNo: room?.currentRound ?? 1,
          userId: currentUserId ?? null,
          userName: currentUserName,
          content: clean,
          kind: 'CHAT',
          createdAt: new Date().toISOString(),
        },
      ]);
      return { tempId };
    },
    onSuccess: (res, _text, ctx) => {
      if (res.isCorrect && ctx?.tempId) {
        setOptimisticMsgs(prev =>
          prev.map(m =>
            m.id === ctx.tempId
              ? { ...m, kind: 'CORRECT', content: res.message || `Benar! ${m.content}` }
              : m
          )
        );
      }
      void roomQuery.refetch().then(() => {
        setOptimisticMsgs([]);
      });
    },
    onError: (err, _text, ctx) => {
      if (ctx?.tempId) {
        setOptimisticMsgs(prev => prev.filter(m => m.id !== ctx.tempId));
      }
      natataAlert.error(
        'Gagal Mengirim',
        err instanceof Error ? err.message : 'Gagal mengirim pesan/tebakan.'
      );
    },
  });

  const handleShareCode = async () => {
    if (!room) return;
    try {
      await Share.share({
        message: `Ayo gabung ke room Sketsa Natata "${room.name}"! Kode Room: ${room.roomCode}`,
      });
    } catch {
      // Abaikan batal share
    }
  };

  const decodedGuesserSvg = useMemo(() => {
    if (!room?.canvasDataUrl) return null;
    const prefix = 'data:image/svg+xml;base64,';
    if (!room.canvasDataUrl.startsWith(prefix)) return null;
    return base64ToUtf8(room.canvasDataUrl.slice(prefix.length));
  }, [room?.canvasDataUrl]);

  const sortedPlayers = useMemo(() => {
    return [...(room?.players ?? [])].sort((a, b) => b.score - a.score);
  }, [room?.players]);

  const reversedMessages = useMemo(() => {
    const serverMsgs = room?.messages ?? [];
    const combined = [...serverMsgs, ...optimisticMsgs];
    return combined.reverse();
  }, [room?.messages, optimisticMsgs]);

  if (roomQuery.isLoading) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <WorkspaceSubHeader title="Room Sketsa" subtitle="Menghubungkan..." />
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={NatataColors.primary} />
          <Text style={styles.loadingText}>Memasuki room sketsa...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (roomQuery.isError || !room) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <WorkspaceSubHeader title="Room Sketsa" />
        <WorkspaceErrorState
          message={
            roomQuery.error instanceof Error ? roomQuery.error.message : undefined
          }
          onRetry={() => {
            void roomQuery.refetch();
          }}
        />
      </SafeAreaView>
    );
  }

  const renderMessageItem = ({ item }: { item: SketchRoomMessageDTO }) => {
    if (item.kind === 'CORRECT') {
      return (
        <View style={[styles.msgBubble, styles.msgCorrect]}>
          <MaterialCommunityIcons
            name="check-circle"
            size={14}
            color={NatataColors.success}
          />
          <Text style={styles.msgCorrectText}>{item.content}</Text>
        </View>
      );
    }
    if (item.kind === 'CLOSE') {
      return (
        <View style={[styles.msgBubble, styles.msgClose]}>
          <MaterialCommunityIcons name="fire" size={14} color="#B45309" />
          <Text style={styles.msgCloseText}>{item.content}</Text>
        </View>
      );
    }
    if (item.kind === 'SYSTEM') {
      return (
        <View style={[styles.msgBubble, styles.msgSystem]}>
          <Text style={styles.msgSystemText}>{item.content}</Text>
        </View>
      );
    }
    return (
      <View style={[styles.msgBubble, styles.msgChat]}>
        <Text style={styles.msgUser}>{item.userName || 'Peserta'}: </Text>
        <Text style={styles.msgBody}>{item.content}</Text>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      {/* Header + Timer */}
      <View style={styles.headerWrap}>
        <View style={{ flex: 1 }}>
          <WorkspaceSubHeader
            title={room.name}
            subtitle={`Kode: ${room.roomCode} • Ronde ${room.currentRound}/${room.totalRounds}`}
          />
        </View>
        {room.status === 'PLAYING' && secondsLeft !== null ? (
          <View
            style={[
              styles.liveTimerBadge,
              secondsLeft <= 10 && styles.liveTimerUrgent,
            ]}
          >
            <MaterialCommunityIcons
              name="clock-outline"
              size={14}
              color={secondsLeft <= 10 ? NatataColors.error : NatataColors.primaryDeep}
            />
            <Text
              style={[
                styles.liveTimerText,
                secondsLeft <= 10 && { color: NatataColors.error },
              ]}
            >
              {secondsLeft}d
            </Text>
          </View>
        ) : null}
      </View>

      {/* Players Strip */}
      <View style={styles.playersStripWrap}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.playersStripContent}
        >
          {sortedPlayers.map(p => {
            const pIsDrawer =
              room.status === 'PLAYING' &&
              p.userId === room.currentDrawerUserId;
            const pGuessed =
              room.status === 'PLAYING' &&
              p.guessedRound === room.currentRound &&
              p.userId !== room.currentDrawerUserId;

            return (
              <View
                key={p.id}
                style={[
                  styles.playerChip,
                  pIsDrawer && styles.playerChipDrawer,
                  pGuessed && styles.playerChipGuessed,
                ]}
              >
                {p.avatarUrl ? (
                  <Image
                    source={{ uri: p.avatarUrl }}
                    style={styles.playerAvatar}
                  />
                ) : (
                  <View style={styles.playerAvatarPlaceholder}>
                    <Text style={styles.playerInitial}>
                      {getInitials(p.fullName)}
                    </Text>
                  </View>
                )}
                <View style={styles.playerMeta}>
                  <Text style={styles.playerName} numberOfLines={1}>
                    {p.fullName.split(' ')[0]}
                  </Text>
                  <Text style={styles.playerScore}>{p.score} pts</Text>
                </View>
                {pIsDrawer ? (
                  <MaterialCommunityIcons
                    name="brush"
                    size={13}
                    color={NatataColors.primaryDeep}
                  />
                ) : pGuessed ? (
                  <MaterialCommunityIcons
                    name="check-circle"
                    size={13}
                    color={NatataColors.success}
                  />
                ) : null}
              </View>
            );
          })}
        </ScrollView>
      </View>

      {/* STATE 1: WAITING */}
      {room.status === 'WAITING' ? (
        <ScrollView contentContainerStyle={styles.waitScrollContent}>
          <Surface style={styles.waitCard} elevation={0}>
            <View style={styles.waitCodeBox}>
              <Text style={styles.waitCodeOverline}>KODE ROOM</Text>
              <Text style={styles.waitCodeVal}>{room.roomCode}</Text>
              <Button
                mode="text"
                icon="share-variant-outline"
                onPress={() => {
                  void handleShareCode();
                }}
                compact
              >
                Bagikan Kode Room
              </Button>
            </View>

            <Text style={styles.waitTitle}>
              {room.players.length} Peserta Siap di Lobby
            </Text>
            <Text style={styles.waitDesc}>
              Satu peserta bertugas menggambar kata yang diberikan sistem, sementara peserta lain menebak secepat mungkin lewat kolom obrolan!
            </Text>

            {currentUserId === room.hostUserId ? (
              <Button
                mode="contained"
                icon="play"
                loading={startMutation.isPending}
                disabled={startMutation.isPending}
                onPress={() =>
                  startMutation.mutate(
                    room.isSoloDemo || room.players.length < 2
                  )
                }
                style={styles.startGameBtn}
                contentStyle={{ height: 48 }}
              >
                Mulai Permainan
              </Button>
            ) : (
              <View style={styles.waitingHostBox}>
                <ActivityIndicator size="small" color={NatataColors.primary} />
                <Text style={styles.waitingHostText}>
                  Menunggu host ({room.hostName || 'pembuat room'}) memulai...
                </Text>
              </View>
            )}
          </Surface>
        </ScrollView>
      ) : null}

      {/* STATE 2: FINISHED */}
      {room.status === 'FINISHED' ? (
        <ScrollView contentContainerStyle={styles.waitScrollContent}>
          <Surface style={styles.finishedCard} elevation={0}>
            <MaterialCommunityIcons
              name="trophy-award"
              size={48}
              color="#D97706"
            />
            <Text style={styles.finishedTitle}>Permainan Selesai!</Text>
            <Text style={styles.finishedSub}>
              Berikut peringkat akhir dari {room.totalRounds} ronde sketsa:
            </Text>

            <View style={styles.podiumList}>
              {sortedPlayers.map((p, idx) => (
                <View key={p.id} style={styles.podiumRow}>
                  <Text style={styles.podiumRank}>#{idx + 1}</Text>
                  <Text style={styles.podiumName} numberOfLines={1}>
                    {p.fullName}
                  </Text>
                  <Text style={styles.podiumScore}>
                    {p.score} pts • +{p.xpEarned} XP
                  </Text>
                </View>
              ))}
            </View>

            <Button
              mode="contained"
              onPress={() => router.back()}
              style={styles.backLobbyBtn}
            >
              Kembali ke Lobby Sketsa
            </Button>
          </Surface>
        </ScrollView>
      ) : null}

      {/* STATE 3: PLAYING */}
      {room.status === 'PLAYING' ? (
        <KeyboardAvoidingView
          style={styles.playingContainer}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          {/* Prompt / Hint Banner */}
          {isDrawer ? (
            <View style={styles.drawerPromptBanner}>
              <View style={styles.promptLeft}>
                <Text style={styles.drawerOverline}>GILIRANMU MENGGAMBAR!</Text>
                <Text style={styles.secretWordText}>
                  {room.secretWord ||
                    room.secretPrompt ||
                    room.categoryHint ||
                    room.clue ||
                    'Menyiapkan topik gambar...'}
                </Text>
                {room.clue ? (
                  <Text style={styles.drawerClue}>Petunjuk: {room.clue}</Text>
                ) : null}
              </View>
              <MaterialCommunityIcons name="brush" size={26} color="#FFFFFF" />
            </View>
          ) : (
            <View style={styles.guesserHintBanner}>
              <View style={styles.guesserTopRow}>
                <Text style={styles.guesserDrawerLabel}>
                  Penggambar: {room.currentDrawerName || 'Peserta'}
                  {sseConnected ? ' • Live' : ''}
                </Text>
                {room.categoryHint ? (
                  <View style={styles.catHintPill}>
                    <Text style={styles.catHintText}>{room.categoryHint}</Text>
                  </View>
                ) : null}
              </View>
              {room.letterHint ? (
                <Text style={styles.letterHintText}>{room.letterHint}</Text>
              ) : (
                <Text style={styles.guesserSub}>
                  Tebak kata yang digambar pada kolom chat di bawah!
                </Text>
              )}
            </View>
          )}

          {/* Canvas Box */}
          <View
            style={styles.canvasBox}
            onLayout={e => {
              const { width, height } = e.nativeEvent.layout;
              if (width > 0 && height > 0) {
                setCanvasSize({ width, height });
              }
            }}
            {...(isDrawer ? panResponder.panHandlers : {})}
          >
            {isDrawer ? (
              <Svg width="100%" height="100%">
                {strokes.map((st, idx) => (
                  <Path
                    key={`s-${idx}`}
                    d={st.d}
                    stroke={st.color}
                    strokeWidth={st.width}
                    fill="none"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                ))}
                {activeStroke ? (
                  <Path
                    d={activeStroke.d}
                    stroke={activeStroke.color}
                    strokeWidth={activeStroke.width}
                    fill="none"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                ) : null}
              </Svg>
            ) : remoteLiveSegments.length > 0 ? (
              <Svg width="100%" height="100%">
                {remoteLiveSegments.map((seg, idx) => {
                  const isNorm =
                    seg.x0 <= 1 && seg.y0 <= 1 && seg.x1 <= 1 && seg.y1 <= 1;
                  const x0 = isNorm ? seg.x0 * canvasSize.width : seg.x0;
                  const y0 = isNorm ? seg.y0 * canvasSize.height : seg.y0;
                  const x1 = isNorm ? seg.x1 * canvasSize.width : seg.x1;
                  const y1 = isNorm ? seg.y1 * canvasSize.height : seg.y1;
                  return (
                    <Path
                      key={`rl-${idx}`}
                      d={`M ${x0} ${y0} L ${x1} ${y1}`}
                      stroke={seg.color}
                      strokeWidth={seg.size}
                      fill="none"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  );
                })}
              </Svg>
            ) : decodedGuesserSvg ? (
              <SvgXml xml={decodedGuesserSvg} width="100%" height="100%" />
            ) : room.canvasDataUrl ? (
              <Image
                source={{ uri: room.canvasDataUrl }}
                style={{ width: '100%', height: '100%' }}
                resizeMode="contain"
              />
            ) : (
              <View style={styles.emptyCanvasState}>
                <MaterialCommunityIcons
                  name="gesture"
                  size={28}
                  color={NatataColors.textMuted}
                />
                <Text style={styles.emptyCanvasText}>
                  Menunggu {room.currentDrawerName || 'penggambar'} mulai menggambar...
                </Text>
              </View>
            )}
          </View>

          {/* Drawer Brush Toolbar */}
          {isDrawer ? (
            <View style={styles.toolbarRow}>
              <View style={styles.colorRow}>
                {BRUSH_COLORS.map(c => (
                  <Pressable
                    key={c}
                    onPress={() => setBrushColor(c)}
                    style={[
                      styles.colorDot,
                      { backgroundColor: c },
                      brushColor === c && styles.colorDotActive,
                    ]}
                  />
                ))}
              </View>

              <View style={styles.toolActionRow}>
                {BRUSH_WIDTHS.map(w => (
                  <Pressable
                    key={w}
                    onPress={() => setBrushWidth(w)}
                    style={[
                      styles.widthBtn,
                      brushWidth === w && styles.widthBtnActive,
                    ]}
                  >
                    <View
                      style={{
                        width: w + 4,
                        height: w + 4,
                        borderRadius: (w + 4) / 2,
                        backgroundColor:
                          brushWidth === w ? '#FFFFFF' : NatataColors.textPrimary,
                      }}
                    />
                  </Pressable>
                ))}

                <Pressable onPress={handleUndoStroke} style={styles.iconToolBtn}>
                  <MaterialCommunityIcons
                    name="undo"
                    size={17}
                    color={NatataColors.textPrimary}
                  />
                </Pressable>
                <Pressable onPress={handleClearCanvas} style={styles.iconToolBtn}>
                  <MaterialCommunityIcons
                    name="trash-can-outline"
                    size={17}
                    color={NatataColors.error}
                  />
                </Pressable>
              </View>
            </View>
          ) : null}

          {/* Live Chat & Guess Feed */}
          <FlatList
            data={reversedMessages}
            keyExtractor={item => item.id}
            renderItem={renderMessageItem}
            inverted
            style={styles.chatList}
            contentContainerStyle={styles.chatListContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          />

          {/* Input Bar */}
          <View style={styles.chatInputBar}>
            {isDrawer ? (
              <View style={styles.drawerChatLocked}>
                <MaterialCommunityIcons
                  name="information-outline"
                  size={16}
                  color={NatataColors.textSecondary}
                />
                <Text style={styles.drawerChatLockedText}>
                  Kamu sedang menggambar — jangan beri bocoran kata!
                </Text>
              </View>
            ) : (
              <>
                <TextInput
                  value={guessText}
                  onChangeText={setGuessText}
                  placeholder="Ketik tebakanmu di sini..."
                  placeholderTextColor={NatataColors.textMuted}
                  returnKeyType="send"
                  onSubmitEditing={() => {
                    if (guessText.trim() && !chatMutation.isPending) {
                      chatMutation.mutate(guessText.trim());
                    }
                  }}
                  style={styles.guessInput}
                />
                <Pressable
                  disabled={!guessText.trim() || chatMutation.isPending}
                  onPress={() => chatMutation.mutate(guessText.trim())}
                  style={[
                    styles.sendBtn,
                    (!guessText.trim() || chatMutation.isPending) && {
                      opacity: 0.5,
                    },
                  ]}
                >
                  {chatMutation.isPending ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <MaterialCommunityIcons name="send" size={18} color="#FFFFFF" />
                  )}
                </Pressable>
              </>
            )}
          </View>
        </KeyboardAvoidingView>
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: NatataColors.background,
  },
  headerWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: NatataColors.surface,
  },
  liveTimerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: NatataColors.primarySoft,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: NatataRadius.full,
    marginRight: NatataSpacing.lg,
  },
  liveTimerUrgent: {
    backgroundColor: NatataColors.errorSoft,
  },
  liveTimerText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: NatataColors.primaryDeep,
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
  playersStripWrap: {
    flexShrink: 0,
    height: 62,
    backgroundColor: NatataColors.surface,
    borderBottomWidth: 1,
    borderBottomColor: NatataColors.border,
  },
  playersStripContent: {
    paddingHorizontal: NatataSpacing.lg,
    gap: 8,
    alignItems: 'center',
  },
  playerChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: NatataColors.background,
    borderWidth: 1,
    borderColor: NatataColors.border,
    borderRadius: NatataRadius.full,
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  playerChipDrawer: {
    backgroundColor: NatataColors.primarySoft,
    borderColor: NatataColors.primary,
  },
  playerChipGuessed: {
    backgroundColor: NatataColors.successSoft,
    borderColor: NatataColors.success,
  },
  playerAvatar: {
    width: 26,
    height: 26,
    borderRadius: 13,
  },
  playerAvatarPlaceholder: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: NatataColors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playerInitial: {
    fontSize: 10,
    fontWeight: '800',
    color: NatataColors.primaryDeep,
  },
  playerMeta: {
    maxWidth: 72,
  },
  playerName: {
    fontSize: 11,
    fontWeight: '700',
    color: NatataColors.textPrimary,
  },
  playerScore: {
    fontSize: 10,
    fontWeight: '700',
    color: NatataColors.primaryDark,
  },
  waitScrollContent: {
    padding: NatataSpacing.lg,
    paddingBottom: 40,
  },
  waitCard: {
    backgroundColor: NatataColors.surface,
    borderRadius: NatataRadius.xl,
    borderWidth: 1,
    borderColor: NatataColors.border,
    padding: NatataSpacing.xl,
    alignItems: 'center',
    gap: 12,
  },
  waitCodeBox: {
    backgroundColor: NatataColors.primarySoft,
    borderRadius: NatataRadius.lg,
    borderWidth: 1,
    borderColor: NatataColors.primarySoftBorder,
    paddingHorizontal: 22,
    paddingVertical: 12,
    alignItems: 'center',
    width: '100%',
  },
  waitCodeOverline: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 1,
    color: NatataColors.primaryDark,
  },
  waitCodeVal: {
    fontSize: 28,
    fontWeight: '900',
    letterSpacing: 4,
    color: NatataColors.primaryDeep,
    marginTop: 2,
  },
  waitTitle: {
    fontSize: 16.5,
    fontWeight: '800',
    color: NatataColors.textPrimary,
  },
  waitDesc: {
    fontSize: 13,
    lineHeight: 19,
    color: NatataColors.textSecondary,
    textAlign: 'center',
  },
  startGameBtn: {
    width: '100%',
    borderRadius: NatataRadius.lg,
    backgroundColor: NatataColors.primary,
    marginTop: 4,
  },
  waitingHostBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: NatataColors.surfaceMuted,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: NatataRadius.md,
  },
  waitingHostText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: NatataColors.textSecondary,
  },
  finishedCard: {
    backgroundColor: NatataColors.surface,
    borderRadius: NatataRadius.xl,
    borderWidth: 1,
    borderColor: NatataColors.border,
    padding: NatataSpacing.xl,
    alignItems: 'center',
    gap: 10,
  },
  finishedTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: NatataColors.textPrimary,
  },
  finishedSub: {
    fontSize: 13,
    color: NatataColors.textSecondary,
    textAlign: 'center',
  },
  podiumList: {
    width: '100%',
    gap: 8,
    marginVertical: 6,
  },
  podiumRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: NatataColors.background,
    borderRadius: NatataRadius.md,
    padding: 12,
    borderWidth: 1,
    borderColor: NatataColors.border,
  },
  podiumRank: {
    width: 28,
    fontSize: 14,
    fontWeight: '900',
    color: '#B45309',
  },
  podiumName: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '700',
    color: NatataColors.textPrimary,
  },
  podiumScore: {
    fontSize: 12.5,
    fontWeight: '800',
    color: NatataColors.primaryDeep,
  },
  backLobbyBtn: {
    width: '100%',
    borderRadius: NatataRadius.lg,
    backgroundColor: NatataColors.primary,
    marginTop: 6,
  },
  playingContainer: {
    flex: 1,
    paddingHorizontal: NatataSpacing.md,
    paddingTop: NatataSpacing.sm,
    gap: 8,
  },
  drawerPromptBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: NatataColors.primaryDeep,
    borderRadius: NatataRadius.lg,
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 10,
  },
  promptLeft: {
    flex: 1,
  },
  drawerOverline: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
    color: '#CCFBF1',
  },
  secretWordText: {
    fontSize: 18,
    fontWeight: '900',
    color: '#FFFFFF',
    marginTop: 1,
  },
  drawerClue: {
    fontSize: 11.5,
    color: '#E6F6F3',
    marginTop: 2,
  },
  guesserHintBanner: {
    backgroundColor: NatataColors.surface,
    borderRadius: NatataRadius.lg,
    borderWidth: 1,
    borderColor: NatataColors.border,
    paddingHorizontal: 14,
    paddingVertical: 9,
    gap: 4,
  },
  guesserTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  guesserDrawerLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: NatataColors.textSecondary,
  },
  catHintPill: {
    backgroundColor: NatataColors.primarySoft,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: NatataRadius.full,
  },
  catHintText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: NatataColors.primaryDeep,
  },
  letterHintText: {
    fontSize: 17,
    fontWeight: '900',
    letterSpacing: 2.5,
    color: NatataColors.textPrimary,
    textAlign: 'center',
  },
  guesserSub: {
    fontSize: 12,
    color: NatataColors.textSecondary,
  },
  canvasBox: {
    height: 240,
    backgroundColor: '#FFFFFF',
    borderRadius: NatataRadius.lg,
    borderWidth: 1.5,
    borderColor: NatataColors.border,
    overflow: 'hidden',
  },
  emptyCanvasState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    padding: 16,
  },
  emptyCanvasText: {
    fontSize: 12.5,
    color: NatataColors.textMuted,
    textAlign: 'center',
  },
  toolbarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: NatataColors.surface,
    borderRadius: NatataRadius.md,
    borderWidth: 1,
    borderColor: NatataColors.border,
    paddingHorizontal: 10,
    paddingVertical: 6,
    gap: 8,
  },
  colorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  colorDot: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  colorDotActive: {
    borderColor: '#FFFFFF',
    transform: [{ scale: 1.15 }],
  },
  toolActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  widthBtn: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: NatataColors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  widthBtnActive: {
    backgroundColor: NatataColors.primary,
  },
  iconToolBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: NatataColors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chatList: {
    flex: 1,
  },
  chatListContent: {
    gap: 6,
    paddingVertical: 4,
  },
  msgBubble: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: NatataRadius.md,
  },
  msgCorrect: {
    backgroundColor: NatataColors.successSoft,
  },
  msgCorrectText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: NatataColors.success,
    flex: 1,
  },
  msgClose: {
    backgroundColor: NatataColors.warningSoft,
  },
  msgCloseText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#B45309',
    flex: 1,
  },
  msgSystem: {
    backgroundColor: NatataColors.infoSoft,
  },
  msgSystemText: {
    fontSize: 11.5,
    fontStyle: 'italic',
    color: NatataColors.info,
    flex: 1,
  },
  msgChat: {
    backgroundColor: NatataColors.surface,
    borderWidth: 1,
    borderColor: NatataColors.border,
    flexWrap: 'wrap',
  },
  msgUser: {
    fontSize: 12.5,
    fontWeight: '800',
    color: NatataColors.primaryDeep,
  },
  msgBody: {
    fontSize: 12.5,
    color: NatataColors.textPrimary,
    flexShrink: 1,
  },
  chatInputBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
  },
  drawerChatLocked: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: NatataColors.surfaceMuted,
    paddingVertical: 11,
    borderRadius: NatataRadius.md,
  },
  drawerChatLockedText: {
    fontSize: 12,
    fontWeight: '600',
    color: NatataColors.textSecondary,
  },
  guessInput: {
    flex: 1,
    backgroundColor: NatataColors.surface,
    borderWidth: 1,
    borderColor: NatataColors.border,
    borderRadius: NatataRadius.full,
    paddingHorizontal: 14,
    height: 42,
    fontSize: 13.5,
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
});
