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
import { router } from 'expo-router';
import { Controller, useForm } from 'react-hook-form';
import { Button, HelperText, Surface, Text, TextInput } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { z } from 'zod';

import { FieldLabel } from '@/components/FieldLabel';
import { NatataColors, NatataRadius, NatataSpacing } from '@/constants/theme';
import { participantService } from '@/services/participantService';

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Kata sandi saat ini wajib diisi.'),
    newPassword: z.string().min(8, 'Kata sandi baru minimal 8 karakter.'),
    confirmPassword: z.string().min(1, 'Konfirmasi kata sandi wajib diisi.'),
  })
  .refine(data => data.newPassword === data.confirmPassword, {
    message: 'Konfirmasi kata sandi belum sama.',
    path: ['confirmPassword'],
  });

type PasswordFormValues = z.infer<typeof passwordSchema>;

export default function ChangePasswordScreen() {
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<PasswordFormValues>({
    resolver: zodResolver(passwordSchema),
    defaultValues: {
      currentPassword: '',
      newPassword: '',
      confirmPassword: '',
    },
  });

  const onSubmit = async (values: PasswordFormValues) => {
    setSuccessMsg(null);
    setErrorMsg(null);
    setIsSaving(true);
    try {
      const res = await participantService.changePassword(values);
      setSuccessMsg(res.message);
      reset();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memperbarui kata sandi.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.topHeader}>
        <Pressable style={styles.backBtn} onPress={() => router.back()} hitSlop={8}>
          <MaterialCommunityIcons
            name="arrow-left"
            size={20}
            color={NatataColors.textPrimary}
          />
        </Pressable>
        <View style={styles.headerTextWrap}>
          <Text style={styles.headerTitle}>Ubah Password</Text>
          <Text style={styles.headerSubtitle}>Jaga keamanan akun pesertamu</Text>
        </View>
      </View>

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.scrollContent}
        >
          <Surface style={styles.card} elevation={0}>
            {successMsg ? (
              <View style={styles.successBanner}>
                <MaterialCommunityIcons
                  name="check-circle-outline"
                  size={18}
                  color={NatataColors.primaryDark}
                />
                <Text style={styles.successText}>{successMsg}</Text>
              </View>
            ) : null}

            {errorMsg ? (
              <View style={styles.errorBanner}>
                <MaterialCommunityIcons
                  name="alert-circle-outline"
                  size={18}
                  color={NatataColors.error}
                />
                <Text style={styles.errorText}>{errorMsg}</Text>
              </View>
            ) : null}

            <View style={styles.fieldGroup}>
              <FieldLabel label="Password Saat Ini" required />
              <Controller
                control={control}
                name="currentPassword"
                render={({ field: { onChange, value } }) => (
                  <TextInput
                    mode="outlined"
                    placeholder="Masukkan password saat ini"
                    value={value}
                    onChangeText={onChange}
                    secureTextEntry={!showCurrent}
                    autoCapitalize="none"
                    error={Boolean(errors.currentPassword)}
                    outlineStyle={styles.inputOutline}
                    style={styles.input}
                    right={
                      <TextInput.Icon
                        icon={showCurrent ? 'eye-off-outline' : 'eye-outline'}
                        onPress={() => setShowCurrent(p => !p)}
                      />
                    }
                  />
                )}
              />
              {errors.currentPassword ? (
                <HelperText type="error" padding="none">{errors.currentPassword.message}</HelperText>
              ) : null}
            </View>

            <View style={styles.fieldGroup}>
              <FieldLabel label="Password Baru" required />
              <Controller
                control={control}
                name="newPassword"
                render={({ field: { onChange, value } }) => (
                  <TextInput
                    mode="outlined"
                    placeholder="Minimal 8 karakter"
                    value={value}
                    onChangeText={onChange}
                    secureTextEntry={!showNew}
                    autoCapitalize="none"
                    error={Boolean(errors.newPassword)}
                    outlineStyle={styles.inputOutline}
                    style={styles.input}
                    right={
                      <TextInput.Icon
                        icon={showNew ? 'eye-off-outline' : 'eye-outline'}
                        onPress={() => setShowNew(p => !p)}
                      />
                    }
                  />
                )}
              />
              {errors.newPassword ? (
                <HelperText type="error" padding="none">{errors.newPassword.message}</HelperText>
              ) : null}
            </View>

            <View style={styles.fieldGroup}>
              <FieldLabel label="Konfirmasi Password Baru" required />
              <Controller
                control={control}
                name="confirmPassword"
                render={({ field: { onChange, value } }) => (
                  <TextInput
                    mode="outlined"
                    placeholder="Ulangi password baru"
                    value={value}
                    onChangeText={onChange}
                    secureTextEntry={!showConfirm}
                    autoCapitalize="none"
                    error={Boolean(errors.confirmPassword)}
                    outlineStyle={styles.inputOutline}
                    style={styles.input}
                    right={
                      <TextInput.Icon
                        icon={showConfirm ? 'eye-off-outline' : 'eye-outline'}
                        onPress={() => setShowConfirm(p => !p)}
                      />
                    }
                  />
                )}
              />
              {errors.confirmPassword ? (
                <HelperText type="error" padding="none">{errors.confirmPassword.message}</HelperText>
              ) : null}
            </View>

            <Button
              mode="contained"
              loading={isSaving}
              disabled={isSaving}
              onPress={() => void handleSubmit(onSubmit)()}
              contentStyle={styles.saveBtnContent}
              style={styles.saveBtn}
            >
              Simpan Password Baru
            </Button>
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
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: NatataSpacing.lg,
    paddingVertical: NatataSpacing.md,
    gap: NatataSpacing.md,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: NatataColors.surface,
    borderWidth: 1,
    borderColor: NatataColors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTextWrap: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 19,
    fontWeight: '800',
    color: NatataColors.textPrimary,
  },
  headerSubtitle: {
    fontSize: 12.5,
    color: NatataColors.textSecondary,
  },
  scrollContent: {
    paddingHorizontal: NatataSpacing.lg,
    paddingBottom: 36,
  },
  card: {
    backgroundColor: NatataColors.surface,
    borderRadius: NatataRadius.xl,
    borderWidth: 1,
    borderColor: NatataColors.border,
    padding: NatataSpacing.lg,
  },
  successBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: NatataColors.primarySoft,
    borderRadius: NatataRadius.md,
    padding: NatataSpacing.md,
    marginBottom: NatataSpacing.md,
  },
  successText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: NatataColors.primaryDeep,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: NatataColors.errorSoft,
    borderRadius: NatataRadius.md,
    padding: NatataSpacing.md,
    marginBottom: NatataSpacing.md,
  },
  errorText: {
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
  saveBtn: {
    marginTop: 4,
    borderRadius: NatataRadius.md,
    backgroundColor: NatataColors.primary,
  },
  saveBtnContent: {
    height: 50,
  },
});
