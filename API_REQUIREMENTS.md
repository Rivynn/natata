# Kebutuhan API Mobile Natata — Penugasan, Kuis Interaktif, Sketcher & Wilayah

Dokumen ini menjadi acuan kontrak API antara aplikasi mobile **Natata** (Expo React Native — Role `PARTICIPANT`) dan backend Next.js (`https://natasyadvn.my.id/api`).

---

## 1. Autentikasi & Header Standar

- **Base URL**: `https://natasyadvn.my.id/api`
- **Header Wajib**:
  ```http
  Authorization: Bearer <jwt_token>
  Content-Type: application/json
  ```
- Untuk endpoint unggah berkas (`POST /api/assignments/upload` dan `PATCH /api/participant/profile` multipart), gunakan `Content-Type: multipart/form-data`.

---

## 2. Dropdown Wilayah Indonesia (Profil Peserta)

Digunakan pada layar `Data Diri Peserta` (`app/account/personal-data.tsx`) dengan alur bertingkat: **Provinsi → Kabupaten/Kota → Kecamatan → Kelurahan/Desa**.

| Langkah | Method & Endpoint | Parameter | Response `data` |
| :--- | :--- | :--- | :--- |
| Daftar Provinsi | `GET /api/regions/provinces` | — | `{ code: string, name: string }[]` |
| Kabupaten/Kota | `GET /api/regions/regencies/{provinceCode}` | `provinceCode` | `{ code: string, name: string }[]` |
| Kecamatan | `GET /api/regions/districts/{regencyCode}` | `regencyCode` | `{ code: string, name: string }[]` |
| Kelurahan/Desa | `GET /api/regions/villages/{districtCode}` | `districtCode` | `{ code: string, name: string }[]` |

### Simpan Profil, Foto Profil & Kode Wilayah
- **Endpoint**: `PATCH /api/participant/profile` (fallback foto profil: `PATCH /api/account/profile`)
- **Ubah Foto Profil**: Mengirim `{ "fullName": "...", "avatarDataUrl": "data:image/jpeg;base64,..." }`
- **Tautan Akun Google**: Mengarahkan ke halaman OAuth `GET /api/auth/google` lewat in-app browser
- **Field Tambahan Wilayah**:
  ```json
  {
    "provinceCode": "63",
    "provinceName": "Kalimantan Selatan",
    "regencyCode": "6372",
    "regencyName": "Kota Banjarbaru",
    "districtCode": "637205",
    "districtName": "Banjarbaru Selatan",
    "villageCode": "6372051001",
    "villageName": "Loktabat Selatan"
  }
  ```

---

## 3. Sistem Penugasan (Google Classroom Style)

Alur mobile: Peserta melihat daftar tugas di `app/workspace/tasks.tsx`, lalu mengetuk kartu tugas untuk masuk ke halaman detail `app/workspace/task-detail.tsx`.

### 3.1 Daftar Tugas Pelatihan
- **Endpoint**: `GET /api/participant/trainings/{trainingId}/learning/tasks`
- **Response `data`**:
  ```json
  {
    "globalTaskWeight": 30,
    "summary": {
      "total": 4,
      "submitted": 1,
      "graded": 1,
      "returned": 1,
      "pending": 1
    },
    "assignments": [
      {
        "id": "cm...",
        "title": "Rencana Bisnis UMKM",
        "description": "Buat ringkasan BMC...",
        "category": "TUGAS_INDIVIDU",
        "weightPercent": 50,
        "maxScore": 100,
        "dueDate": "2026-12-20T16:59:00.000Z",
        "attachmentUrl": "/uploads/assignments/template.pdf",
        "attachmentName": "template.pdf",
        "attachmentMime": "application/pdf",
        "attachmentSize": 245000,
        "allowResubmit": true,
        "status": "NOT_SUBMITTED",
        "commentsCount": 2,
        "submission": null
      }
    ]
  }
  ```

### 3.2 Detail Tugas & Komentar
- **Endpoint**: `GET /api/participant/trainings/{trainingId}/learning/tasks/{assignmentId}`
- **Response `data`**:
  - `assignment`: Detail lengkap tugas & objek `submission` (`notes`, `fileUrl`, `fileName`, `fileMime`, `fileSize`, `score`, `feedback`, `status`, `submittedAt`, `gradedAt`).
  - `classComments`: Array komentar kelas (`scope: "CLASS"`).
  - `privateComments`: Array komentar privat peserta–instruktur (`scope: "PRIVATE"`).

