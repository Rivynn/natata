import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useEffect, useRef } from 'react';
import {
  Animated,
  Modal,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import { Text } from 'react-native-paper';

import { NatataColors, NatataRadius, NatataSpacing } from '@/constants/theme';
import { type AlertDialogVariant, useUiStore } from '@/store/uiStore';

function getVariantVisual(variant: AlertDialogVariant = 'info') {
  switch (variant) {
    case 'success':
      return {
        icon: 'check-circle' as const,
        color: NatataColors.success,
        softBg: NatataColors.successSoft,
        ringBg: 'rgba(22, 163, 74, 0.14)',
      };
    case 'error':
      return {
        icon: 'alert-circle' as const,
        color: NatataColors.error,
        softBg: NatataColors.errorSoft,
        ringBg: 'rgba(220, 38, 38, 0.14)',
      };
    case 'warning':
      return {
        icon: 'alert' as const,
        color: NatataColors.warning,
        softBg: NatataColors.warningSoft,
        ringBg: 'rgba(217, 119, 6, 0.14)',
      };
    case 'confirm':
      return {
        icon: 'help-circle' as const,
        color: NatataColors.primaryDeep,
        softBg: NatataColors.primarySoft,
        ringBg: 'rgba(15, 157, 138, 0.14)',
      };
    default:
      return {
        icon: 'information' as const,
        color: NatataColors.primaryDeep,
        softBg: NatataColors.primarySoft,
        ringBg: 'rgba(15, 157, 138, 0.14)',
      };
  }
}

export function NatataAlertModal() {
  const alertDialog = useUiStore(s => s.alertDialog);
  const hideAlert = useUiStore(s => s.hideAlert);

  const scaleAnim = useRef(new Animated.Value(0.9)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!alertDialog) {
      scaleAnim.setValue(0.9);
      opacityAnim.setValue(0);
      return;
    }

    Animated.parallel([
      Animated.spring(scaleAnim, {
        toValue: 1,
        tension: 85,
        friction: 8,
        useNativeDriver: true,
      }),
      Animated.timing(opacityAnim, {
        toValue: 1,
        duration: 160,
        useNativeDriver: true,
      }),
    ]).start();
  }, [alertDialog, scaleAnim, opacityAnim]);

  if (!alertDialog) return null;

  const variant = alertDialog.variant || 'info';
  const visual = getVariantVisual(variant);
  const isConfirmDialog =
    variant === 'confirm' || Boolean(alertDialog.cancelText);

  const handleConfirm = () => {
    const cb = alertDialog.onConfirm;
    hideAlert();
    cb?.();
  };

  const handleCancel = () => {
    const cb = alertDialog.onCancel;
    hideAlert();
    cb?.();
  };

  return (
    <Modal
      visible={Boolean(alertDialog)}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={isConfirmDialog ? handleCancel : handleConfirm}
    >
      <View style={styles.backdrop}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={isConfirmDialog ? handleCancel : handleConfirm}
        />

        <Animated.View
          style={[
            styles.card,
            {
              opacity: opacityAnim,
              transform: [{ scale: scaleAnim }],
            },
          ]}
        >
          <View style={[styles.iconHalo, { backgroundColor: visual.ringBg }]}>
            <View style={[styles.iconCircle, { backgroundColor: visual.softBg }]}>
              <MaterialCommunityIcons
                name={visual.icon}
                size={34}
                color={visual.color}
              />
            </View>
          </View>

          <Text style={styles.title}>{alertDialog.title}</Text>
          <Text style={styles.message}>{alertDialog.message}</Text>

          <View style={styles.btnRow}>
            {isConfirmDialog ? (
              <Pressable
                onPress={handleCancel}
                style={({ pressed }) => [
                  styles.cancelBtn,
                  pressed && styles.btnPressed,
                ]}
              >
                <Text style={styles.cancelText}>
                  {alertDialog.cancelText || 'Batal'}
                </Text>
              </Pressable>
            ) : null}

            <Pressable
              onPress={handleConfirm}
              style={({ pressed }) => [
                styles.confirmBtn,
                alertDialog.destructive
                  ? styles.confirmBtnDestructive
                  : variant === 'error'
                  ? styles.confirmBtnError
                  : styles.confirmBtnPrimary,
                pressed && styles.btnPressed,
              ]}
            >
              <Text style={styles.confirmText}>
                {alertDialog.confirmText || 'Oke'}
              </Text>
            </Pressable>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(11, 26, 22, 0.52)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: NatataSpacing.xl,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: NatataColors.surface,
    borderRadius: 24,
    paddingHorizontal: NatataSpacing.xl,
    paddingTop: NatataSpacing.xl,
    paddingBottom: NatataSpacing.lg,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: NatataColors.border,
    shadowColor: '#0B2420',
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.24,
    shadowRadius: 24,
    elevation: 16,
  },
  iconHalo: {
    width: 78,
    height: 78,
    borderRadius: 39,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  iconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 17.5,
    fontWeight: '800',
    color: NatataColors.textPrimary,
    textAlign: 'center',
    lineHeight: 23,
  },
  message: {
    marginTop: 7,
    fontSize: 13.5,
    lineHeight: 20,
    color: NatataColors.textSecondary,
    textAlign: 'center',
  },
  btnRow: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
    marginTop: 22,
  },
  cancelBtn: {
    flex: 1,
    height: 46,
    borderRadius: NatataRadius.full,
    backgroundColor: NatataColors.surfaceMuted,
    borderWidth: 1,
    borderColor: NatataColors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: NatataColors.textSecondary,
  },
  confirmBtn: {
    flex: 1,
    height: 46,
    borderRadius: NatataRadius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmBtnPrimary: {
    backgroundColor: NatataColors.primary,
  },
  confirmBtnError: {
    backgroundColor: NatataColors.error,
  },
  confirmBtnDestructive: {
    backgroundColor: NatataColors.error,
  },
  confirmText: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  btnPressed: {
    opacity: 0.86,
    transform: [{ scale: 0.98 }],
  },
});
