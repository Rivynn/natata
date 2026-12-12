import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { Button, Surface, Text, TextInput } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FieldLabel } from '@/components/FieldLabel';
import { RegionPickerModal } from '@/components/RegionPickerModal';
import { NatataColors, NatataRadius, NatataSpacing } from '@/constants/theme';
import { participantService } from '@/services/participantService';
import { natataAlert } from '@/store/uiStore';
import type { ParticipantDocItem, RegionOption } from '@/types/api.types';
import { maskEmail, maskNik, maskPhone } from '@/utils/masking';

type DocSlotKey = 'ktp' | 'ijazah' | 'sertifikat';

interface PickedFileState {
  uri: string;
  name: string;
  type: string;
}

const DOC_SLOTS: {
  key: DocSlotKey;
  title: string;
  required?: boolean;
  helper: string;
}[] = [
  {
    key: 'ktp',
    title: 'Foto / Scan KTP',
    required: true,
    helper: 'Wajib untuk verifikasi identitas & penerbitan sertifikat.',
  },
  {
    key: 'ijazah',
    title: 'Ijazah Terakhir',
    helper: 'Opsional. Mendukung seleksi pelatihan tingkat lanjutan.',
  },
  {
    key: 'sertifikat',
    title: 'Sertifikat Pendukung',
    helper: 'Opsional. Sertifikat keahlian atau surat usaha UMKM.',
  },
];

const EDUCATION_OPTIONS = ['SMP', 'SMA/SMK', 'D3', 'S1', 'S2', 'Lainnya'];

function getDocBadgeInfo(status?: ParticipantDocItem['verificationStatus']) {
  if (status === 'APPROVED') {
    return { label: 'Terverifikasi', bg: NatataColors.successSoft, fg: NatataColors.success };
  }
  if (status === 'REJECTED') {
    return { label: 'Ditolak', bg: NatataColors.errorSoft, fg: NatataColors.error };
  }
  return { label: 'Menunggu Verifikasi', bg: NatataColors.warningSoft, fg: NatataColors.warning };
}