### 3.3 Unggah Lampiran Jawaban Tugas
- **Endpoint**: `POST /api/assignments/upload`
- **Request**: `multipart/form-data` dengan key `file` (PDF, DOC/DOCX, XLS/XLSX, PPT/PPTX, PNG/JPG/WEBP, maks. **5 MB**).
- **Response `data`**:
  ```json
  {
    "url": "/uploads/assignments/jawaban-123.pdf",
    "name": "jawaban-123.pdf",
    "mime": "application/pdf",
    "size": 182400,
    "isImage": false
  }
  ```

### 3.4 Kumpulkan / Perbarui / Batalkan Jawaban Tugas
- **Kumpulkan / Kumpul Ulang**:
  `POST /api/participant/trainings/{trainingId}/learning/tasks/{assignmentId}`
  ```json
  {
    "notes": "Berikut lampiran jawaban tugas saya.",
    "fileUrl": "/uploads/assignments/jawaban-123.pdf",
    "fileName": "jawaban-123.pdf",
    "fileMime": "application/pdf",
    "fileSize": 182400
  }
  ```
- **Batalkan Pengumpulan** (mengubah status kembali agar bisa diedit):
  `DELETE /api/participant/trainings/{trainingId}/learning/tasks/{assignmentId}`

### 3.5 Kirim Komentar Tugas (Kelas / Privat)
- **Endpoint**: `POST /api/participant/trainings/{trainingId}/learning/tasks/{assignmentId}/comments`
- **Request Body**:
  ```json
  {
    "scope": "CLASS",
    "content": "Izin bertanya, apakah formatnya wajib PDF?"
  }
  ```
  `scope` bernilai `"CLASS"` (terlihat peserta sekelas & instruktur) atau `"PRIVATE"` (khusus instruktur).

---

## 4. Sistem Kuis Interaktif (5 Mode) & Leaderboard

Mendukung 5 tipe soal dalam satu arena (`CONSISTENT` maupun `MIXED`):
1. `MULTIPLE_CHOICE` — Pilihan Ganda bergaya Kahoot (ubin warna-warni + timer + streak bonus).
2. `CARD_FLIP` — Flashcard interaktif bolak-balik + pilihan penguasaan (`Sudah Paham` / `Perlu Belajar Lagi`).
3. `WORD_BLANK` — Tebak kata dengan pola huruf tersamar seperti `t_f____k` dan `clue`.
4. `ESSAY` — Jawaban uraian panjang yang dinilai manual oleh instruktur (`needsReview: true`).
5. `GARTIC_CONCEPT` — Konsep tebak gambar / sketsa (dalam kuis campuran maupun Arena Sketsa Real-Time).

### 4.1 Daftar Kuis Kelas
- **Endpoint**: `GET /api/participant/trainings/{trainingId}/learning/quizzes`
- **Response `data`**: Array `ParticipantQuizArenaSummaryDTO[]` berisi `id`, `title`, `category` (`EVALUATION` / `FUN_ARENA`), `status` (`OPEN` / `CLOSED`), `questionModePolicy`, `consistentType`, `itemsCount`, `questionTypes`, `myBestPercentage`, `myTotalXp`, dan `hasGartic`.

### 4.2 Detail Soal, Riwayat & Leaderboard Mini
- **Endpoint**: `GET /api/participant/trainings/{trainingId}/learning/quizzes/{arenaId}`
- **Response `data`**: `{ arena, items, myAttempts, leaderboard }`
  - Tiap `item` membawa struktur spesifik modenya: `choices`, `wordBlank { pattern, lengthHint }`, `cardFlip { frontText, backText, flipHint }`, atau `gartic { categoryHint, drawDurationSec, letterHint, activeDataUrl }`.

### 4.3 Kumpulkan Jawaban Kuis
- **Endpoint**: `POST /api/participant/trainings/{trainingId}/learning/quizzes/{arenaId}`
- **Request Body**:
  ```json
  {
    "durationSeconds": 95,
    "answers": [
      { "quizItemId": "q1", "selectedOptionId": "opt_b", "elapsedSeconds": 6 },
      { "quizItemId": "q2", "cardMastered": true, "cardsFlippedCount": 2 },
      { "quizItemId": "q3", "wordGuess": "tafsirak" },
      { "quizItemId": "q4", "essayText": "Penjelasan konsep UMKM..." },
      { "quizItemId": "q5", "garticGuess": "koperasi" }
    ]
  }
  ```
