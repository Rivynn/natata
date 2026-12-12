import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { zodResolver } from '@hookform/resolvers/zod';
import { router, useLocalSearchParams } from 'expo-router';
import { Controller, useForm } from 'react-hook-form';
import { Button, HelperText, Surface, Text, TextInput } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { z } from 'zod';

import { FieldLabel } from '@/components/FieldLabel';
import { NatataColors, NatataRadius, NatataSpacing } from '@/constants/theme';
import { authService } from '@/services/authService';

const resetPasswordSchema = z
  .object({
    password: z
      .string()
      .min(8, 'Minimal 8 karakter.'),
    confirmPassword: z
      .string()
      .min(1, 'Konfirmasi kata sandi wajib diisi.'),
  })
  .refine(data => data.password === data.confirmPassword, {
    message: 'Kata sandi belum sama.',
    path: ['confirmPassword'],
  });

type ResetPasswordValues = z.infer<typeof resetPasswordSchema>;

export default function ResetPasswordScreen() {
  const { email = '', otp = '' } = useLocalSearchParams<{
    email?: string;
    otp?: string;
  }>();

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDone, setIsDone] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<ResetPasswordValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: {
      password: '',
      confirmPassword: '',
    },
  });

  const onSubmit = async (values: ResetPasswordValues) => {
    setSubmitError(null);
    setIsSubmitting(true);
    try {
      await authService.resetPassword({
        email,
        otp,
        newPassword: values.password,
      });
      setIsDone(true);
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'Gagal menyimpan kata sandi baru.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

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

          {isDone ? (
            <Surface style={styles.successCard} elevation={0}>
              <View style={styles.successIconWrap}>
                <MaterialCommunityIcons
                  name="check-circle"
                  size={42}
                  color={NatataColors.primary}
                />
              </View>
              <Text style={styles.successTitle}>Kata sandi diperbarui</Text>
              <Text style={styles.successBody}>
                Kamu sudah bisa masuk kembali dengan kata sandi baru.
              </Text>
              <Button
                mode="contained"
                onPress={() => router.replace('/(auth)/login')}
                contentStyle={styles.primaryBtnContent}
                labelStyle={styles.primaryBtnLabel}
                style={styles.primaryBtn}
              >
                Kembali ke Halaman Masuk
              </Button>
            </Surface>
          ) : (
            <>
              <View style={styles.headerSection}>
                <View style={styles.iconCircle}>
                  <MaterialCommunityIcons
                    name="lock-reset"
                    size={26}
                    color={NatataColors.primaryDark}
                  />
                </View>
                <Text style={styles.title}>Buat kata sandi baru</Text>
                <Text style={styles.subtitle}>
                  Gunakan minimal 8 karakter agar akunmu tetap aman.
                </Text>
              </View>

              <Surface style={styles.card} elevation={0}>
                {submitError ? (
                  <View style={styles.errorBanner}>
                    <MaterialCommunityIcons
                      name="alert-circle-outline"
                      size={18}
                      color={NatataColors.error}
                    />
                    <Text style={styles.errorBannerText}>{submitError}</Text>
                  </View>
                ) : null}

                <View style={styles.fieldGroup}>
                  <FieldLabel label="Kata Sandi Baru" required />
                  <Controller
                    control={control}
                    name="password"
                    render={({ field: { onChange, onBlur, value } }) => (
                      <TextInput
                        mode="outlined"
                        placeholder="Minimal 8 karakter"
                        value={value}
                        onBlur={onBlur}
                        onChangeText={onChange}
                        secureTextEntry={!showPassword}
                        autoCapitalize="none"
                        returnKeyType="next"
                        error={Boolean(errors.password)}
                        outlineStyle={styles.inputOutline}
                        style={styles.input}
                        left={
                          <TextInput.Icon
                            icon="lock-outline"
                            color={NatataColors.textMuted}
                          />
                        }
                        right={
                          <TextInput.Icon
                            icon={showPassword ? 'eye-off-outline' : 'eye-outline'}
                            color={NatataColors.textMuted}
                            onPress={() => setShowPassword(prev => !prev)}
                          />
                        }
                      />
                    )}
                  />
                  {errors.password ? (
                    <HelperText type="error" padding="none">
                      {errors.password.message}
                    </HelperText>
                  ) : null}
                </View>

                <View style={styles.fieldGroup}>
                  <FieldLabel label="Konfirmasi Kata Sandi" required />
                  <Controller
                    control={control}
                    name="confirmPassword"
                    render={({ field: { onChange, onBlur, value } }) => (
                      <TextInput
                        mode="outlined"
                        placeholder="Ulangi kata sandi baru"
                        value={value}
                        onBlur={onBlur}
                        onChangeText={onChange}
                        secureTextEntry={!showConfirm}
                        autoCapitalize="none"
                        returnKeyType="done"
                        onSubmitEditing={() => void handleSubmit(onSubmit)()}
                        error={Boolean(errors.confirmPassword)}
                        outlineStyle={styles.inputOutline}
                        style={styles.input}
                        left={
                          <TextInput.Icon
                            icon="lock-check-outline"
                            color={NatataColors.textMuted}
                          />
                        }
                        right={
                          <TextInput.Icon
                            icon={showConfirm ? 'eye-off-outline' : 'eye-outline'}
                            color={NatataColors.textMuted}
                            onPress={() => setShowConfirm(prev => !prev)}
                          />
                        }
                      />
                    )}
                  />
                  {errors.confirmPassword ? (
                    <HelperText type="error" padding="none">
                      {errors.confirmPassword.message}
                    </HelperText>
                  ) : null}
                </View>

                <Button
                  mode="contained"
                  onPress={() => void handleSubmit(onSubmit)()}
                  loading={isSubmitting}
                  disabled={isSubmitting}
                  contentStyle={styles.primaryBtnContent}
                  labelStyle={styles.primaryBtnLabel}
                  style={styles.primaryBtn}
                >
                  Simpan Kata Sandi
                </Button>
              </Surface>
            </>
          )}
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
  card: {
    backgroundColor: NatataColors.surface,
    borderRadius: NatataRadius.xl,
    borderWidth: 1,
    borderColor: NatataColors.border,
    padding: NatataSpacing.xl,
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
  fieldGroup: {
    marginBottom: NatataSpacing.md,
  },
  input: {
    backgroundColor: NatataColors.surface,
    fontSize: 14,
  },
  inputOutline: {
    borderRadius: NatataRadius.md,
    borderColor: NatataColors.border,
  },
  primaryBtn: {
    marginTop: NatataSpacing.xs,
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
  successCard: {
    backgroundColor: NatataColors.surface,
    borderRadius: NatataRadius.xl,
    borderWidth: 1,
    borderColor: NatataColors.border,
    padding: NatataSpacing.xl,
    alignItems: 'center',
    marginTop: NatataSpacing.md,
  },
  successIconWrap: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: NatataColors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: NatataSpacing.lg,
  },
  successTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: NatataColors.textPrimary,
    marginBottom: 8,
  },
  successBody: {
    fontSize: 14,
    lineHeight: 20,
    color: NatataColors.textSecondary,
    textAlign: 'center',
    marginBottom: NatataSpacing.xl,
  },
});