export default function PersonalDataScreen() {
  const queryClient = useQueryClient();

  const profileQuery = useQuery({
    queryKey: ['participant-profile'],
    queryFn: () => participantService.getParticipantProfile(),
  });

  const [showSensitive, setShowSensitive] = useState(false);

  // Identitas Pribadi
  const [fullName, setFullName] = useState('');
  const [nik, setNik] = useState('');
  const [phone, setPhone] = useState('');
  const [birthPlace, setBirthPlace] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [gender, setGender] = useState('L');
  const [maritalStatus, setMaritalStatus] = useState('');
  const [religion, setReligion] = useState('');

  // Domisili
  const [address, setAddress] = useState('');
  const [provinceCode, setProvinceCode] = useState('');
  const [regencyCode, setRegencyCode] = useState('');
  const [districtCode, setDistrictCode] = useState('');
  const [villageCode, setVillageCode] = useState('');
  const [provinceName, setProvinceName] = useState('');
  const [regencyName, setRegencyName] = useState('');
  const [districtName, setDistrictName] = useState('');
  const [villageName, setVillageName] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [activeRegionPicker, setActiveRegionPicker] = useState<
    'province' | 'regency' | 'district' | 'village' | null
  >(null);

  const provincesQuery = useQuery({
    queryKey: ['regions-provinces'],
    queryFn: () => participantService.getProvinces(),
    staleTime: 1000 * 60 * 30,
  });

  const regenciesQuery = useQuery({
    queryKey: ['regions-regencies', provinceCode],
    queryFn: () => participantService.getRegencies(provinceCode),
    enabled: Boolean(provinceCode),
    staleTime: 1000 * 60 * 30,
  });

  const districtsQuery = useQuery({
    queryKey: ['regions-districts', regencyCode],
    queryFn: () => participantService.getDistricts(regencyCode),
    enabled: Boolean(regencyCode),
    staleTime: 1000 * 60 * 30,
  });

  const villagesQuery = useQuery({
    queryKey: ['regions-villages', districtCode],
    queryFn: () => participantService.getVillages(districtCode),
    enabled: Boolean(districtCode),
    staleTime: 1000 * 60 * 30,
  });

  // Pendidikan & Usaha/Pekerjaan
  const [education, setEducation] = useState('S1');
  const [major, setMajor] = useState('');
  const [institution, setInstitution] = useState('');
  const [graduationYear, setGraduationYear] = useState('');
  const [occupation, setOccupation] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [position, setPosition] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [businessField, setBusinessField] = useState('');

  // Minat & Tujuan
  const [interest, setInterest] = useState('');
  const [purpose, setPurpose] = useState('');
  const [motivation, setMotivation] = useState('');

  // Upload dokumen state
  const [pickedFiles, setPickedFiles] = useState<Partial<Record<DocSlotKey, PickedFileState>>>(
    {}
  );
  const [removedSlotKeys, setRemovedSlotKeys] = useState<DocSlotKey[]>([]);

  useEffect(() => {
    const data = profileQuery.data;
    if (!data) return;
    setFullName(data.user.fullName || '');
    setNik(data.baseProfile.nik || '');
    setPhone(data.baseProfile.phone || '');
    setBirthPlace(data.baseProfile.birthPlace || '');
    setBirthDate(data.baseProfile.birthDate ? data.baseProfile.birthDate.slice(0, 10) : '');
    setGender(data.baseProfile.gender || 'L');
    setMaritalStatus(data.baseProfile.maritalStatus || '');
    setReligion(data.baseProfile.religion || '');

    setAddress(data.baseProfile.address || '');
    setProvinceCode(data.baseProfile.provinceCode || '');
    setRegencyCode(data.baseProfile.regencyCode || '');
    setDistrictCode(data.baseProfile.districtCode || '');
    setVillageCode(data.baseProfile.villageCode || '');
    setProvinceName(data.baseProfile.provinceName || '');
    setRegencyName(data.baseProfile.regencyName || '');
    setDistrictName(data.baseProfile.districtName || '');
    setVillageName(data.baseProfile.villageName || '');
    setPostalCode(data.baseProfile.postalCode || '');

    setEducation(data.participantProfile.education || 'SMA/SMK');
    setMajor(data.participantProfile.major || '');
    setInstitution(data.participantProfile.institution || '');
    setGraduationYear(data.participantProfile.graduationYear || '');
    setOccupation(data.participantProfile.occupation || '');
    setCompanyName(data.participantProfile.companyName || '');
    setPosition(data.participantProfile.position || '');
    setBusinessName(data.participantProfile.businessName || '');
    setBusinessField(data.participantProfile.businessField || '');

    setInterest(data.participantProfile.interest || '');
    setPurpose(data.participantProfile.purpose || '');
    setMotivation(data.participantProfile.motivation || '');

    setPickedFiles({});
    setRemovedSlotKeys([]);
  }, [profileQuery.data]);

  const saveMutation = useMutation({
    mutationFn: () =>
      participantService.updateParticipantProfile({
        fullName: fullName.trim(),
        nik: nik.trim(),
        phone: phone.trim(),
        gender,
        education: education.trim(),
        address: address.trim(),
        birthPlace: birthPlace.trim(),
        birthDate: birthDate.trim(),
        maritalStatus: maritalStatus.trim(),
        religion: religion.trim(),
        provinceCode: provinceCode || undefined,
        regencyCode: regencyCode || undefined,
        districtCode: districtCode || undefined,
        villageCode: villageCode || undefined,
        provinceName: provinceName.trim(),
        regencyName: regencyName.trim(),
        districtName: districtName.trim(),
        villageName: villageName.trim(),
        postalCode: postalCode.trim(),
        major: major.trim(),
        graduationYear: graduationYear.trim(),
        institution: institution.trim(),
        occupation: occupation.trim(),
        companyName: companyName.trim(),
        position: position.trim(),
        businessName: businessName.trim(),
        businessField: businessField.trim(),
        interest: interest.trim(),
        purpose: purpose.trim(),
        motivation: motivation.trim(),
        files: pickedFiles,
        removedSlotKeys,
      }),
    onSuccess: res => {
      setPickedFiles({});
      setRemovedSlotKeys([]);
      void queryClient.invalidateQueries({ queryKey: ['participant-profile'] });
      void queryClient.invalidateQueries({ queryKey: ['participant-stats'] });
      void queryClient.invalidateQueries({ queryKey: ['participant-registrations'] });
      natataAlert.success('Berhasil Disimpan', res.message);
    },
    onError: error => {
      natataAlert.error(
        'Gagal Menyimpan',
        error instanceof Error ? error.message : 'Terjadi kesalahan saat menyimpan data.'
      );
    },
  });

  const handlePickFromGallery = async (slot: DocSlotKey) => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      natataAlert.warning(
        'Izin Diperlukan',
        'Izinkan akses galeri foto untuk memilih dokumen.'
      );
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      quality: 0.85,
    });

    if (result.canceled || !result.assets?.[0]) return;
    const asset = result.assets[0];
    setPickedFiles(prev => ({
      ...prev,
      [slot]: {
        uri: asset.uri,
        name: asset.fileName || `${slot}-${Date.now()}.jpg`,
        type: asset.mimeType || 'image/jpeg',
      },
    }));
    setRemovedSlotKeys(prev => prev.filter(k => k !== slot));
  };

  const handleTakePhoto = async (slot: DocSlotKey) => {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      natataAlert.warning(
        'Izin Kamera Diperlukan',
        'Izinkan akses kamera untuk memotret dokumen.'
      );
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      quality: 0.85,
    });

    if (result.canceled || !result.assets?.[0]) return;
    const asset = result.assets[0];
    setPickedFiles(prev => ({
      ...prev,
      [slot]: {
        uri: asset.uri,
        name: asset.fileName || `${slot}-${Date.now()}.jpg`,
        type: asset.mimeType || 'image/jpeg',
      },
    }));
    setRemovedSlotKeys(prev => prev.filter(k => k !== slot));
  };

  const handleRemoveDoc = (slot: DocSlotKey) => {
    setPickedFiles(prev => {
      const next = { ...prev };
      delete next[slot];
      return next;
    });
    setRemovedSlotKeys(prev => (prev.includes(slot) ? prev : [...prev, slot]));
  };

  const handleSave = () => {
    if (!fullName.trim() || !nik.trim() || !phone.trim() || !address.trim()) {
      natataAlert.warning(
        'Data Wajib Belum Lengkap',
        'Mohon lengkapi Nama Lengkap, NIK, No. WhatsApp, dan Alamat Lengkap terlebih dahulu.'
      );
      return;
    }
    if (nik.trim().length !== 16) {
      natataAlert.warning('NIK Tidak Valid', 'NIK harus terdiri dari 16 digit angka.');
      return;
    }
    saveMutation.mutate();
  };

  const rawEmail = profileQuery.data?.user.email || '-';
  const existingDocs = profileQuery.data?.documents ?? [];

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <Pressable style={styles.backBtn} onPress={() => router.back()} hitSlop={8}>
          <MaterialCommunityIcons
            name="arrow-left"
            size={20}
            color={NatataColors.textPrimary}
          />
        </Pressable>
        <View style={styles.headerMeta}>
          <Text style={styles.headerTitle}>Data Diri & Dokumen</Text>
          <Text style={styles.headerSub}>Biodata lengkap & verifikasi KTP peserta</Text>
        </View>
        <Pressable
          style={styles.maskBtn}
          onPress={() => setShowSensitive(prev => !prev)}
          hitSlop={6}
        >
          <MaterialCommunityIcons
            name={showSensitive ? 'eye-off-outline' : 'eye-outline'}
            size={18}
            color={NatataColors.primaryDeep}
          />
          <Text style={styles.maskBtnText}>
            {showSensitive ? 'Samarkan' : 'Tampilkan'}
          </Text>
        </Pressable>
      </View>

      {profileQuery.isLoading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator color={NatataColors.primary} size="large" />
          <Text style={styles.loadingText}>Memuat profil peserta...</Text>
        </View>
      ) : (
        <KeyboardAvoidingView
          style={styles.flexOne}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollContent}
          >
            {/* Info Perlindungan Data Sensitif */}
            <Surface style={styles.shieldBanner} elevation={0}>
              <MaterialCommunityIcons
                name="shield-lock-outline"
                size={20}
                color={NatataColors.primaryDeep}
              />
              <View style={styles.shieldTextBox}>
                <Text style={styles.shieldTitle}>Perlindungan Data Sensitif</Text>
                <Text style={styles.shieldSub}>
                  Email: {showSensitive ? rawEmail : maskEmail(rawEmail)}. NIK & No. HP disamarkan otomatis agar aman saat dilihat di tempat umum.
                </Text>
              </View>
            </Surface>

            {/* Section 1: Identitas Pribadi */}
            <Surface style={styles.card} elevation={0}>
              <Text style={styles.sectionTitle}>Identitas Pribadi</Text>

              <FieldLabel label="Nama Lengkap" required />
              <TextInput
                mode="outlined"
                value={fullName}
                onChangeText={setFullName}
                placeholder="Sesuai KTP"
                outlineColor={NatataColors.border}
                activeOutlineColor={NatataColors.primary}
                style={styles.input}
              />

              {showSensitive ? (
                <>
                  <FieldLabel label="NIK (16 Digit)" required />
                  <TextInput
                    mode="outlined"
                    value={nik}
                    onChangeText={v => setNik(v.replace(/\D/g, '').slice(0, 16))}
                    keyboardType="number-pad"
                    placeholder="3201xxxxxxxxxxxx"
                    outlineColor={NatataColors.border}
                    activeOutlineColor={NatataColors.primary}
                    style={styles.input}
                  />

                  <FieldLabel label="No. WhatsApp / HP" required />
                  <TextInput
                    mode="outlined"
                    value={phone}
                    onChangeText={setPhone}
                    keyboardType="phone-pad"
                    placeholder="0812xxxxxxxx"
                    outlineColor={NatataColors.border}
                    activeOutlineColor={NatataColors.primary}
                    style={styles.input}
                  />
                </>
              ) : (
                <Pressable
                  style={styles.maskedBox}
                  onPress={() => setShowSensitive(true)}
                >
                  <View style={styles.maskedRow}>
                    <View style={styles.maskedCol}>
                      <Text style={styles.maskedLabel}>NIK *</Text>
                      <Text style={styles.maskedVal}>{maskNik(nik)}</Text>
                    </View>
                    <View style={styles.maskedCol}>
                      <Text style={styles.maskedLabel}>No. WhatsApp *</Text>
                      <Text style={styles.maskedVal}>{maskPhone(phone)}</Text>
                    </View>
                  </View>
                  <Text style={styles.maskedHint}>
                    Ketuk ikon mata di atas atau kotak ini untuk melihat/mengubah NIK & No. HP
                  </Text>
                </Pressable>
              )}

              <View style={styles.twoColRow}>
                <View style={styles.halfCol}>
                  <FieldLabel label="Tempat Lahir" />
                  <TextInput
                    mode="outlined"
                    value={birthPlace}
                    onChangeText={setBirthPlace}
                    placeholder="Contoh: Banjarbaru"
                    outlineColor={NatataColors.border}
                    activeOutlineColor={NatataColors.primary}
                    style={styles.input}
                  />
                </View>
                <View style={styles.halfCol}>
                  <FieldLabel label="Tanggal Lahir" />
                  <TextInput
                    mode="outlined"
                    value={birthDate}
                    onChangeText={setBirthDate}
                    placeholder="YYYY-MM-DD"
                    outlineColor={NatataColors.border}
                    activeOutlineColor={NatataColors.primary}
                    style={styles.input}
                  />
                </View>
              </View>

              <FieldLabel label="Jenis Kelamin" required />
              <View style={styles.chipRow}>
                {[
                  { key: 'L', label: 'Laki-laki' },
                  { key: 'P', label: 'Perempuan' },
                ].map(item => {
                  const active = gender === item.key;
                  return (
                    <Pressable
                      key={item.key}
                      style={[styles.choiceChip, active && styles.choiceChipActive]}
                      onPress={() => setGender(item.key)}
                    >
                      <Text
                        style={[
                          styles.choiceChipText,
                          active && styles.choiceChipTextActive,
                        ]}
                      >
                        {item.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <View style={styles.twoColRow}>
                <View style={styles.halfCol}>
                  <FieldLabel label="Status Pernikahan" />
                  <TextInput
                    mode="outlined"
                    value={maritalStatus}
                    onChangeText={setMaritalStatus}
                    placeholder="Menikah / Belum"
                    outlineColor={NatataColors.border}
                    activeOutlineColor={NatataColors.primary}
                    style={styles.input}
                  />
                </View>
                <View style={styles.halfCol}>
                  <FieldLabel label="Agama" />
                  <TextInput
                    mode="outlined"
                    value={religion}
                    onChangeText={setReligion}
                    placeholder="Islam / lainnya"
                    outlineColor={NatataColors.border}
                    activeOutlineColor={NatataColors.primary}
                    style={styles.input}
                  />
                </View>
              </View>
            </Surface>

            {/* Section 2: Domisili Lengkap */}
            <Surface style={styles.card} elevation={0}>
              <Text style={styles.sectionTitle}>Alamat & Domisili</Text>

              <FieldLabel label="Alamat Lengkap" required />
              <TextInput
                mode="outlined"
                value={address}
                onChangeText={setAddress}
                multiline
                numberOfLines={3}
                placeholder="Nama jalan, RT/RW, nomor rumah"
                outlineColor={NatataColors.border}
                activeOutlineColor={NatataColors.primary}
                style={styles.input}
              />

              <View style={styles.twoColRow}>
                <View style={styles.halfCol}>
                  <FieldLabel label="Provinsi" />
                  <Pressable
                    style={styles.dropdownBox}
                    onPress={() => setActiveRegionPicker('province')}
                  >
                    <Text
                      style={[
                        styles.dropdownText,
                        !provinceName && styles.dropdownPlaceholder,
                      ]}
                      numberOfLines={1}
                    >
                      {provinceName || 'Pilih Provinsi'}
                    </Text>
                    <MaterialCommunityIcons
                      name="chevron-down"
                      size={18}
                      color={NatataColors.textSecondary}
                    />
                  </Pressable>
                </View>

                <View style={styles.halfCol}>
                  <FieldLabel label="Kabupaten / Kota" />
                  <Pressable
                    style={[
                      styles.dropdownBox,
                      !provinceCode && styles.dropdownDisabled,
                    ]}
                    disabled={!provinceCode}
                    onPress={() => setActiveRegionPicker('regency')}
                  >
                    <Text
                      style={[
                        styles.dropdownText,
                        !regencyName && styles.dropdownPlaceholder,
                      ]}
                      numberOfLines={1}
                    >
                      {regencyName || 'Pilih Kab/Kota'}
                    </Text>
                    <MaterialCommunityIcons
                      name="chevron-down"
                      size={18}
                      color={NatataColors.textSecondary}
                    />
                  </Pressable>
                </View>
              </View>

              <View style={styles.twoColRow}>
                <View style={styles.halfCol}>
                  <FieldLabel label="Kecamatan" />
                  <Pressable
                    style={[
                      styles.dropdownBox,
                      !regencyCode && styles.dropdownDisabled,
                    ]}
                    disabled={!regencyCode}
                    onPress={() => setActiveRegionPicker('district')}
                  >
                    <Text
                      style={[
                        styles.dropdownText,
                        !districtName && styles.dropdownPlaceholder,
                      ]}
                      numberOfLines={1}
                    >
                      {districtName || 'Pilih Kecamatan'}
                    </Text>
                    <MaterialCommunityIcons
                      name="chevron-down"
                      size={18}
                      color={NatataColors.textSecondary}
                    />
                  </Pressable>
                </View>

                <View style={styles.halfCol}>
                  <FieldLabel label="Kelurahan / Desa" />
                  <Pressable
                    style={[
                      styles.dropdownBox,
                      !districtCode && styles.dropdownDisabled,
                    ]}
                    disabled={!districtCode}
                    onPress={() => setActiveRegionPicker('village')}
                  >
                    <Text
                      style={[
                        styles.dropdownText,
                        !villageName && styles.dropdownPlaceholder,
                      ]}
                      numberOfLines={1}
                    >
                      {villageName || 'Pilih Kelurahan'}
                    </Text>
                    <MaterialCommunityIcons
                      name="chevron-down"
                      size={18}
                      color={NatataColors.textSecondary}
                    />
                  </Pressable>
                </View>
              </View>

              <FieldLabel label="Kode Pos" />
              <TextInput
                mode="outlined"
                value={postalCode}
                onChangeText={v => setPostalCode(v.replace(/\D/g, '').slice(0, 6))}
                keyboardType="number-pad"
                placeholder="70712"
                outlineColor={NatataColors.border}
                activeOutlineColor={NatataColors.primary}
                style={styles.input}
              />
            </Surface>

            {/* Section 3: Pendidikan, Pekerjaan & UMKM */}
            <Surface style={styles.card} elevation={0}>
              <Text style={styles.sectionTitle}>Pendidikan & Pekerjaan / UMKM</Text>

              <FieldLabel label="Pendidikan Terakhir" required />
              <View style={styles.chipRow}>
                {EDUCATION_OPTIONS.map(opt => {
                  const active = education === opt;
                  return (
                    <Pressable
                      key={opt}
                      style={[styles.choiceChip, active && styles.choiceChipActive]}
                      onPress={() => setEducation(opt)}
                    >
                      <Text
                        style={[
                          styles.choiceChipText,
                          active && styles.choiceChipTextActive,
                        ]}
                      >
                        {opt}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <View style={styles.twoColRow}>
                <View style={styles.halfCol}>
                  <FieldLabel label="Jurusan" />
                  <TextInput
                    mode="outlined"
                    value={major}
                    onChangeText={setMajor}
                    placeholder="Manajemen / TKJ"
                    outlineColor={NatataColors.border}
                    activeOutlineColor={NatataColors.primary}
                    style={styles.input}
                  />
                </View>
                <View style={styles.halfCol}>
                  <FieldLabel label="Tahun Lulus" />
                  <TextInput
                    mode="outlined"
                    value={graduationYear}
                    onChangeText={v => setGraduationYear(v.replace(/\D/g, '').slice(0, 4))}
                    keyboardType="number-pad"
                    placeholder="2020"
                    outlineColor={NatataColors.border}
                    activeOutlineColor={NatataColors.primary}
                    style={styles.input}
                  />
                </View>
              </View>

              <FieldLabel label="Asal Sekolah / Universitas / Lembaga" />
              <TextInput
                mode="outlined"
                value={institution}
                onChangeText={setInstitution}
                placeholder="Nama institusi pendidikan atau komunitas"
                outlineColor={NatataColors.border}
                activeOutlineColor={NatataColors.primary}
                style={styles.input}
              />

              <FieldLabel label="Status Pekerjaan" />
              <TextInput
                mode="outlined"
                value={occupation}
                onChangeText={setOccupation}
                placeholder="Pelaku UMKM / Karyawan / Pencari Kerja"
                outlineColor={NatataColors.border}
                activeOutlineColor={NatataColors.primary}
                style={styles.input}
              />

              <View style={styles.twoColRow}>
                <View style={styles.halfCol}>
                  <FieldLabel label="Nama Usaha (UMKM)" />
                  <TextInput
                    mode="outlined"
                    value={businessName}
                    onChangeText={setBusinessName}
                    placeholder="Contoh: Keripik Borneo"
                    outlineColor={NatataColors.border}
                    activeOutlineColor={NatataColors.primary}
                    style={styles.input}
                  />
                </View>
                <View style={styles.halfCol}>
                  <FieldLabel label="Bidang Usaha" />
                  <TextInput
                    mode="outlined"
                    value={businessField}
                    onChangeText={setBusinessField}
                    placeholder="Kuliner / Jasa / Fashion"
                    outlineColor={NatataColors.border}
                    activeOutlineColor={NatataColors.primary}
                    style={styles.input}
                  />
                </View>
              </View>

              <View style={styles.twoColRow}>
                <View style={styles.halfCol}>
                  <FieldLabel label="Nama Perusahaan / Koperasi" />
                  <TextInput
                    mode="outlined"
                    value={companyName}
                    onChangeText={setCompanyName}
                    placeholder="Jika bekerja di perusahaan"
                    outlineColor={NatataColors.border}
                    activeOutlineColor={NatataColors.primary}
                    style={styles.input}
                  />
                </View>
                <View style={styles.halfCol}>
                  <FieldLabel label="Jabatan / Posisi" />
                  <TextInput
                    mode="outlined"
                    value={position}
                    onChangeText={setPosition}
                    placeholder="Staf / Pemilik"
                    outlineColor={NatataColors.border}
                    activeOutlineColor={NatataColors.primary}
                    style={styles.input}
                  />
                </View>
              </View>
            </Surface>

            {/* Section 4: Minat & Motivasi */}
            <Surface style={styles.card} elevation={0}>
              <Text style={styles.sectionTitle}>Minat & Tujuan Pelatihan</Text>

              <FieldLabel label="Minat Bidang Pelatihan" />
              <TextInput
                mode="outlined"
                value={interest}
                onChangeText={setInterest}
                placeholder="Contoh: Pemasaran Digital & Pembukuan"
                outlineColor={NatataColors.border}
                activeOutlineColor={NatataColors.primary}
                style={styles.input}
              />

              <FieldLabel label="Tujuan Mengikuti Pelatihan" />
              <TextInput
                mode="outlined"
                value={purpose}
                onChangeText={setPurpose}
                placeholder="Contoh: Memperluas pasar UMKM lokal"
                outlineColor={NatataColors.border}
                activeOutlineColor={NatataColors.primary}
                style={styles.input}
              />

              <FieldLabel label="Motivasi Singkat" />
              <TextInput
                mode="outlined"
                value={motivation}
                onChangeText={setMotivation}
                multiline
                numberOfLines={3}
                placeholder="Ceritakan harapan Anda mengikuti pelatihan..."
                outlineColor={NatataColors.border}
                activeOutlineColor={NatataColors.primary}
                style={styles.input}
              />
            </Surface>

            {/* Section 5: Upload KTP & Dokumen Pendukung */}
            <Surface style={styles.card} elevation={0}>
              <Text style={styles.sectionTitle}>Dokumen Verifikasi (Upload KTP)</Text>
              <Text style={styles.docSectionSub}>
                Unggah foto dokumen yang jelas dan tidak terpotong (maks. 5 MB).
              </Text>

              {DOC_SLOTS.map(slot => {
                const picked = pickedFiles[slot.key];
                const isRemoved = removedSlotKeys.includes(slot.key);
                const serverDoc = isRemoved
                  ? undefined
                  : existingDocs.find(d => d.key === slot.key);
                const previewUri = picked?.uri || serverDoc?.fileUrl;
                const badge = picked
                  ? {
                      label: 'Siap Diunggah',
                      bg: NatataColors.primarySoft,
                      fg: NatataColors.primaryDeep,
                    }
                  : serverDoc
                  ? getDocBadgeInfo(serverDoc.verificationStatus)
                  : null;

                return (
                  <View key={slot.key} style={styles.docBox}>
                    <View style={styles.docHeader}>
                      <View style={styles.docTitleWrap}>
                        <Text style={styles.docTitle}>
                          {slot.title}
                          {slot.required ? (
                            <Text style={styles.requiredMark}> *</Text>
                          ) : null}
                        </Text>
                        <Text style={styles.docHelper}>{slot.helper}</Text>
                      </View>

                      {badge ? (
                        <View style={[styles.docBadge, { backgroundColor: badge.bg }]}>
                          <Text style={[styles.docBadgeText, { color: badge.fg }]}>
                            {badge.label}
                          </Text>
                        </View>
                      ) : null}
                    </View>

                    {previewUri ? (
                      <View style={styles.docPreviewRow}>
                        <Image
                          source={{ uri: previewUri }}
                          style={styles.docThumb}
                          resizeMode="cover"
                        />
                        <View style={styles.docFileMeta}>
                          <Text style={styles.docFileName} numberOfLines={1}>
                            {picked?.name || serverDoc?.fileName || 'Dokumen tersimpan'}
                          </Text>
                          {serverDoc?.verificationNotes ? (
                            <Text style={styles.docNotes} numberOfLines={2}>
                              {serverDoc.verificationNotes}
                            </Text>
                          ) : null}
                        </View>
                      </View>
                    ) : null}

                    <View style={styles.docActions}>
                      <Pressable
                        style={styles.docActionBtn}
                        onPress={() => void handlePickFromGallery(slot.key)}
                      >
                        <MaterialCommunityIcons
                          name="image-outline"
                          size={16}
                          color={NatataColors.primaryDeep}
                        />
                        <Text style={styles.docActionText}>Pilih Galeri</Text>
                      </Pressable>

                      <Pressable
                        style={styles.docActionBtn}
                        onPress={() => void handleTakePhoto(slot.key)}
                      >
                        <MaterialCommunityIcons
                          name="camera-outline"
                          size={16}
                          color={NatataColors.primaryDeep}
                        />
                        <Text style={styles.docActionText}>Ambil Foto</Text>
                      </Pressable>

                      {picked || serverDoc ? (
                        <Pressable
                          style={styles.docDeleteBtn}
                          onPress={() => handleRemoveDoc(slot.key)}
                        >
                          <MaterialCommunityIcons
                            name="trash-can-outline"
                            size={16}
                            color={NatataColors.error}
                          />
                        </Pressable>
                      ) : null}
                    </View>
                  </View>
                );
              })}
            </Surface>

            <Button
              mode="contained"
              onPress={handleSave}
              loading={saveMutation.isPending}
              disabled={saveMutation.isPending}
              style={styles.saveBtn}
              contentStyle={styles.saveBtnContent}
              labelStyle={styles.saveBtnLabel}
            >
              Simpan Perubahan Data Diri
            </Button>
          </ScrollView>
        </KeyboardAvoidingView>
      )}

      <RegionPickerModal
        visible={activeRegionPicker !== null}
        title={
          activeRegionPicker === 'province'
            ? 'Pilih Provinsi'
            : activeRegionPicker === 'regency'
            ? 'Pilih Kabupaten / Kota'
            : activeRegionPicker === 'district'
            ? 'Pilih Kecamatan'
            : 'Pilih Kelurahan / Desa'
        }
        options={
          activeRegionPicker === 'province'
            ? provincesQuery.data ?? []
            : activeRegionPicker === 'regency'
            ? regenciesQuery.data ?? []
            : activeRegionPicker === 'district'
            ? districtsQuery.data ?? []
            : villagesQuery.data ?? []
        }
        selectedCode={
          activeRegionPicker === 'province'
            ? provinceCode
            : activeRegionPicker === 'regency'
            ? regencyCode
            : activeRegionPicker === 'district'
            ? districtCode
            : villageCode
        }
        isLoading={
          (activeRegionPicker === 'province' && provincesQuery.isLoading) ||
          (activeRegionPicker === 'regency' && regenciesQuery.isLoading) ||
          (activeRegionPicker === 'district' && districtsQuery.isLoading) ||
          (activeRegionPicker === 'village' && villagesQuery.isLoading)
        }
        onSelect={(opt: RegionOption) => {
          if (activeRegionPicker === 'province') {
            setProvinceCode(opt.code);
            setProvinceName(opt.name);
            setRegencyCode('');
            setRegencyName('');
            setDistrictCode('');
            setDistrictName('');
            setVillageCode('');
            setVillageName('');
          } else if (activeRegionPicker === 'regency') {
            setRegencyCode(opt.code);
            setRegencyName(opt.name);
            setDistrictCode('');
            setDistrictName('');
            setVillageCode('');
            setVillageName('');
          } else if (activeRegionPicker === 'district') {
            setDistrictCode(opt.code);
            setDistrictName(opt.name);
            setVillageCode('');
            setVillageName('');
          } else if (activeRegionPicker === 'village') {
            setVillageCode(opt.code);
            setVillageName(opt.name);
          }
        }}
        onClose={() => setActiveRegionPicker(null)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: NatataColors.background,
  },
  flexOne: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: NatataSpacing.lg,
    paddingVertical: 12,
    backgroundColor: NatataColors.surface,
    borderBottomWidth: 1,
    borderBottomColor: NatataColors.border,
    gap: 10,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: NatataColors.background,
    borderWidth: 1,
    borderColor: NatataColors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerMeta: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: NatataColors.textPrimary,
  },
  headerSub: {
    fontSize: 11.5,
    color: NatataColors.textSecondary,
    marginTop: 1,
  },
  maskBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: NatataColors.primarySoft,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: NatataRadius.full,
  },
  maskBtnText: {
    fontSize: 11.5,
    fontWeight: '700',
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
  scrollContent: {
    padding: NatataSpacing.lg,
    paddingBottom: 44,
    gap: NatataSpacing.md,
  },
  shieldBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: NatataColors.primarySoft,
    borderRadius: NatataRadius.lg,
    borderWidth: 1,
    borderColor: NatataColors.primarySoftBorder,
    padding: 12,
  },
  shieldTextBox: {
    flex: 1,
  },
  shieldTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: NatataColors.primaryDeep,
  },
  shieldSub: {
    fontSize: 12,
    lineHeight: 17,
    color: NatataColors.textSecondary,
    marginTop: 2,
  },
  card: {
    backgroundColor: NatataColors.surface,
    borderRadius: NatataRadius.xl,
    borderWidth: 1,
    borderColor: NatataColors.border,
    padding: NatataSpacing.lg,
    gap: 8,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: NatataColors.textPrimary,
    marginBottom: 4,
  },
  input: {
    backgroundColor: NatataColors.surface,
    fontSize: 14,
  },
  dropdownBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 48,
    marginTop: 4,
    paddingHorizontal: 12,
    borderRadius: NatataRadius.md,
    borderWidth: 1,
    borderColor: NatataColors.border,
    backgroundColor: NatataColors.surface,
    gap: 6,
  },
  dropdownDisabled: {
    backgroundColor: NatataColors.surfaceMuted,
    opacity: 0.65,
  },
  dropdownText: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '600',
    color: NatataColors.textPrimary,
  },
  dropdownPlaceholder: {
    color: NatataColors.textMuted,
    fontWeight: '400',
  },
  maskedBox: {
    backgroundColor: NatataColors.background,
    borderRadius: NatataRadius.md,
    borderWidth: 1,
    borderColor: NatataColors.border,
    padding: 12,
    gap: 8,
    marginTop: 4,
  },
  maskedRow: {
    flexDirection: 'row',
    gap: 12,
  },
  maskedCol: {
    flex: 1,
  },
  maskedLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: NatataColors.textMuted,
  },
  maskedVal: {
    fontSize: 13.5,
    fontWeight: '700',
    color: NatataColors.textPrimary,
    marginTop: 2,
  },
  maskedHint: {
    fontSize: 11,
    color: NatataColors.primaryDeep,
    fontWeight: '600',
  },
  twoColRow: {
    flexDirection: 'row',
    gap: 10,
  },
  halfCol: {
    flex: 1,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 2,
    marginBottom: 4,
  },
  choiceChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: NatataRadius.full,
    backgroundColor: NatataColors.background,
    borderWidth: 1,
    borderColor: NatataColors.border,
  },
  choiceChipActive: {
    backgroundColor: NatataColors.primarySoft,
    borderColor: NatataColors.primary,
  },
  choiceChipText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: NatataColors.textSecondary,
  },
  choiceChipTextActive: {
    color: NatataColors.primaryDeep,
    fontWeight: '700',
  },
  docSectionSub: {
    fontSize: 12.5,
    color: NatataColors.textSecondary,
    marginBottom: 4,
  },
  docBox: {
    backgroundColor: NatataColors.background,
    borderRadius: NatataRadius.lg,
    borderWidth: 1,
    borderColor: NatataColors.border,
    padding: 12,
    gap: 10,
  },
  docHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  docTitleWrap: {
    flex: 1,
  },
  docTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: NatataColors.textPrimary,
  },
  requiredMark: {
    color: NatataColors.error,
  },
  docHelper: {
    fontSize: 11.5,
    color: NatataColors.textSecondary,
    marginTop: 2,
  },
  docBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: NatataRadius.full,
  },
  docBadgeText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  docPreviewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: NatataColors.surface,
    borderRadius: NatataRadius.md,
    borderWidth: 1,
    borderColor: NatataColors.border,
    padding: 8,
  },
  docThumb: {
    width: 56,
    height: 42,
    borderRadius: 6,
    backgroundColor: NatataColors.surfaceMuted,
  },
  docFileMeta: {
    flex: 1,
  },
  docFileName: {
    fontSize: 12.5,
    fontWeight: '700',
    color: NatataColors.textPrimary,
  },
  docNotes: {
    fontSize: 11,
    color: NatataColors.textSecondary,
    marginTop: 2,
  },
  docActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  docActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    borderRadius: NatataRadius.md,
    backgroundColor: NatataColors.surface,
    borderWidth: 1,
    borderColor: NatataColors.primarySoftBorder,
  },
  docActionText: {
    fontSize: 12,
    fontWeight: '700',
    color: NatataColors.primaryDeep,
  },
  docDeleteBtn: {
    width: 38,
    height: 38,
    borderRadius: NatataRadius.md,
    backgroundColor: NatataColors.errorSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtn: {
    borderRadius: NatataRadius.lg,
    backgroundColor: NatataColors.primary,
    marginTop: 4,
  },
  saveBtnContent: {
    height: 48,
  },
  saveBtnLabel: {
    fontSize: 14.5,
    fontWeight: '700',
  },
});