- **Response `data`**: `autoScore`, `manualScore`, `finalScore`, `maxPossibleScore`, `percentageScore`, `xpEarned`, `maxStreak`, `needsReview`, dan array `answers[]` (berisi `isCorrect`, `finalScore`, `correctInfo`, `reviewerNote`).

### 4.4 Papan Peringkat (Leaderboard)
- **Endpoint**: `GET /api/quizzes/leaderboard?scope=TRAINING&trainingId={trainingId}`
- **Query Params**: `scope` (`TRAINING` | `GLOBAL`), `trainingId` (wajib saat `scope=TRAINING`).

---

## 5. Arena Sketsa Real-Time (Sketcher / Tebak Gambar)

Satu peserta (drawer) ditunjuk bergiliran menerima kata/konsep rahasia dan menggambar di kanvas sentuh, sementara peserta lain menebak secepat mungkin di live chat untuk mendapatkan poin dan XP.

| Aksi | Method & Endpoint | Payload / Query | Keterangan |
| :--- | :--- | :--- | :--- |
| Daftar Room | `GET .../quizzes/{arenaId}/rooms` | — | Polling lobby (4 detik) |
| Buat Room | `POST .../quizzes/{arenaId}/rooms` | `{ name, maxPlayers, totalRounds, drawDurationSec, isSoloDemo }` | Mengembalikan `SketchRoomStateDTO` |
| Gabung Room | `POST .../quizzes/{arenaId}/rooms/join` | `{ roomIdOrCode }` | Bisa ID room atau kode 6 karakter |
| State Room Live | `GET .../quizzes/{arenaId}/rooms/{roomId}` | — | Polling state room (2 detik): pemain, drawer aktif, `secretWord` (khusus drawer), `letterHint`, `canvasDataUrl`, `messages` |
| Mulai Main | `POST .../quizzes/{arenaId}/rooms/{roomId}/start` | `{ allowSoloOverride }` | Khusus host (atau mode solo latihan) |
| Simpan Kanvas | `POST .../quizzes/{arenaId}/rooms/{roomId}/draw` | `{ dataUrl }` | Dipanggil drawer saat melepas goresan / clear (`null`) |
| Kirim Tebakan/Chat | `POST .../quizzes/{arenaId}/rooms/{roomId}/chat` | `{ content }` | Sistem menilai otomatis (`CORRECT`, `CLOSE`, `CHAT`, `SYSTEM`) |
| Token LiveKit (Opsional) | `GET .../quizzes/{arenaId}/rooms/{roomId}/token` | — | Untuk sinkronisasi DataChannel WebRTC bila client mendukung |

*(Prefix penuh path di atas adalah `/api/participant/trainings/{trainingId}/learning`).*

---

## 6. Catatan Penyesuaian Backend untuk Mobile

1. **Dukungan Snapshot SVG pada Endpoint Kanvas (`POST .../rooms/{roomId}/draw`)**:
   - Di aplikasi mobile (`react-native-svg` pada Expo Go), kanvas gambar sentuh menghasilkan snapshot SVG ringan berformat:
     `data:image/svg+xml;base64,<base64_svg>`
   - Pastikan validasi `dataUrl` di backend menerima prefix `data:image/svg+xml;base64,` **selain** `data:image/png;base64,` (yang dikirim versi web `<canvas>`), serta batas ukuran string tetap memadai (umumnya SVG hanya 1–15 KB).
2. **Privasi Kata Rahasia (`secretWord`)**:
   - Pastikan field `secretWord` dan `secretPrompt` pada `GET .../rooms/{roomId}` **hanya** dikembalikan bila `reqUser.id === room.currentDrawerUserId`, sedangkan penebak hanya menerima `letterHint` dan `categoryHint`.
3. **Sinkronisasi Real-Time di Expo Go**:
   - Versi Expo Go menggunakan polling terstruktur setiap **2 detik** pada `GET .../rooms/{roomId}` sehingga tidak memerlukan modul native LiveKit. Jika kelak memakai **Expo Development Build**, `@livekit/react-native` dapat diintegrasikan langsung menggunakan `GET .../rooms/{roomId}/token`.

