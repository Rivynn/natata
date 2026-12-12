import { useEffect, useRef, useState, type ComponentRef } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput as RNTextInput,
  View,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { Button, Surface, Text } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FieldLabel } from '@/components/FieldLabel';
import { NatataColors, NatataRadius, NatataSpacing } from '@/constants/theme';
import { authService } from '@/services/authService';

const OTP_LENGTH = 6;

export default function VerifyOtpScreen() {
  const { email = '' } = useLocalSearchParams<{
    email?: string;
  }>();

  const [otp, setOtp] = useState('');
  const [countdown, setCountdown] = useState(60);
  const [isVerifying, setIsVerifying] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [resentText, setResentText] = useState<string | null>(null);

  const hiddenInputRef = useRef<ComponentRef<typeof RNTextInput>>(null);

  useEffect(() => {
    if (countdown <= 0) return;
    const timer = setInterval(() => {
      setCountdown(prev => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [countdown]);

  const handleOtpChange = (raw: string) => {
    const digits = raw.replace(/\D/g, '').slice(0, OTP_LENGTH);
    if (errorMessage) setErrorMessage(null);
    setOtp(digits);
  };

  const handleVerify = async () => {
    if (otp.length < OTP_LENGTH) {
      setErrorMessage('Masukkan 6 digit kode OTP.');
      return;
    }

    setErrorMessage(null);
    setIsVerifying(true);
    try {
      const result = await authService.verifyResetOtp(email, otp);
      router.push({
        pathname: '/(auth)/reset-password',
        params: {
          email,
          otp: result.resetToken || otp,
        },
      });
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Kode OTP belum sesuai.'
      );
    } finally {
      setIsVerifying(false);
    }
  };

  const handleResend = async () => {
    if (countdown > 0 || !email) return;
    setIsResending(true);
    setErrorMessage(null);
    setResentText(null);
    try {
      await authService.requestPasswordReset(email);
      setResentText('Kode baru sudah dikirim.');
      setCountdown(60);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Gagal mengirim ulang kode.'
      );
    } finally {
      setIsResending(false);
    }
  };

  const digits = Array.from({ length: OTP_LENGTH }, (_, idx) => otp[idx] ?? '');

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Pressable style={styles.backButton} onPress={() => router.back()} hitSlop={8}>
            <MaterialCommunityIcons
              name="arrow-left"
              size={20}
              color={NatataColors.textPrimary}
            />
          </Pressable>

          <View style={styles.headerSection}>
            <View style={styles.iconCircle}>
              <MaterialCommunityIcons
                name="email-check-outline"
                size={26}
                color={NatataColors.primaryDark}
              />
            </View>
            <Text style={styles.title}>Cek emailmu</Text>
            <Text style={styles.subtitle}>
              Masukkan 6 digit kode OTP yang kami kirim ke{' '}
              <Text style={styles.emailHighlight}>{email || 'emailmu'}</Text>.
            </Text>
          </View>

          <Surface style={styles.card} elevation={0}>
            {resentText ? (
              <View style={styles.infoBanner}>
                <MaterialCommunityIcons
                  name="check-circle-outline"
                  size={17}
                  color={NatataColors.primaryDark}
                />
                <Text style={styles.infoBannerText}>{resentText}</Text>
              </View>
            ) : null}

            {errorMessage ? (
              <View style={styles.errorBanner}>
                <MaterialCommunityIcons
                  name="alert-circle-outline"
                  size={17}
                  color={NatataColors.error}
                />
                <Text style={styles.errorBannerText}>{errorMessage}</Text>
              </View>
            ) : null}

            <FieldLabel label="Kode OTP" required />

            <Pressable
              style={styles.otpRow}
              onPress={() => hiddenInputRef.current?.focus()}
            >
              {digits.map((digit, index) => {
                const isActive =
                  index === otp.length ||
                  (otp.length === OTP_LENGTH && index === OTP_LENGTH - 1);
                return (
                  <View
                    key={index}
                    style={[
                      styles.otpBox,
                      digit ? styles.otpBoxFilled : null,
                      isActive ? styles.otpBoxActive : null,
                    ]}
                  >
                    <Text style={styles.otpDigit}>{digit}</Text>
                  </View>
                );
              })}
            </Pressable>

            <RNTextInput
              ref={hiddenInputRef}
              value={otp}
              onChangeText={handleOtpChange}
              keyboardType="number-pad"
              maxLength={OTP_LENGTH}
              textContentType="oneTimeCode"
              autoFocus
              style={styles.hiddenInput}
            />

            <Button
              mode="contained"
              onPress={() => void handleVerify()}
              loading={isVerifying}
              disabled={isVerifying}
              contentStyle={styles.primaryBtnContent}
              labelStyle={styles.primaryBtnLabel}
              style={styles.primaryBtn}
            >
              Verifikasi
            </Button>

            <View style={styles.resendRow}>
              <Text style={styles.resendPrompt}>Belum masuk? </Text>
              {countdown > 0 ? (
                <Text style={styles.countdownText}>Kirim ulang ({countdown}d)</Text>
              ) : (
                <Pressable onPress={() => void handleResend()} disabled={isResending}>
                  <Text style={styles.resendLink}>
                    {isResending ? 'Mengirim...' : 'Kirim ulang'}
                  </Text>
                </Pressable>
              )}
            </View>
          </Surface>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: NatataColors.background,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: NatataSpacing.xl,
    paddingVertical: NatataSpacing.xl,
  },
  backButton: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: NatataColors.surface,
    borderWidth: 1,
    borderColor: NatataColors.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: NatataSpacing.xl,
  },
  headerSection: {
    marginBottom: NatataSpacing.xl,
  },
  iconCircle: {
    width: 52,
    height: 52,
    borderRadius: 14,
    backgroundColor: NatataColors.primarySoft,
    borderWidth: 1,
    borderColor: NatataColors.primarySoftBorder,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: NatataSpacing.lg,
  },
  title: {
    fontSize: 25,
    fontWeight: '800',
    color: NatataColors.textPrimary,
    letterSpacing: -0.4,
    marginBottom: 6,
  },
  subtitle: {
    fontSize: 14.5,
    lineHeight: 21,
    color: NatataColors.textSecondary,
  },
  emailHighlight: {
    fontWeight: '700',
    color: NatataColors.textPrimary,
  },
  card: {
    backgroundColor: NatataColors.surface,
    borderRadius: NatataRadius.xl,
    borderWidth: 1,
    borderColor: NatataColors.border,
    padding: NatataSpacing.xl,
  },
  infoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: NatataSpacing.sm,
    backgroundColor: NatataColors.primarySoft,
    borderRadius: NatataRadius.md,
    padding: NatataSpacing.md,
    marginBottom: NatataSpacing.md,
  },
  infoBannerText: {
    flex: 1,
    fontSize: 13,
    color: NatataColors.primaryDeep,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: NatataSpacing.sm,
    backgroundColor: NatataColors.errorSoft,
    borderRadius: NatataRadius.md,
    padding: NatataSpacing.md,
    marginBottom: NatataSpacing.md,
  },
  errorBannerText: {
    flex: 1,
    fontSize: 13,
    color: '#991B1B',
  },
  otpRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 6,
    marginBottom: NatataSpacing.lg,
  },
  otpBox: {
    flex: 1,
    height: 54,
    borderRadius: NatataRadius.md,
    borderWidth: 1.5,
    borderColor: NatataColors.border,
    backgroundColor: NatataColors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  otpBoxFilled: {
    backgroundColor: NatataColors.surface,
    borderColor: NatataColors.primarySoftBorder,
  },
  otpBoxActive: {
    borderColor: NatataColors.primary,
    backgroundColor: NatataColors.surface,
  },
  otpDigit: {
    fontSize: 22,
    fontWeight: '800',
    color: NatataColors.textPrimary,
  },
  hiddenInput: {
    position: 'absolute',
    opacity: 0,
    width: 1,
    height: 1,
  },
  primaryBtn: {
    borderRadius: NatataRadius.md,
    backgroundColor: NatataColors.primary,
  },
  primaryBtnContent: {
    height: 50,
  },
  primaryBtnLabel: {
    fontSize: 15,
    fontWeight: '700',
  },
  resendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: NatataSpacing.lg,
  },
  resendPrompt: {
    fontSize: 13,
    color: NatataColors.textSecondary,
  },
  countdownText: {
    fontSize: 13,
    fontWeight: '600',
    color: NatataColors.textMuted,
  },
  resendLink: {
    fontSize: 13,
    fontWeight: '700',
    color: NatataColors.primaryDark,
  },
});
