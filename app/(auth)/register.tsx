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
import { router } from 'expo-router';
import { Button, Surface, Text, TextInput } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FieldLabel } from '@/components/FieldLabel';
import { NatataColors, NatataRadius, NatataSpacing } from '@/constants/theme';
import { authService } from '@/services/authService';
import { tokenStorage } from '@/services/tokenStorage';

const STEPS = [
  { id: 1, title: 'Akun', subtitle: 'Buat akun', icon: 'account-plus-outline' as const },
  { id: 2, title: 'Biodata', subtitle: 'Data pribadi', icon: 'card-account-details-outline' as const },
  { id: 3, title: 'Profil', subtitle: 'Latar belakang', icon: 'briefcase-outline' as const },
  { id: 4, title: 'Tujuan', subtitle: 'Minat belajar', icon: 'target' as const },
];

const INTEREST_OPTIONS = [
  'Teknologi & Digital',
  'UMKM & Bisnis',
  'Pemasaran',
  'Keuangan Usaha',
  'Produksi & Kemasan',
  'Keterampilan Kerja',
];

const PURPOSE_OPTIONS = [
  'Mengembangkan usaha',
  'Meningkatkan keterampilan kerja',
  'Mendapat sertifikasi kompetensi',
  'Memulai usaha baru',
];

const EMPLOYMENT_OPTIONS = [
  'Pelaku UMKM',
  'Karyawan / Bekerja',
  'Pencari Kerja',
  'Mahasiswa / Pelajar',
];

function normalizePhoneDigits(raw: string): string {
  let digits = raw.replace(/\D/g, '');
  if (digits.startsWith('62')) digits = digits.slice(2);
  if (digits.startsWith('0')) digits = digits.slice(1);
  return digits.slice(0, 12);
}