---

## 7. Scan QR Pintar Otomatis (Absensi, Sertifikat Web & TTD Pelatih)

Layar Scanner Universal (`app/scanner.tsx`) otomatis membedakan jenis QR yang dipindai tanpa meminta peserta memilih kelas lebih dulu.

### 7.1 Auto-Resolve QR Absensi Lintas Kelas
- **Endpoint Baru yang Disarankan**: `POST /api/participant/attendance/quick-scan`
- **Auth**: Wajib Bearer Token (Peserta)
- **Request Body**:
  ```json
  {
    "code": "ATT-XYZ123",
    "method": "QR_CODE"
  }
  ```
- **Logika Server**:
  1. Cari `TrainingSession` dengan `attendanceCode === code` (atau kecocokan token QR sesi).
  2. Cek apakah `userId` terdaftar (`APPROVED`) sebagai peserta pada pelatihan sesi tersebut.
     - Jika **tidak terdaftar**, kembalikan `403`: `{ "success": false, "message": "Anda tidak terdaftar pada pelatihan untuk sesi absensi ini." }`.
     - Jika sudah pernah absen, kembalikan `200` dengan pesan ramah `"Anda sudah tercatat hadir pada sesi ini."`.
  3. Catat kehadiran ke `SessionAttendance` dan kembalikan:
     ```json
     {
       "success": true,
       "message": "Kehadiran sesi berhasil dicatat.",
       "data": {
         "trainingId": "cm...",
         "trainingTitle": "Digital Marketing UMKM",
         "sessionId": "cm...",
         "sessionTitle": "Sesi 2: Optimasi Konten"
       }
     }
     ```
- *(Catatan: Sebelum endpoint ini terpasang, mobile app otomatis melakukan fallback mencocokkan kode ke seluruh pelatihan yang diikuti peserta via `POST .../learning/attendance`)*

### 7.2 Verifikasi Sertifikat & Tanda Tangan Pelatih (Tampilan Halaman Web Dokumen)
Saat peserta memindai QR **Sertifikat** atau **TTD Pelatih**, mobile app membuka URL **halaman web dokumen** melalui `expo-web-browser` (bukan JSON mentah):
- **Sertifikat**: `https://natasyadvn.my.id/verify/certificate/{certificateNumberOrPublicId}`
- **Tanda Tangan Pelatih**: `https://natasyadvn.my.id/verify/signature/{signaturePublicId}`
- Pastikan halaman web tersebut dapat diakses publik tanpa harus login cookie web, menampilkan pratinjau dokumen/sertifikat atau rincian penandatangan secara visual.

---

## 8. Penyesuaian Biometrik Wajah & Face ID Mobile

Di Expo React Native (tanpa browser `face-api.js` DOM), kamera depan mengambil foto JPEG base64 nyata saat **Registrasi Wajah (5 pose: Depan, Serong Kiri, Serong Kanan, Dongak Atas, Tunduk Bawah)** dan saat **Absensi Face ID**.

### 8.1 Registrasi Wajah Mobile
- **Endpoint**: `POST /api/participant/face-biometric`
- **Request Body dari Mobile**:
  ```json
  {
    "descriptors": [],
    "poseLabels": ["Depan", "Serong Kiri", "Serong Kanan", "Dongak Atas", "Tunduk Bawah"],
    "photos": [
      "data:image/jpeg;base64,...",
      "data:image/jpeg;base64,...",
      "data:image/jpeg;base64,...",
      "data:image/jpeg;base64,...",
      "data:image/jpeg;base64,..."
    ],
    "photoBase64": "data:image/jpeg;base64,..."
  }
  ```
- **Penyesuaian Backend**:
  - Jika `descriptors` kosong tetapi `photos` / `photoBase64` dikirim, ekstrak 128-d face descriptor di server (atau simpan foto/ekstraksi embedding) lalu simpan ke `UserFaceBiometric` sehingga status `GET /api/participant/face-biometric` mengembalikan `hasRegisteredFace: true`.

