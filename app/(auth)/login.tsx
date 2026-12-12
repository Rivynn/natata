import { useEffect, useState } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { zodResolver } from '@hookform/resolvers/zod';
import { router } from 'expo-router';
import { Controller, useForm } from 'react-hook-form';
import {
  Button,
  HelperText,
  Surface,
  Text,
  TextInput,
} from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { z } from 'zod';

import { FieldLabel } from '@/components/FieldLabel';
import { NatataColors, NatataRadius, NatataSpacing } from '@/constants/theme';
import { authService } from '@/services/authService';
import { tokenStorage } from '@/services/tokenStorage';
import { useAuthStore } from '@/store/authStore';

const loginFormSchema = z.object({
  identifier: z
    .string()
    .trim()
    .min(1, 'Email, username, atau NIP wajib diisi.'),
  password: z
    .string()
    .min(6, 'Kata sandi minimal 6 karakter.'),
});

type LoginFormValues = z.infer<typeof loginFormSchema>;

export default function LoginScreen() {
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);

  const login = useAuthStore(state => state.login);
  const isLoading = useAuthStore(state => state.isLoading);
  const authError = useAuthStore(state => state.error);
  const clearError = useAuthStore(state => state.clearError);

  const {
    control,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginFormSchema),
    defaultValues: {
      identifier: '',
      password: '',
    },
  });

  useEffect(() => {
    void tokenStorage.getRememberedIdentifier().then(saved => {
      if (saved) {
        setValue('identifier', saved);
        setRememberMe(true);
      }
    });
  }, [setValue]);

  const onSubmit = async (values: LoginFormValues) => {
    clearError();
    try {
      if (rememberMe) {
        await tokenStorage.setRememberedIdentifier(values.identifier.trim());
      } else {
        await tokenStorage.removeRememberedIdentifier();
      }

      await login({
        identifier: values.identifier,
        password: values.password,
      });
      router.replace('/(tabs)');
    } catch {
      // Error ditangani di authStore
    }
  };

  const handleOpenGoogleWeb = async () => {
    const url = authService.getGoogleOAuthUrl();
    const supported = await Linking.canOpenURL(url);
    if (supported) {
      await Linking.openURL(url);
    }
  };

  const handleOpenRegister = () => {
    router.push('/(auth)/register');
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
          {/* Header Ringkas & Lega */}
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

            <Text style={styles.welcomeTitle}>Selamat datang kembali</Text>
            <Text style={styles.welcomeSubtitle}>
              Masuk untuk lanjut belajar dan pantau kelasmu.
            </Text>
          </View>

          {/* Kartu Form Utama */}
          <Surface style={styles.formCard} elevation={0}>
            {authError ? (
              <View style={styles.errorBanner}>
                <MaterialCommunityIcons
                  name="alert-circle-outline"
                  size={18}
                  color={NatataColors.error}
                  style={styles.errorIcon}
                />
                <Text style={styles.errorBannerText}>{authError}</Text>
              </View>
            ) : null}

            <View style={styles.fieldGroup}>
              <FieldLabel label="Email atau Username" required />
              <Controller
                control={control}
                name="identifier"
                render={({ field: { onChange, onBlur, value } }) => (
                  <TextInput
                    mode="outlined"
                    placeholder="Masukkan email atau username"
                    value={value}
                    onBlur={onBlur}
                    onChangeText={text => {
                      if (authError) clearError();
                      onChange(text);
                    }}
                    autoCapitalize="none"
                    autoCorrect={false}
                    keyboardType="email-address"
                    returnKeyType="next"
                    error={Boolean(errors.identifier)}
                    outlineStyle={styles.inputOutline}
                    style={styles.input}
                    left={
                      <TextInput.Icon
                        icon="account-outline"
                        color={NatataColors.textMuted}
                      />
                    }
                  />
                )}
              />
              {errors.identifier ? (
                <HelperText type="error" padding="none">
                  {errors.identifier.message}
                </HelperText>
              ) : null}
            </View>

            <View style={styles.fieldGroup}>
              <FieldLabel label="Kata Sandi" required />
              <Controller
                control={control}
                name="password"
                render={({ field: { onChange, onBlur, value } }) => (
                  <TextInput
                    mode="outlined"
                    placeholder="Masukkan kata sandi"
                    value={value}
                    onBlur={onBlur}
                    onChangeText={text => {
                      if (authError) clearError();
                      onChange(text);
                    }}
                    secureTextEntry={!showPassword}
                    autoCapitalize="none"
                    returnKeyType="done"
                    onSubmitEditing={() => void handleSubmit(onSubmit)()}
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

            <View style={styles.optionsRow}>
              <Pressable
                style={styles.rememberRow}
                onPress={() => setRememberMe(prev => !prev)}
                hitSlop={8}
              >
                <View style={[styles.checkboxBox, rememberMe && styles.checkboxBoxChecked]}>
                  {rememberMe ? (
                    <MaterialCommunityIcons
                      name="check"
                      size={13}
                      color={NatataColors.textOnPrimary}
                    />
                  ) : null}
                </View>
                <Text style={styles.rememberText}>Ingat saya</Text>
              </Pressable>

              <Pressable
                onPress={() => router.push('/(auth)/forgot-password')}
                hitSlop={8}
              >
                <Text style={styles.forgotLink}>Lupa kata sandi?</Text>
              </Pressable>
            </View>

            <Button
              mode="contained"
              onPress={() => void handleSubmit(onSubmit)()}
              loading={isLoading}
              disabled={isLoading}
              contentStyle={styles.primaryButtonContent}
              labelStyle={styles.primaryButtonLabel}
              style={styles.primaryButton}
            >
              Masuk
            </Button>

            <View style={styles.dividerRow}>
              <View style={styles.dividerLine} />
              <Text style={styles.dividerText}>atau</Text>
              <View style={styles.dividerLine} />
            </View>

            {/* Tombol Google */}
            <Pressable
              style={({ pressed }) => [
                styles.googleButton,
                pressed && styles.pressedState,
              ]}
              onPress={() => void handleOpenGoogleWeb()}
              disabled={isLoading}
            >
              <View style={styles.googleIconBadge}>
                <Ionicons name="logo-google" size={17} color="#DB4437" />
              </View>
              <Text style={styles.googleButtonText}>Masuk dengan Google</Text>
            </Pressable>
          </Surface>

          {/* Tautan Daftar Ringkas & Halus di Bawah */}
          <View style={styles.registerFooter}>
            <Text style={styles.registerPrompt}>Belum punya akun? </Text>
            <Pressable onPress={handleOpenRegister} hitSlop={8}>
              <Text style={styles.registerLink}>Daftar sekarang</Text>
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
    justifyContent: 'center',
    paddingHorizontal: NatataSpacing.xl,
    paddingVertical: NatataSpacing.xl,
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
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: NatataColors.surface,
    borderWidth: 1,
    borderColor: NatataColors.border,
    padding: 7,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  brandName: {
    fontSize: 23,
    fontWeight: '800',
    color: NatataColors.textPrimary,
    letterSpacing: -0.4,
  },
  logoImage: {
    width: '100%',
    height: '100%',
  },
  welcomeTitle: {
    fontSize: 26,
    fontWeight: '800',
    color: NatataColors.textPrimary,
    letterSpacing: -0.5,
    marginBottom: 6,
  },
  welcomeSubtitle: {
    fontSize: 14.5,
    lineHeight: 21,
    color: NatataColors.textSecondary,
  },
  formCard: {
    backgroundColor: NatataColors.surface,
    borderRadius: NatataRadius.xl,
    borderWidth: 1,
    borderColor: NatataColors.border,
    padding: NatataSpacing.xl,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: NatataColors.errorSoft,
    borderRadius: NatataRadius.md,
    padding: NatataSpacing.md,
    marginBottom: NatataSpacing.md,
    gap: NatataSpacing.sm,
  },
  errorIcon: {
    marginTop: 1,
  },
  errorBannerText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
    color: '#991B1B',
    fontWeight: '500',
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
  optionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
    marginBottom: NatataSpacing.lg,
  },
  rememberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  checkboxBox: {
    width: 18,
    height: 18,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: NatataColors.border,
    backgroundColor: NatataColors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxBoxChecked: {
    backgroundColor: NatataColors.primary,
    borderColor: NatataColors.primary,
  },
  rememberText: {
    fontSize: 13,
    color: NatataColors.textSecondary,
  },
  forgotLink: {
    fontSize: 13,
    fontWeight: '600',
    color: NatataColors.primaryDark,
  },
  primaryButton: {
    borderRadius: NatataRadius.md,
    backgroundColor: NatataColors.primary,
  },
  primaryButtonContent: {
    height: 50,
  },
  primaryButtonLabel: {
    fontSize: 15,
    fontWeight: '700',
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: NatataSpacing.lg,
    gap: NatataSpacing.md,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: NatataColors.divider,
  },
  dividerText: {
    fontSize: 12,
    color: NatataColors.textMuted,
    fontWeight: '500',
  },
  googleButton: {
    height: 50,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: NatataColors.surface,
    borderRadius: NatataRadius.md,
    borderWidth: 1,
    borderColor: NatataColors.border,
    gap: 10,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  googleIconBadge: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#FEF2F2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  googleButtonText: {
    fontSize: 14.5,
    fontWeight: '600',
    color: NatataColors.textPrimary,
  },
  pressedState: {
    opacity: 0.82,
  },
  registerFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: NatataSpacing.xl,
  },
  registerPrompt: {
    fontSize: 13,
    color: NatataColors.textSecondary,
  },
  registerLink: {
    fontSize: 13,
    fontWeight: '700',
    color: NatataColors.primaryDark,
  },
});
