import { useState } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { zodResolver } from '@hookform/resolvers/zod';
import { router } from 'expo-router';
import { Controller, useForm } from 'react-hook-form';
import { Button, HelperText, Surface, Text, TextInput } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { z } from 'zod';

import { FieldLabel } from '@/components/FieldLabel';
import { NatataColors, NatataRadius, NatataSpacing } from '@/constants/theme';
import { authService } from '@/services/authService';

const forgotSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'Email wajib diisi.')
    .email('Format email belum sesuai.'),
});

type ForgotFormValues = z.infer<typeof forgotSchema>;

export default function ForgotPasswordScreen() {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<ForgotFormValues>({
    resolver: zodResolver(forgotSchema),
    defaultValues: { email: '' },
  });

  const onSubmit = async (values: ForgotFormValues) => {
    setSubmitError(null);
    setIsSubmitting(true);
    try {
      const result = await authService.requestPasswordReset(values.email);
      router.push({
        pathname: '/(auth)/verify-otp',
        params: {
          email: values.email.trim().toLowerCase(),
          notice: result.message,
        },
      });
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'Gagal mengirim kode OTP.'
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

          <View style={styles.headerSection}>
            <View style={styles.brandRow}>
              <View style={styles.logoFrame}>
                <Image
                  source={require('../../assets/natata-logo.png')}
                  style={styles.logoImage}
                  resizeMode="contain"
                />
              </View>
              <Text style={styles.brandName}>Natata</Text>
            </View>
            <Text style={styles.title}>Lupa kata sandi?</Text>
            <Text style={styles.subtitle}>
              Masukkan email akunmu, kami akan kirimkan kode OTP untuk atur ulang kata sandi.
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
              <FieldLabel label="Email" required />
              <Controller
                control={control}
                name="email"
                render={({ field: { onChange, onBlur, value } }) => (
                  <TextInput
                    mode="outlined"
                    placeholder="Masukkan email aktif"
                    value={value}
                    onBlur={onBlur}
                    onChangeText={text => {
                      if (submitError) setSubmitError(null);
                      onChange(text);
                    }}
                    autoCapitalize="none"
                    autoCorrect={false}
                    keyboardType="email-address"
                    returnKeyType="done"
                    onSubmitEditing={() => void handleSubmit(onSubmit)()}
                    error={Boolean(errors.email)}
                    outlineStyle={styles.inputOutline}
                    style={styles.input}
                    left={
                      <TextInput.Icon
                        icon="email-outline"
                        color={NatataColors.textMuted}
                      />
                    }
                  />
                )}
              />
              {errors.email ? (
                <HelperText type="error" padding="none">
                  {errors.email.message}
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
              Kirim Kode OTP
            </Button>
          </Surface>

          <View style={styles.footerRow}>
            <Text style={styles.footerText}>Ingat kata sandi? </Text>
            <Pressable onPress={() => router.back()} hitSlop={8}>
              <Text style={styles.footerLink}>Kembali masuk</Text>
            </Pressable>
          </View>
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
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: NatataSpacing.lg,
  },
  logoFrame: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: NatataColors.surface,
    borderWidth: 1,
    borderColor: NatataColors.border,
    padding: 7,
  },
  brandName: {
    fontSize: 22,
    fontWeight: '800',
    color: NatataColors.textPrimary,
    letterSpacing: -0.4,
  },
  logoImage: {
    width: '100%',
    height: '100%',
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
    marginBottom: NatataSpacing.lg,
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
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: NatataSpacing.xl,
  },
  footerText: {
    fontSize: 13,
    color: NatataColors.textSecondary,
  },
  footerLink: {
    fontSize: 13,
    color: NatataColors.primaryDark,
    fontWeight: '700',
  },
});