### 8.2 Check-in Absensi Face ID Mobile
- **Endpoint**: `POST /api/participant/trainings/{trainingId}/learning/attendance/face`
- **Request Body dari Mobile**:
  ```json
  {
    "descriptors": [],
    "photoBase64": "data:image/jpeg;base64,..."
  }
  ```
- **Penyesuaian Backend**:
  - Terima `photoBase64` sebagai input verifikasi utama saat `descriptors` kosong dari aplikasi mobile, lalu cocokkan dengan wajah peserta yang terdaftar di `UserFaceBiometric` sebelum mencatat `SessionAttendance` (`method: "FACE_RECOGNITION"`).

---

## 9. Chat — Kirim Dokumen, Voice Note & Telepon / Video Call (Personal & Grup)

### 9.1 Upload Lampiran Dokumen & Voice Note
- **Endpoint**: `POST /api/chat/upload` (`multipart/form-data`, key: `file`)
- **Tipe yang Didukung**:
  - Foto: `.jpg`, `.jpeg`, `.png`, `.webp` → `messageType: "IMAGE"`
  - Dokumen/File: `.pdf`, `.doc`, `.docx`, `.xls`, `.xlsx`, `.ppt`, `.pptx`, `.zip`, `.txt` → `messageType: "FILE"`
  - **Voice Note (Audio)**: `.m4a`, `.aac`, `.mp3`, `.ogg`, `.wav`, `.webm` (`audio/*`) → dapat mengembalikan `messageType: "FILE"` atau `"AUDIO"` beserta `mime` & `url`.
- **Kirim Pesan**: `POST /api/chat/rooms/{roomId}/messages` dengan `{ body, type, attachmentUrl, attachmentName, attachmentMime, attachmentSize, replyToId }`.

### 9.2 Telepon Suara & Video Call (Personal & Grup)
- **Mulai / Gabung Panggilan**: `POST /api/chat/rooms/{roomId}/call`
  - **Body**: `{ "mode": "AUDIO" | "VIDEO" }`
  - **Response `data`**:
    ```json
    {
      "id": "call_123",
      "roomId": "cm...",
      "roomTitle": "Grup Digital Marketing Batch 1",
      "roomType": "TRAINING_GROUP",
      "mode": "VIDEO",
      "status": "ACTIVE",
      "callerUserId": "user_abc",
      "callerName": "Ahmad Fauzan",
      "callerAvatarUrl": "/images/avatars/1.png",
      "startedAt": "2026-12-12T07:30:00.000Z",
      "participantCount": 2,
      "livekitRoomName": "natata-call-room123",
      "serverUrl": "wss://livekit.natasyadvn.my.id",
      "token": "eyJ...",
      "webCallUrl": "https://natasyadvn.my.id/chat?roomId=cm...&call=video"
    }
    ```
- **Status Panggilan Ruang Chat**: `GET /api/chat/rooms/{roomId}/call` (kembalikan `data: null` jika tidak ada panggilan aktif).
- **Akhiri / Keluar Panggilan**: `DELETE /api/chat/rooms/{roomId}/call`

### 9.3 Daftar Panggilan Masuk Aktif (Untuk Popup Telepon Masuk)
- **Endpoint**: `GET /api/chat/calls/active`
- **Auth**: Wajib Bearer Token
- **Logika**: Mengembalikan daftar panggilan berstatus `RINGING` / `ACTIVE` pada seluruh ruang chat (`DIRECT` maupun `TRAINING_GROUP`) di mana user login menjadi anggota ruang tersebut.
- **Response `data`**: Array objek `ActiveCallSessionDTO` (struktur sama seperti di atas). Mobile memfilter panggilan dengan `callerUserId !== currentUserId` untuk memunculkan layar/popup **Panggilan Masuk (Angkat / Tolak)** beserta getar dan notifikasi sistem.

---

## 10. Push Token & Notifikasi Panggilan / Pesan Background

- **Endpoint**: `POST /api/notifications/push-token`
- **Auth**: Wajib Bearer Token
- **Request Body**:
  ```json
  {
    "token": "device-fcm-or-apns-token",
    "platform": "android"
  }
  ```
- **Kegunaan**: Saat ada panggilan suara/video masuk (`POST /api/chat/rooms/{roomId}/call`) atau pesan/pengumuman penting ketika aplikasi sedang tidak dibuka di layar depan, backend dapat mengirimkan Push Notification ke token perangkat peserta.