export default function RegisterScreen() {
  const [step, setStep] = useState(1);
  const [stepError, setStepError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  // Step 1: Akun
  const [username, setUsername] = useState('');
  const [usernameStatus, setUsernameStatus] = useState<{
    checked: boolean;
    available: boolean;
    message: string;
  } | null>(null);
  const [checkingUsername, setCheckingUsername] = useState(false);
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  // Step 2: Biodata
  const [fullName, setFullName] = useState('');
  const [nik, setNik] = useState('');
  const [birthPlace, setBirthPlace] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [gender, setGender] = useState('Perempuan');

  // Step 3: Profil
  const [education, setEducation] = useState('');
  const [institution, setInstitution] = useState('');
  const [employmentStatus, setEmploymentStatus] = useState('Pelaku UMKM');
  const [businessName, setBusinessName] = useState('');
  const [fullAddress, setFullAddress] = useState('');

  // Step 4: Tujuan
  const [interest, setInterest] = useState('Teknologi & Digital');
  const [purpose, setPurpose] = useState('Mengembangkan usaha');
  const [motivation, setMotivation] = useState('');

  const handleCheckUsername = async () => {
    setCheckingUsername(true);
    setStepError(null);
    try {
      const res = await authService.checkUsername(username);
      setUsernameStatus({
        checked: true,
        available: res.available,
        message: res.message,
      });
    } catch (err) {
      setUsernameStatus({
        checked: true,
        available: false,
        message: err instanceof Error ? err.message : 'Gagal memeriksa username.',
      });
    } finally {
      setCheckingUsername(false);
    }
  };

  const validateCurrentStep = (): boolean => {
    setStepError(null);

    if (step === 1) {
      const cleanUser = username.trim().toLowerCase();
      if (!cleanUser || cleanUser.length < 4 || !/^[a-z0-9._]+$/.test(cleanUser)) {
        setStepError('Username minimal 4 karakter (huruf kecil, angka, titik, atau underscore).');
        return false;
      }
      if (usernameStatus?.checked && !usernameStatus.available) {
        setStepError('Username sudah dipakai. Silakan gunakan username lain.');
        return false;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
        setStepError('Masukkan alamat email yang valid.');
        return false;
      }
      const cleanPhone = normalizePhoneDigits(phone);
      if (!/^8\d{8,11}$/.test(cleanPhone)) {
        setStepError('Masukkan nomor HP yang valid diawali angka 8 (contoh: 85136373842).');
        return false;
      }
      if (password.length < 8) {
        setStepError('Password minimal 8 karakter.');
        return false;
      }
      if (password !== confirmPassword) {
        setStepError('Konfirmasi password tidak sama.');
        return false;
      }
      return true;
    }

    if (step === 2) {
      if (fullName.trim().length < 2) {
        setStepError('Nama lengkap wajib diisi.');
        return false;
      }
      if (!/^\d{16}$/.test(nik.replace(/\D/g, ''))) {
        setStepError('NIK harus tepat 16 digit angka.');
        return false;
      }
      if (!birthPlace.trim()) {
        setStepError('Tempat lahir wajib diisi.');
        return false;
      }
      if (!gender.trim()) {
        setStepError('Pilih jenis kelamin.');
        return false;
      }
      return true;
    }

    if (step === 3) {
      return true;
    }

    if (step === 4) {
      if (!interest.trim()) {
        setStepError('Pilih bidang pelatihan yang diminati.');
        return false;
      }
      if (!purpose.trim()) {
        setStepError('Pilih tujuan mengikuti pelatihan.');
        return false;
      }
      if (motivation.trim().length < 20) {
        setStepError('Tuliskan motivasi singkat minimal 20 karakter.');
        return false;
      }
      return true;
    }

    return true;
  };

  const handleNext = () => {
    if (!validateCurrentStep()) return;
    if (step < 4) {
      setStep(prev => prev + 1);
    } else {
      void handleRegisterSubmit();
    }
  };

  const handleBackStep = () => {
    setStepError(null);
    if (step > 1) {
      setStep(prev => prev - 1);
    } else {
      router.back();
    }
  };

  const handleRegisterSubmit = async () => {
    setIsSubmitting(true);
    setStepError(null);
    try {
      await authService.registerParticipant({
        account: {
          username: username.trim().toLowerCase(),
          email: email.trim().toLowerCase(),
          phone: normalizePhoneDigits(phone),
          password,
          passwordConfirmation: confirmPassword,
        },
        personal: {
          nik: nik.replace(/\D/g, ''),
          fullName: fullName.trim(),
          birthPlace: birthPlace.trim(),
          birthDate: birthDate.trim() || null,
          gender,
        },
        profile: {
          education: education.trim() || undefined,
          institution: institution.trim() || undefined,
          employmentStatus,
          businessName: businessName.trim() || undefined,
          fullAddress: fullAddress.trim() || undefined,
        },
        purpose: {
          interest,
          purpose,
          motivation: motivation.trim(),
        },
      });
      await tokenStorage.setRememberedIdentifier(email.trim().toLowerCase());
      setIsSuccess(true);
    } catch (err) {
      setStepError(
        err instanceof Error ? err.message : 'Gagal mendaftarkan akun. Coba periksa datamu.'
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
          {/* Header Bar */}
          <View style={styles.topRow}>
            <Pressable style={styles.backBtn} onPress={handleBackStep} hitSlop={8}>
              <MaterialCommunityIcons
                name="arrow-left"
                size={20}
                color={NatataColors.textPrimary}
              />
            </Pressable>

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

            {!isSuccess ? (
              <View style={styles.stepCountPill}>
                <Text style={styles.stepCountText}>{step}/4</Text>
              </View>
            ) : (
              <View style={styles.stepCountPlaceholder} />
            )}
          </View>

          {isSuccess ? (
            <Surface style={styles.successCard} elevation={0}>
              <View style={styles.successIconCircle}>
                <MaterialCommunityIcons
                  name="check-decagram"
                  size={44}
                  color={NatataColors.primary}
                />
              </View>
              <Text style={styles.successTitle}>Akun Berhasil Dibuat!</Text>
              <Text style={styles.successDesc}>
                Akun peserta atas nama <Text style={styles.boldText}>{fullName}</Text> sudah terdaftar. Silakan masuk menggunakan email atau username-mu.
              </Text>
              <Button
                mode="contained"
                onPress={() => router.replace('/(auth)/login')}
                contentStyle={styles.primaryBtnContent}
                style={styles.primaryBtn}
              >
                Masuk ke Akun
              </Button>
            </Surface>
          ) : (
            <>
              {/* Stepper 4 Langkah Mobile */}
              <View style={styles.stepperWrap}>
                {STEPS.map((item, idx) => {
                  const isActive = step === item.id;
                  const isCompleted = step > item.id;

                  return (
                    <View key={item.id} style={styles.stepItemWrap}>
                      <View style={styles.stepItemInner}>
                        <Pressable
                          disabled={!isCompleted}
                          onPress={() => {
                            if (isCompleted) {
                              setStepError(null);
                              setStep(item.id);
                            }
                          }}
                          style={[
                            styles.stepCircle,
                            isActive && styles.stepCircleActive,
                            isCompleted && styles.stepCircleCompleted,
                          ]}
                        >
                          <MaterialCommunityIcons
                            name={isCompleted ? 'check' : item.icon}
                            size={17}
                            color={
                              isActive || isCompleted
                                ? '#FFFFFF'
                                : NatataColors.textMuted
                            }
                          />
                        </Pressable>
                        <Text
                          style={[
                            styles.stepTitle,
                            isActive && styles.stepTitleActive,
                          ]}
                          numberOfLines={1}
                        >
                          {item.title}
                        </Text>
                      </View>

                      {idx < STEPS.length - 1 ? (
                        <View
                          style={[
                            styles.stepLine,
                            isCompleted && styles.stepLineActive,
                          ]}
                        />
                      ) : null}
                    </View>
                  );
                })}
              </View>

              {/* Judul Langkah Aktif */}
              <View style={styles.stepHeader}>
                <Text style={styles.heading}>
                  {step === 1
                    ? 'Buat Akun Peserta'
                    : step === 2
                      ? 'Data Pribadi'
                      : step === 3
                        ? 'Profil & Latar Belakang'
                        : 'Minat & Tujuan Belajar'}
                </Text>
                <Text style={styles.subheading}>
                  {step === 1
                    ? 'Siapkan detail login untuk mulai ikut pelatihan.'
                    : step === 2
                      ? 'Digunakan untuk identitas peserta & e-sertifikat.'
                      : step === 3
                        ? 'Bantu kami menyesuaikan rekomendasi kelas untukmu.'
                        : 'Ceritakan singkat apa yang ingin kamu capai.'}
                </Text>
              </View>

              {/* Kartu Form */}
              <Surface style={styles.formCard} elevation={0}>
                {stepError ? (
                  <View style={styles.errorBanner}>
                    <MaterialCommunityIcons
                      name="alert-circle-outline"
                      size={18}
                      color={NatataColors.error}
                    />
                    <Text style={styles.errorText}>{stepError}</Text>
                  </View>
                ) : null}

                {/* STEP 1: AKUN */}
                {step === 1 ? (
                  <View style={styles.fieldsGap}>
                    <View>
                      <FieldLabel
                        label="Username"
                        required
                        hint="Minimal 4 karakter (huruf kecil, angka, titik, underscore)."
                      />
                      <View style={styles.usernameRow}>
                        <TextInput
                          mode="outlined"
                          placeholder="contoh: ranikusuma"
                          value={username}
                          onChangeText={text => {
                            setUsername(text.toLowerCase());
                            if (usernameStatus) setUsernameStatus(null);
                          }}
                          autoCapitalize="none"
                          autoCorrect={false}
                          outlineStyle={styles.inputOutline}
                          style={[styles.input, styles.flex]}
                          left={
                            <TextInput.Icon
                              icon="at"
                              color={NatataColors.textMuted}
                            />
                          }
                        />
                        <Pressable
                          style={styles.checkUserBtn}
                          onPress={() => void handleCheckUsername()}
                          disabled={checkingUsername || !username.trim()}
                        >
                          <Text style={styles.checkUserText}>
                            {checkingUsername ? 'Cek...' : 'Cek'}
                          </Text>
                        </Pressable>
                      </View>
                      {usernameStatus ? (
                        <Text
                          style={[
                            styles.usernameHint,
                            {
                              color: usernameStatus.available
                                ? NatataColors.success
                                : NatataColors.error,
                            },
                          ]}
                        >
                          {usernameStatus.message}
                        </Text>
                      ) : null}
                    </View>

                    <View>
                      <FieldLabel label="Email" required />
                      <TextInput
                        mode="outlined"
                        placeholder="nama@email.com"
                        value={email}
                        onChangeText={setEmail}
                        autoCapitalize="none"
                        keyboardType="email-address"
                        outlineStyle={styles.inputOutline}
                        style={styles.input}
                        left={
                          <TextInput.Icon
                            icon="email-outline"
                            color={NatataColors.textMuted}
                          />
                        }
                      />
                    </View>

                    <View>
                      <FieldLabel
                        label="Nomor HP / WhatsApp"
                        required
                        hint="Masukkan tanpa angka 0 di depan, contoh: 85136373842"
                      />
                      <View style={styles.phoneRow}>
                        <View style={styles.phonePrefix}>
                          <Text style={styles.phonePrefixText}>+62</Text>
                        </View>
                        <TextInput
                          mode="outlined"
                          placeholder="85136373842"
                          value={phone}
                          onChangeText={t => setPhone(normalizePhoneDigits(t))}
                          keyboardType="phone-pad"
                          outlineStyle={styles.inputOutline}
                          style={[styles.input, styles.flex]}
                        />
                      </View>
                    </View>

                    <View>
                      <FieldLabel label="Password" required hint="Minimal 8 karakter." />
                      <TextInput
                        mode="outlined"
                        placeholder="Minimal 8 karakter"
                        value={password}
                        onChangeText={setPassword}
                        secureTextEntry={!showPassword}
                        autoCapitalize="none"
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
                            onPress={() => setShowPassword(p => !p)}
                          />
                        }
                      />
                    </View>

                    <View>
                      <FieldLabel label="Konfirmasi Password" required />
                      <TextInput
                        mode="outlined"
                        placeholder="Ulangi password"
                        value={confirmPassword}
                        onChangeText={setConfirmPassword}
                        secureTextEntry={!showConfirm}
                        autoCapitalize="none"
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
                            onPress={() => setShowConfirm(p => !p)}
                          />
                        }
                      />
                    </View>
                  </View>
                ) : null}

                {/* STEP 2: BIODATA */}
                {step === 2 ? (
                  <View style={styles.fieldsGap}>
                    <View>
                      <FieldLabel label="Nama Lengkap" required />
                      <TextInput
                        mode="outlined"
                        placeholder="Nama sesuai KTP"
                        value={fullName}
                        onChangeText={setFullName}
                        outlineStyle={styles.inputOutline}
                        style={styles.input}
                      />
                    </View>

                    <View>
                      <FieldLabel label="NIK (16 Digit)" required />
                      <TextInput
                        mode="outlined"
                        placeholder="16 digit angka NIK"
                        value={nik}
                        onChangeText={t => setNik(t.replace(/\D/g, '').slice(0, 16))}
                        keyboardType="number-pad"
                        maxLength={16}
                        outlineStyle={styles.inputOutline}
                        style={styles.input}
                      />
                    </View>

                    <View>
                      <FieldLabel label="Tempat Lahir" required />
                      <TextInput
                        mode="outlined"
                        placeholder="Contoh: Banjarbaru"
                        value={birthPlace}
                        onChangeText={setBirthPlace}
                        outlineStyle={styles.inputOutline}
                        style={styles.input}
                      />
                    </View>

                    <View>
                      <FieldLabel label="Tanggal Lahir" hint="Format: YYYY-MM-DD (contoh: 1998-09-08)" />
                      <TextInput
                        mode="outlined"
                        placeholder="1998-09-08"
                        value={birthDate}
                        onChangeText={setBirthDate}
                        outlineStyle={styles.inputOutline}
                        style={styles.input}
                      />
                    </View>

                    <View>
                      <FieldLabel label="Jenis Kelamin" required />
                      <View style={styles.chipRow}>
                        {['Laki-laki', 'Perempuan'].map(g => (
                          <Pressable
                            key={g}
                            style={[
                              styles.selectChip,
                              gender === g && styles.selectChipActive,
                            ]}
                            onPress={() => setGender(g)}
                          >
                            <Text
                              style={[
                                styles.selectChipText,
                                gender === g && styles.selectChipTextActive,
                              ]}
                            >
                              {g}
                            </Text>
                          </Pressable>
                        ))}
                      </View>
                    </View>
                  </View>
                ) : null}

                {/* STEP 3: PROFIL */}
                {step === 3 ? (
                  <View style={styles.fieldsGap}>
                    <View>
                      <FieldLabel label="Pendidikan Terakhir" />
                      <TextInput
                        mode="outlined"
                        placeholder="Contoh: SMA/SMK, D3, S1"
                        value={education}
                        onChangeText={setEducation}
                        outlineStyle={styles.inputOutline}
                        style={styles.input}
                      />
                    </View>

                    <View>
                      <FieldLabel label="Status Aktivitas" />
                      <View style={styles.wrapChips}>
                        {EMPLOYMENT_OPTIONS.map(opt => (
                          <Pressable
                            key={opt}
                            style={[
                              styles.pillChoice,
                              employmentStatus === opt && styles.selectChipActive,
                            ]}
                            onPress={() => setEmploymentStatus(opt)}
                          >
                            <Text
                              style={[
                                styles.selectChipText,
                                employmentStatus === opt && styles.selectChipTextActive,
                              ]}
                            >
                              {opt}
                            </Text>
                          </Pressable>
                        ))}
                      </View>
                    </View>

                    <View>
                      <FieldLabel label="Nama Usaha / Instansi" />
                      <TextInput
                        mode="outlined"
                        placeholder="Opsional"
                        value={businessName}
                        onChangeText={setBusinessName}
                        outlineStyle={styles.inputOutline}
                        style={styles.input}
                      />
                    </View>

                    <View>
                      <FieldLabel label="Asal Sekolah / Kampus" />
                      <TextInput
                        mode="outlined"
                        placeholder="Opsional"
                        value={institution}
                        onChangeText={setInstitution}
                        outlineStyle={styles.inputOutline}
                        style={styles.input}
                      />
                    </View>

                    <View>
                      <FieldLabel label="Alamat Domisili" />
                      <TextInput
                        mode="outlined"
                        multiline
                        numberOfLines={2}
                        placeholder="Alamat lengkap saat ini"
                        value={fullAddress}
                        onChangeText={setFullAddress}
                        outlineStyle={styles.inputOutline}
                        style={styles.input}
                      />
                    </View>
                  </View>
                ) : null}

                {/* STEP 4: TUJUAN */}
                {step === 4 ? (
                  <View style={styles.fieldsGap}>
                    <View>
                      <FieldLabel label="Bidang Pelatihan yang Diminati" required />
                      <View style={styles.wrapChips}>
                        {INTEREST_OPTIONS.map(opt => (
                          <Pressable
                            key={opt}
                            style={[
                              styles.pillChoice,
                              interest === opt && styles.selectChipActive,
                            ]}
                            onPress={() => setInterest(opt)}
                          >
                            <Text
                              style={[
                                styles.selectChipText,
                                interest === opt && styles.selectChipTextActive,
                              ]}
                            >
                              {opt}
                            </Text>
                          </Pressable>
                        ))}
                      </View>
                    </View>

                    <View>
                      <FieldLabel label="Tujuan Mengikuti Pelatihan" required />
                      <View style={styles.wrapChips}>
                        {PURPOSE_OPTIONS.map(opt => (
                          <Pressable
                            key={opt}
                            style={[
                              styles.pillChoice,
                              purpose === opt && styles.selectChipActive,
                            ]}
                            onPress={() => setPurpose(opt)}
                          >
                            <Text
                              style={[
                                styles.selectChipText,
                                purpose === opt && styles.selectChipTextActive,
                              ]}
                            >
                              {opt}
                            </Text>
                          </Pressable>
                        ))}
                      </View>
                    </View>

                    <View>
                      <FieldLabel
                        label="Motivasi Mengikuti Pelatihan"
                        required
                        hint={`Minimal 20 karakter (${motivation.trim().length}/20)`}
                      />
                      <TextInput
                        mode="outlined"
                        multiline
                        numberOfLines={4}
                        placeholder="Ceritakan target atau harapanmu mengikuti pelatihan..."
                        value={motivation}
                        onChangeText={setMotivation}
                        outlineStyle={styles.inputOutline}
                        style={styles.input}
                      />
                    </View>
                  </View>
                ) : null}

                {/* Tombol Navigasi Step */}
                <View style={styles.actionRow}>
                  {step > 1 ? (
                    <Button
                      mode="outlined"
                      onPress={handleBackStep}
                      disabled={isSubmitting}
                      style={styles.prevBtn}
                      textColor={NatataColors.textSecondary}
                    >
                      Sebelumnya
                    </Button>
                  ) : null}

                  <Button
                    mode="contained"
                    icon={step < 4 ? 'arrow-right' : 'check'}
                    loading={isSubmitting}
                    disabled={isSubmitting}
                    onPress={handleNext}
                    contentStyle={styles.primaryBtnContent}
                    labelStyle={styles.primaryBtnLabel}
                    style={[styles.primaryBtn, styles.flex]}
                  >
                    {step < 4 ? 'Lanjutkan' : 'Daftar Sekarang'}
                  </Button>
                </View>
              </Surface>

              <View style={styles.footerRow}>
                <Text style={styles.footerText}>Sudah punya akun? </Text>
                <Pressable onPress={() => router.replace('/(auth)/login')} hitSlop={8}>
                  <Text style={styles.footerLink}>Masuk</Text>
                </Pressable>
              </View>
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
    paddingHorizontal: NatataSpacing.lg,
    paddingVertical: NatataSpacing.lg,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: NatataSpacing.lg,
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
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  logoFrame: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: NatataColors.surface,
    borderWidth: 1,
    borderColor: NatataColors.border,
    padding: 5,
  },
  logoImage: {
    width: '100%',
    height: '100%',
  },
  brandName: {
    fontSize: 18,
    fontWeight: '800',
    color: NatataColors.textPrimary,
  },
  stepCountPill: {
    backgroundColor: NatataColors.primarySoft,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: NatataRadius.full,
  },
  stepCountText: {
    fontSize: 12,
    fontWeight: '800',
    color: NatataColors.primaryDeep,
  },
  stepCountPlaceholder: {
    width: 40,
  },
  stepperWrap: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: NatataSpacing.lg,
    paddingHorizontal: 4,
  },
  stepItemWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  stepItemInner: {
    alignItems: 'center',
    gap: 5,
    width: 58,
  },
  stepCircle: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: NatataColors.surface,
    borderWidth: 1,
    borderColor: NatataColors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepCircleActive: {
    backgroundColor: NatataColors.primary,
    borderColor: NatataColors.primary,
  },
  stepCircleCompleted: {
    backgroundColor: NatataColors.primaryDark,
    borderColor: NatataColors.primaryDark,
  },
  stepTitle: {
    fontSize: 11.5,
    fontWeight: '600',
    color: NatataColors.textMuted,
  },
  stepTitleActive: {
    color: NatataColors.textPrimary,
    fontWeight: '800',
  },
  stepLine: {
    flex: 1,
    height: 2,
    backgroundColor: NatataColors.border,
    marginBottom: 18,
    marginHorizontal: 2,
  },
  stepLineActive: {
    backgroundColor: NatataColors.primary,
  },
  stepHeader: {
    marginBottom: NatataSpacing.md,
  },
  heading: {
    fontSize: 22,
    fontWeight: '800',
    color: NatataColors.textPrimary,
    letterSpacing: -0.4,
  },
  subheading: {
    fontSize: 13.5,
    color: NatataColors.textSecondary,
    marginTop: 3,
  },
  formCard: {
    backgroundColor: NatataColors.surface,
    borderRadius: NatataRadius.xl,
    borderWidth: 1,
    borderColor: NatataColors.border,
    padding: NatataSpacing.lg,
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
  fieldsGap: {
    gap: NatataSpacing.md,
  },
  usernameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  checkUserBtn: {
    height: 48,
    paddingHorizontal: 14,
    borderRadius: NatataRadius.md,
    backgroundColor: NatataColors.primarySoft,
    borderWidth: 1,
    borderColor: NatataColors.primarySoftBorder,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  checkUserText: {
    fontSize: 13,
    fontWeight: '700',
    color: NatataColors.primaryDeep,
  },
  usernameHint: {
    fontSize: 12,
    fontWeight: '600',
    marginTop: 4,
  },
  phoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  phonePrefix: {
    height: 48,
    paddingHorizontal: 14,
    borderRadius: NatataRadius.md,
    borderWidth: 1,
    borderColor: NatataColors.border,
    backgroundColor: NatataColors.background,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  phonePrefixText: {
    fontSize: 14,
    fontWeight: '700',
    color: NatataColors.textPrimary,
  },
  input: {
    backgroundColor: NatataColors.surface,
    fontSize: 14,
  },
  inputOutline: {
    borderRadius: NatataRadius.md,
    borderColor: NatataColors.border,
  },
  chipRow: {
    flexDirection: 'row',
    gap: 10,
  },
  selectChip: {
    flex: 1,
    height: 44,
    borderRadius: NatataRadius.md,
    borderWidth: 1,
    borderColor: NatataColors.border,
    backgroundColor: NatataColors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wrapChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  pillChoice: {
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: NatataRadius.full,
    borderWidth: 1,
    borderColor: NatataColors.border,
    backgroundColor: NatataColors.background,
  },
  selectChipActive: {
    backgroundColor: NatataColors.primarySoft,
    borderColor: NatataColors.primary,
  },
  selectChipText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: NatataColors.textSecondary,
  },
  selectChipTextActive: {
    color: NatataColors.primaryDeep,
    fontWeight: '700',
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: NatataSpacing.xl,
  },
  prevBtn: {
    borderRadius: NatataRadius.md,
    borderColor: NatataColors.border,
    height: 48,
    justifyContent: 'center',
  },
  primaryBtn: {
    borderRadius: NatataRadius.md,
    backgroundColor: NatataColors.primary,
  },
  primaryBtnContent: {
    height: 48,
    flexDirection: 'row-reverse',
  },
  primaryBtnLabel: {
    fontSize: 14.5,
    fontWeight: '700',
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: NatataSpacing.lg,
    marginBottom: NatataSpacing.md,
  },
  footerText: {
    fontSize: 13,
    color: NatataColors.textSecondary,
  },
  footerLink: {
    fontSize: 13,
    fontWeight: '700',
    color: NatataColors.primaryDark,
  },
  successCard: {
    backgroundColor: NatataColors.surface,
    borderRadius: NatataRadius.xl,
    borderWidth: 1,
    borderColor: NatataColors.border,
    padding: NatataSpacing.xl,
    alignItems: 'center',
    marginTop: NatataSpacing.lg,
  },
  successIconCircle: {
    width: 76,
    height: 76,
    borderRadius: 38,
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
  successDesc: {
    fontSize: 14,
    lineHeight: 20,
    color: NatataColors.textSecondary,
    textAlign: 'center',
    marginBottom: NatataSpacing.xl,
  },
  boldText: {
    fontWeight: '700',
    color: NatataColors.textPrimary,
  },
});
