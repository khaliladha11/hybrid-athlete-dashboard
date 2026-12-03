# Spesifikasi 1.4 Setup program, satu program aktif, laporan program

> Status: **dirilis di 1.4.0 (2026-12-03).** Spesifikasi 2026-12-02; wizard, satu program aktif, sinkron & migrasi, Laporan program (§4.3) termasuk ekspor PNG. Catatan implementasi di §12.
> Bergantung pada 0.13 ([PROGRAM-HIDUP.md](PROGRAM-HIDUP.md): Hari H & saran lama program 0.13.3, prediksi 0.13.2), model mingguan fleksibel 0.14.3, jadwal ST 0.14 ([STRENGTH-HIDUP.md](STRENGTH-HIDUP.md)), sinkron 0.12 ([SYNC.md](SYNC.md)) dan pipeline kartu PNG 1.1.0/1.3.0. Kalau ada yang bertentangan dengan PRD §3, PRD yang menang. Desain mengikuti [DESIGN-SYSTEM.md](DESIGN-SYSTEM.md).
> Sumber konsep: alur "Smart Training Plan" dan "Plan report" di Huawei Health (acuan pemilik, **hanya konsep**). Artwork, teks, nama fase, dan ikonnya tidak disalin.

## 1. Tujuan

Membuat program terasa **dipandu**: langkah demi langkah seperti wawancara dengan pelatih, bukan satu formulir panjang. Sesudahnya atlet selalu tahu program mana yang berjalan, bisa menjedanya tanpa kehilangan riwayat, dan punya rekap yang jelas untuk setiap program.

**Dianggap berhasil kalau:**
- Program baru bisa dibuat dari nol dalam 6 langkah tanpa membuka Setting, dan setiap angka yang diisi otomatis menyebut sumbernya.
- Di mana pun di aplikasi, paling banyak **satu** program aktif, juga setelah dua perangkat sinkron.
- Program yang dinonaktifkan tidak memengaruhi generator, Gita, Profil, kalender, atau "Kirim minggu ini", dan riwayatnya tetap utuh.
- Setiap program (aktif, selesai, diarsipkan) punya Laporan program dengan angka yang bisa ditelusuri ke data.
- Tidak ada aturan latihan baru dan tidak ada klaim yang tidak punya data.

## 2. Keputusan desain (2026-12-02)

| # | Keputusan | Alasan |
| --- | --- | --- |
| P1 | **Logika lama dipakai ulang.** Hari H & saran lama program (0.13.3 `lib/program/timeline.ts`), model mingguan fleksibel (0.14.3), prediksi VDOT (0.13.2 `lib/program/prediction.ts`), jadwal ST (0.14 `lib/program/st-phase.ts`), `buildProgram`. Wizard hanya mengumpulkan input dan menampilkan hasil. Aturan latihan baru hanya boleh masuk dengan sumber + test | Satu sumber kebenaran; wizard bukan mesin rencana kedua |
| P2 | **Tepat satu program aktif.** Status: `aktif`, `nonaktif` (dijeda), `selesai` (Hari H lewat atau diakhiri), `diarsipkan`. Mengaktifkan satu program menonaktifkan yang lain (dengan konfirmasi). Dijaga di modul murni **dan** di gabungan sinkron | Generator, Gita, dan kalender butuh satu rencana yang tidak ambigu |
| P3 | **Jujur, sengaja berbeda dari acuan:** (a) tanpa kurva "berlatih tanpa rencana" (tidak ada bukti untuk kurva itu); grafik ringkasan memakai angka rencana sendiri (km mingguan dan long run per fase). (b) Tanpa "kamu lebih cepat dari X% pelari" (satu pengguna, tidak ada data pembanding). (c) Cek target tetap informasi saja (0.13.3 G): perkiraan waktu sekarang dan selisihnya (poin VDOT dan %), **tanpa** vonis "terlalu rendah/tinggi" dan tanpa "target yang disarankan" hasil proyeksi peningkatan | PRD §3: saran tidak memaksa dan tidak berjanji |
| P4 | **Data pribadi minimal.** Langkah kondisi hanya menanyakan yang dipakai logika. Level kebugaran diisi dari data (km 4 minggu, long run terjauh 30 hari, perkiraan sekarang) dan bisa diubah. Tanpa field sensitif baru (tanpa jenis kelamin, tinggi, berat). Kalori hanya dari aktivitas intervals.icu bila ada; bila tidak, disembunyikan | Repo publik, data kesehatan; jangan kumpulkan yang tidak dipakai |
| P5 | **Catatan Gita berbasis aturan.** Teks rekap dirangkai dari templat dan angka data. Tanpa teks buatan AI | Bisa diuji, bisa dijelaskan, sama di setiap perangkat |
| P6 | Hari yang dipilih di wizard menjadi **hari disarankan** di model mingguan 0.14.3. Sesi tetap boleh dikerjakan di hari apa pun dalam minggunya; kepatuhan tidak berubah | Konsisten dengan D2 PROGRAM-HIDUP |
| P7 | Pilihan bawaan wizard menghasilkan program yang **identik** dengan program sebelum 1.4.0 (hari Sel/Kam/Jum/Min, ST Sen/Rab) | Program lama dan baseline test tidak bergeser |

## 3. Konsep & data

### Daftar program
Bagian `program` (perangkat & sinkron) berubah dari "satu program + arsip" menjadi daftar:

```ts
type ProgramStatus = "aktif" | "nonaktif" | "diarsipkan"; // "selesai" diturunkan, tidak disimpan

interface StoredProgram {
  id: string;                 // format 0.13.3: {jarak}-{Senin mulai}-{Hari H}
  status: ProgramStatus;
  event: {
    name: string;             // nama acara, maks 60 karakter
    race: RaceTarget;         // 5k | 10k | hm | fm; jarak custom memakai templat terdekat ke atas (§11 Q1)
    customKm?: number;        // 2–43, hanya bila jarak custom
    raceDate: string;         // Hari H, YYYY-MM-DD
    startTime?: string;       // HH:mm
    timeZone?: string;        // IANA, bawaan "Asia/Jakarta"
    location?: string;        // opsional, maks 60 karakter
  };
  goal: string;
  startDate: string;          // Senin minggu pertama
  activeFrom?: string;
  runsPerWeek: 3 | 4;
  days: DayPrefs;             // hari disarankan (§4.1 langkah 3)
  baseline: Baseline;         // kondisi saat dibuat, dibekukan (§4.1 langkah 2)
  riskAckAt?: string;
  completedBefore?: boolean;
  overrides: ProgramOverride[];
  weekNotesSeen?: string[];
  pauses: { from: string; to?: string }[];  // rentang nonaktif (WIB), untuk laporan
  endedAt?: string;           // diakhiri sebelum Hari H
  createdAt: string;
}

interface ProgramSection {
  programs: StoredProgram[];  // paling banyak 1 berstatus "aktif"
  activation?: { programId: string | null; at: string }; // keputusan aktif terakhir
}
```

- **`selesai`** = `raceDate < hari ini (WIB)` atau `endedAt` terisi. Program selesai tidak bisa diaktifkan lagi.
- **`DayPrefs`**: `run: Day[]`, `long: Day`, `strength: Day[]`, `start: "today" | "tomorrow" | YYYY-MM-DD`.
- **`Baseline`**: `weeklyKm4w`, `longest30dKm`, `prediction {sec, vdot, source, confidence}`, `completedBefore`, dan untuk tiap nilai `origin: "data" | "diubah"`. Dipakai laporan ("perubahan sejak awal program") dan tidak dihitung ulang.
- **Migrasi** (kerangka migrasi berversi 1.0, fixture baru): program aktif lama → `aktif`; setiap `ArchivedProgram` → `diarsipkan` (atau tampil `selesai` bila Hari H sudah lewat); `days` = bawaan P7; `baseline` dari `baseLongRunKm` yang dibekukan bila ada, sisanya kosong (laporan menulis `·`). Id, override, dan catatan minggu tidak berubah, jadi status sesi tidak bergeser.
- Batas penyimpanan: 1 aktif + paling banyak `MAX_ARCHIVED` (20) lainnya, seperti sekarang. Yang terlama di antara `diarsipkan`/`selesai` dibuang lebih dulu; `nonaktif` tidak pernah dibuang otomatis.
- **Draf wizard** disimpan per langkah di perangkat (`hybrid-athlete.program-draft`, tidak disinkron, dihapus setelah "Buat program" atau "Buang draf").
- **Zona waktu** hanya untuk tampilan jam start dan hitung mundur. Minggu program, kepatuhan, dan kalender tetap WIB lewat `lib/date.ts`.

## 4. Fitur

### 4.1 Wizard "Buat program" (Program › Buat program)

- Enam langkah, satu pertanyaan utama per layar. Label progres mono `LANGKAH n/6`. Tombol **Kembali** selalu ada (langkah 1: kembali ke Program, draf tetap). **Lanjut** aktif bila isian wajib di layar itu sah.
- Draf disimpan setiap pindah langkah. Membuka wizard dengan draf menawarkan "Lanjutkan draf" atau "Mulai baru".
- Wizard juga dipakai untuk "Duplikat dengan tanggal baru" dan "Susun ulang dari minggu ini" (§4.2): langkah terisi dari program sumber.

**Langkah 1 · Acara**
- Nama acara (teks, wajib), jarak (5K / 10K / HM / FM / custom 2–43 km; custom memakai rencana jarak standar terdekat ke atas dengan label "memakai rencana {jarak}", §11 Q1), Hari H (tanggal + jam start; zona bawaan WIB, bisa diganti), lokasi (opsional), target waktu (`TimePicker` yang sudah ada).
- Toggle **Jadikan program aktif** (bawaan menyala). Bila sudah ada program aktif, di bawahnya tertulis "Program {nama} akan dinonaktifkan" dan konfirmasi muncul saat "Buat program".
- Hari H yang sudah lewat ditolak dengan alasan.

**Langkah 2 · Kondisi saat ini**
- Diisi dari data, masing-masing bisa diubah dengan penanda `DARI DATA` / `DIUBAH`:
  - km rata-rata 4 minggu terakhir (sumber yang sama dengan kesiapan 0.13.3 D);
  - long run terjauh 30 hari;
  - perkiraan waktu sekarang untuk jarak ini, dengan sumber (hasil lomba tanggal X / lari utuh tanggal X) dan keyakinan (0.13.2);
  - "Pernah menyelesaikan jarak ini" (toggle 0.13.3 A).
- Tanpa data (Demo kosong atau belum terhubung): nilai `·` dengan ajakan mengisi sendiri; langkah tetap bisa dilewati, logika memakai bawaan seperti sekarang.
- Nilai yang diubah dipakai seluruh wizard (band Hari H, penilaian, ringkasan) dan dibekukan di `baseline`.

**Langkah 3 · Preferensi latihan** (empat layar, `3a` sampai `3d` di bawah label `LANGKAH 3/6`)
- **a. Hari lari** (pilih beberapa). Minimum 3 hari untuk semua jarak, karena `buildProgram` hanya mendukung 3 atau 4 lari per minggu (quality, easy, long, dan recovery bila 4). Teks alasan: "Minimal 3 hari: satu sesi kualitas, satu easy, satu long run." Memilih ≥ 4 hari → `runsPerWeek = 4`; hari ke-5 dan seterusnya hanya hari cadangan (tidak menambah sesi, P1).
- **b. Hari long run** (pilih satu, hanya dari hari lari).
- **c. Hari strength** (opsional, pilih beberapa). Peringatan lunak bila jatuh sehari sebelum long run atau sehari sebelum hari kualitas (aturan jadwal ST yang sudah ada, [TRAINING-LOGIC](TRAINING-LOGIC.md)); tidak memblokir.
- **d. Mulai latihan**: Hari ini / Besok / Tanggal lain. Mengisi `startDate` (Senin minggu itu) dan `activeFrom`, sama seperti program yang dimulai di tengah minggu sekarang.
- **Penempatan sesi** (modul murni baru `lib/program/day-prefs.ts`, bukan aturan latihan baru): long run di hari long run; quality di hari lari yang paling jauh dari long run dan tidak bersebelahan dengannya (≥ 48 jam, aturan lama); easy di hari lari tersisa yang tidak tepat sebelum long run bila ada; recovery (4 lari) di hari lari tersisa, utamakan sehari sesudah long run. ST: Lower dan Upper di hari strength yang dipilih menurut urutan jadwal 0.14; tanpa hari strength → bawaan Sen/Rab. Pilihan bawaan menghasilkan Sel/Kam/Jum/Min (P7). Bila penempatan terpaksa melanggar jarak 48 jam, tampil peringatan lunak dengan hari yang bermasalah.

**Langkah 4 · Target**
- Pemilih Hari H 0.13.3 (kalender bulan dengan warna band) memakai kondisi dari langkah 2: band, alasan, tanggal paling awal, checklist kesiapan (D), peringatan jarak antar lomba (E).
- Target vs perkiraan sekarang (P3c): "Target 1:55:00 butuh VDOT 41,2. Perkiraan sekarang 2:03:10 (VDOT 38,4, keyakinan sedang). Selisih 2,8 poin (7%). 14 minggu tersedia." Tanpa label realistis/tidak.
- Band merah: centang **Saya mengerti risikonya** wajib sebelum Lanjut. Band "tidak bisa disusun": Lanjut nonaktif, tanggal paling awal ditandai.

**Langkah 5 · Penilaian**
Penilaian berbasis aturan yang **sudah ada**, tanpa ambang baru. Tiap baris: kemampuan, angka, dan satu kalimat alasan.
- **Daya tahan**: tampil bila minimum dari data long run (0.13.3 B) lebih besar dari minimum tabel, atau long run terjauh di bawah long run awal program. "Long run terjauhmu 8 km; long run puncak rencana 18 km."
- **Volume easy**: tampil bila checklist kesiapan (D) tidak terpenuhi. "Rata-rata 4 minggu 18 km; acuan HM ≥ 25 km."
- **Kualitas/kecepatan**: tampil bila VDOT target > VDOT sekarang (G), dengan selisih poin dan %.
- Urutan: yang memicu peringatan lebih dulu, lalu menurut selisih relatif. Bila tidak ada yang tampil: "Kondisimu sudah sesuai titik awal program ini."
- **Sesi yang ditekankan**: dihitung dari rencana yang akan dibuat (menit per jenis: long, quality, easy, ST), tiga teratas dengan satu kalimat dari teks fase yang sudah ada. Tanpa gambar dari acuan.

**Langkah 6 · Ringkasan rencana**
- Fase dengan jumlah minggu: pre-Base (bila ada), Base, Build, Peak, Taper (nama fase app, `PHASE_LABEL`).
- Grafik SVG sendiri: bar km rencana per minggu dan titik/garis long run per minggu, diwarnai per fase (warna data intensitas, bukan oranye; oranye hanya untuk yang sudah selesai). Garis "Hari H" di akhir. Tanpa kurva pembanding (P3a). "Lihat tabel" berisi minggu, fase, km, long run.
- Carousel fase (komponen carousel Wellness): apa fase itu dan contoh minggu tipikal dari rencana itu sendiri.
- Pratinjau 2 minggu pertama (daftar sesi dengan hari disarankan).
- Tombol utama **Buat program**. Sesudahnya: halaman Program menampilkan program aktif dengan penilaian, grafik satu siklus penuh dengan penanda `KAMU DI SINI`, minggu ini ("Sesi minggu ini" 0.14.3), dan daftar minggu.

### 4.2 Aktif / nonaktif

**Daftar program** di Program (di bawah program aktif): kelompok **Aktif** (maks 1), **Nonaktif**, **Selesai & arsip**. Tiap baris: nama acara, jarak, Hari H, status, kelengkapan % (§4.3). Ketuk → Laporan program.

**Nonaktifkan**
- Konfirmasi: "Program dijeda. Riwayat dan kepatuhan tetap tersimpan. Generator, saran Gita, ringkasan Profil, penanda rencana di kalender, dan Kirim minggu ini berjalan seperti tanpa program."
- Rentang jeda dicatat di `pauses`. Bila ada sesi yang sudah dikirim ke kalender intervals.icu, tawarkan hapus sesi mendatang (perilaku yang sama dengan "program diganti" 0.17).

**Aktifkan**
- Hanya satu. Bila ada program aktif lain: "Aktifkan {A}? {B} akan dinonaktifkan."
- Program yang dijeda dan diaktifkan lagi **sebelum Hari H** lanjut dari minggu berjalan. Minggu yang terlewat tetap `belum` (tidak ada yang dibawa ke minggu berikutnya, D5).
- Opsi **Susun ulang dari minggu ini**: program lama `diarsipkan`, wizard terbuka dengan pengaturan yang sama dan mulai minggu ini (mekanisme 0.13.3 I).
- Setelah Hari H: tidak bisa diaktifkan; tawarkan **Duplikat dengan tanggal baru** (wizard terisi, langkah 1 terbuka).

**Akhiri program** (aksi di laporan): `endedAt` = hari ini, status tampil `selesai`. **Arsipkan** memindahkan program nonaktif/selesai ke arsip. Hapus permanen tidak termasuk cakupan.

**Sinkron**
- Daftar program digabung **per id** (pengaturan program: aturan dirty yang ada; override per `sessionId`; `pauses` union per `from`).
- Program aktif: bila dua perangkat mengaktifkan program berbeda, **aktivasi yang tersimpan belakangan di server menang** (urutan `rev` server, bukan jam perangkat, sesuai [SYNC.md](SYNC.md)). Perangkat yang kalah menerima program lain sebagai `nonaktif` dan menampilkan catatan kecil: "{B} dinonaktifkan karena {A} diaktifkan di perangkat lain."
- Invarian "≤ 1 aktif" diperiksa setelah setiap gabungan; bila rusak (data lama/manual), yang bukan `activation.programId` menjadi `nonaktif`.

### 4.3 Laporan program

Untuk program aktif (langsung) dan program selesai/diarsipkan (dibekukan pada `endedAt` atau Hari H).

- **Header**: nama acara, jarak, rentang tanggal (mulai sampai Hari H), status.
- **Catatan Gita** (P5): 2 sampai 4 kalimat dari templat, hanya yang datanya ada. Contoh: "Minggu ke-6 dari 14. Kelengkapan 78%. Sesi paling konsisten: long run (6/6); paling sering tertinggal: easy (3/6). Long run terjauh 16 km, rencana minggu ini 14 km. Perkiraan HM turun 3:20 sejak awal program."
- **Kelengkapan program**: % dengan bar.
  - Rumus bawaan: pembilang = terpenuhi × 1 + sebagian × 0,5; penyebut = sesi rencana di minggu yang sudah lewat + sesi yang sudah dikerjakan di minggu berjalan. `dilewati` ikut penyebut.
  - Minggu selama nonaktif (`pauses`) **tidak** masuk penyebut dan tampil sebagai `JEDA` di bar mingguan (lihat §11 Q3).
  - Di bawah bar: rincian terpenuhi / sebagian / belum / dilewati, supaya angka bisa ditelusuri.
- **Total selama program**: km lari, durasi lari, sesi ST dan durasinya, kalori (hanya bila intervals.icu menyediakannya untuk aktivitas itu; selain itu baris disembunyikan).
- **Bar per minggu** `x/y` (sesi terpenuhi / rencana), bisa digeser untuk program panjang, minggu berjalan ditandai. Warna mengikuti model 0.14.3: terpenuhi oranye, sebagian oranye redup, belum netral, tanpa merah dan tanpa streak.
- **Perkiraan waktu**: target vs perkiraan sekarang (sumber & keyakinan) dan perubahan sejak awal (`baseline.prediction`). Tanpa baseline: perubahan ditulis `·`.
- **Opsional**: ekspor rekap sebagai PNG transparan, pipeline dan gaya yang sama dengan kartu mingguan (`lib/share-card.ts`, story/feed, tinta terang/gelap, EN/ID, tanpa nama dan alamat deploy).

## 5. Tampilan

- Ikuti DESIGN-SYSTEM: satu Display per layar (langkah wizard: judul langkah, bukan angka), StatRow untuk angka, label mono, tanpa em dash/en dash di teks UI dan tanpa tanda seru.
- Wizard layar penuh di mobile dengan tombol Kembali/Lanjut menempel di bawah (safe area), progres `LANGKAH n/6` di atas. Pilihan hari = chip toggle ≥ 44px dengan `aria-pressed`; pilihan tunggal memakai radio group.
- Rencana = warna intensitas, selesai = oranye, termasuk grafik ringkasan dan laporan. Penanda `DARI DATA` / `DIUBAH` berupa label mono kecil, tidak hanya warna.
- Grafik memakai SVG sendiri dengan "Lihat tabel"; reduced motion dihormati (carousel tanpa animasi otomatis).
- Teks ID/EN lewat dict `lib/i18n/messages/` (ikut `i18n-keys.test`).

## 6. Arsitektur

| Modul | Tanggung jawab | Berjalan di |
| --- | --- | --- |
| `lib/program/library.ts` (baru) | Daftar program: status turunan (`selesai`), aktifkan/nonaktifkan/akhiri/arsipkan dengan invarian ≤ 1 aktif, `pauses`, batas simpan, migrasi dari `ProgramSettings` lama | Server & client |
| `lib/program/day-prefs.ts` (baru) | Validasi hari (minimum 3, long run di hari lari), penempatan sesi ke hari disarankan, peringatan ST & jarak 48 jam; bawaan = jadwal lama | Server & client |
| `lib/program/assessment.ts` (baru) | Penilaian langkah 5 dari timeline, kesiapan, prediksi, dan rencana | Server & client |
| `lib/program/report.ts` (baru) | Kelengkapan, total, bar mingguan, perubahan perkiraan, Catatan Gita berbasis templat | Server & client |
| `lib/program/wizard.ts` (baru) | Model draf per langkah, validasi tiap langkah, pembentukan `ProgramInput` | Client |
| `lib/program.ts` | `buildProgram` menerima hari disarankan (opsional; tanpa itu jadwal lama) | Server & client |
| `lib/program/settings.ts`, `lib/sync/merge.ts` | Bentuk bagian `program` baru, gabungan per id, aturan aktivasi `rev` | Server & client |
| `lib/intervals/normalize.ts` | Kalori aktivitas bila field tersedia di API (periksa; jangan menebak) | Server |
| `components/program/wizard/*`, `ProgramList`, `ProgramReport` | UI wizard, daftar, laporan | Client |

Semua modul baru murni (tanpa I/O, tanggal dari parameter, WIB lewat `lib/date.ts`).

## 7. Test

- `program-library.test.ts`: aktifkan menonaktifkan yang lain; ≤ 1 aktif setelah setiap operasi; `selesai` dari Hari H dan `endedAt`; selesai tidak bisa diaktifkan; jeda dan lanjut tanpa membawa sesi; batas simpan tidak membuang `nonaktif`; migrasi program lama + arsip tanpa perubahan id/override.
- `day-prefs.test.ts`: pilihan bawaan = jadwal lama (hash `program-baseline` tetap); minimum 3; long run hanya dari hari lari; quality tidak bersebelahan dengan long run; 4 lari → recovery; ST sebelum long run/quality → peringatan; data tidak sah ditolak.
- `assessment.test.ts`: tiap baris hanya tampil bila aturan lama terpicu; tanpa data; urutan; sesi ditekankan dari rencana.
- `program-report.test.ts`: rumus kelengkapan (sebagian 0,5, dilewati di penyebut, minggu jeda keluar), minggu berjalan, total, kalori disembunyikan bila tidak ada, Catatan Gita hanya dari data yang ada (EN & ID), perubahan perkiraan tanpa baseline.
- `wizard.test.ts`: validasi tiap langkah, draf dipulihkan, duplikat & susun ulang terisi dari sumber.
- `sync.test.ts` (tambahan): dua aktivasi berbeda → yang `rev`-nya belakangan menang; gabungan per id; invarian dipulihkan dari data rusak.
- `migrations` (tambahan): fixture versi baru dari bentuk 1.3.
- E2E: wizard 6 langkah sampai program aktif (Demo Mode), nonaktifkan → Profil tanpa ringkasan program, aktifkan program lain dengan konfirmasi, laporan program dengan "Lihat tabel", axe di setiap langkah.

## 8. Rencana rilis

| Versi | Isi |
| --- | --- |
| **1.4.0** ✅ | Daftar program dengan satu program aktif, nonaktif/aktif/akhiri/arsip, migrasi & sinkron; wizard 6 langkah termasuk jarak custom (Q1); Laporan program dengan rumus kelengkapan bawaan (Q3); hari disarankan dari wizard; ekspor PNG rekap (semula opsional 1.4.x, ikut 1.4.0) |

## 9. Di luar cakupan

- Perbandingan dengan pengguna lain, peringkat, persentil.
- Teks umpan balik buatan AI.
- Konten berbayar atau terkunci.
- Aturan latihan baru (fase, volume, intensitas) dan "target yang disarankan".
- Field pribadi baru (jenis kelamin, tinggi, berat).
- Hapus permanen program.

## 10. Perubahan dokumen

- **PRD:** §4.5 baris ⬜ 1.4.0 berubah status saat rilis; §7 catatan rilis; header & §8 per rilis.
- **TRAINING-LOGIC:** penempatan hari disarankan (§4.1 langkah 3) dan rumus kelengkapan laporan.
- **ARCHITECTURE:** modul baru `lib/program/*`, bentuk bagian sinkron `program`.
- **SYNC:** aturan aktivasi program (`rev` server menang).
- **GUIDE:** "Membuat program", "Menjeda program", "Laporan program"; screenshot dari Demo Mode.
- **README & CHANGELOG** per rilis.

## 11. Pertanyaan terbuka

> 2026-12-03: Q1 dan Q3 **disetujui pemilik** sesuai usulan. Q2 dan Q4 tetap catatan implementasi.

| # | Pertanyaan | Usulan / keputusan |
| --- | --- | --- |
| Q1 | Jarak custom 2–43 km butuh templat fase, long run puncak, dan taper. Tabel 0.13.3 hanya untuk 5K/10K/HM/FM | Pakai templat jarak standar terdekat **ke atas** (≤ 5 → 5K, ≤ 10 → 10K, ≤ 21,1 → HM, lainnya FM), prediksi dengan invers VDOT untuk jarak sebenarnya, dan label "memakai rencana {jarak standar}". Pemetaan, bukan aturan baru. **Disetujui 2026-12-03**, masuk 1.4.0. Test: batas 5 / 10 / 21,1 km, 2 dan 43 km, prediksi memakai jarak sebenarnya |
| Q2 | Kalori: field aktivitas intervals.icu perlu dipastikan dari API (jangan menebak) | Bila tidak tersedia atau kosong untuk sebagian besar aktivitas, baris kalori tidak dibuat |
| Q3 | Kelengkapan: minggu nonaktif dan sesi `dilewati` | Bawaan seperti §4.3. Alternatif A: `dilewati` keluar dari penyebut, sama dengan tren kepatuhan Insight (0.15.1). Alternatif B: bobot menit (long run lebih berat dari easy). Rekomendasi: bawaan + rincian dilewati di bawah bar, karena paling mudah dijelaskan. **Disetujui 2026-12-03:** rumus bawaan, minggu jeda keluar dari penyebut, rincian dilewati di bawah bar |
| Q4 | Jam start & zona waktu acara di luar WIB | Hanya untuk tampilan dan hitung mundur; minggu program tetap WIB |

## 12. Catatan implementasi (2026-12-03)

**Dibuat dan dirilis di 1.4.0:**

| Bagian | Kode |
| --- | --- |
| Status & satu program aktif (P2): `aktif`, `nonaktif`, `selesai` (turunan: Hari H lewat atau `endedAt`), `diarsipkan`; aktifkan = tukar dengan program utama, jeda dicatat di `pauses` | `lib/program/status.ts` |
| Hari disarankan (P6, P7): pemetaan setelah `buildProgram`, bawaan identik dengan jadwal lama | `lib/program/day-prefs.ts` |
| Wizard: langkah, validasi, draf berversi di `hybrid-athlete.program-draft`, jarak custom (Q1) | `lib/program/wizard.ts`, `wizard-view.ts` |
| Penilaian langkah 5 dari aturan lama | `lib/program/assessment.ts` |
| Program nonaktif = tanpa program di Profil, Gita, generator, kalender, Insight, "Kirim minggu ini"; riwayat tampil sampai tanggal jeda | `lib/program/consumer.ts`, `use-program-plan.ts`, `use-active-program.ts` |
| Sinkron: `others` per id, akar yang kalah dipindah ke `others` sebagai nonaktif, notice di perangkat yang kalah | `lib/sync/merge.ts`, `lib/sync/client.ts` ([SYNC.md](SYNC.md)) |
| Skema data v2 (`status` + `days`), ekspor tetap v7 | `lib/migrations/schema.ts` |
| UI: `/program/baru` layar penuh tanpa tab, grafik ringkasan SVG sendiri dengan "Lihat tabel", daftar program dengan aksi & konfirmasi | `app/program/baru/`, `components/program/wizard/`, `PlanOverviewChart.tsx`, `ProgramList.tsx` |
| Kalori aktivitas dari `calories` intervals.icu (Q2), disimpan bila > 0; tampil di total Laporan program | `lib/intervals/normalize.ts` |
| Laporan program (§4.3): kelengkapan, total, `x/y` per minggu, perkiraan, Catatan Gita (aturan di [TRAINING-LOGIC](TRAINING-LOGIC.md#laporan-program-140)) | `lib/program/report.ts`, `recap.ts`, `app/program/laporan/`, `components/program/report/` |
| Rekap dibekukan `recap` v1 untuk program selesai/diarsipkan dengan data lengkap, ikut sinkron lewat `others` | `lib/program/recap.ts`, `settings.ts` (`mergeOthers`) |
| Ekspor PNG rekap (story/feed, tinta terang/gelap, EN/ID, nama acara opsional) | `lib/program/recap-card.ts`, `lib/share-card.ts`, `ShareProgram.tsx` |

**Keputusan implementasi:**
- Program utama tetap di akar `hybrid-athlete.program`; program lain di `others`. Parser, sinkron per bagian, dan ekspor v7 lama tetap berlaku. Arsip 0.13.3 (`archived`) tampil sebagai diarsipkan dan hanya bisa diduplikat.
- TargetForm di halaman Program kini hanya mengubah target waktu program aktif. Mengganti jarak, Hari H, atau hari memakai "Susun ulang" (wizard dengan isian program itu; program lama diarsipkan saat program baru dibuat).
- Long run awal program yang dibuat lewat wizard memakai kondisi yang dibekukan di `baseline` saat dibuat, supaya penilaian wizard dan halaman Program sama.
- Laporan program yang status tersimpannya bukan aktif berhenti di awal jeda terakhir (atau tanggal mulai bila tidak pernah aktif). Riwayat di konsumen (`historyCutoff`) memakai aturan yang sama, jadi program yang tidak pernah diaktifkan tidak menghitung sesi "belum" setelah Hari H-nya lewat.
- Rekap hanya dibekukan bila data yang diambil mencakup tanggal mulai program (`canFreeze`). Program yang lebih tua dari 200 hari tanpa rekap menampilkan minggu `Tanpa data` dan tidak dibekukan.
- Perubahan perkiraan kurang dari 1% ditulis "relatif sama" (ambang tampilan).

**Belum dibuat / batasan:**
- Kelengkapan % di baris daftar program (§4.2): laporan tersedia lewat aksi, angka belum di baris.
- Tombol "Akhiri program" sebelum Hari H (§4.2): fungsi murni `endProgram` sudah ada, belum ada tombol di laporan. Nonaktifkan lalu Arsipkan memberi hasil yang mirip.
- Carousel fase di ringkasan; fase tampil sebagai daftar dan pita grafik.
- Teks catatan ST di kartu program masih menyebut Senin/Rabu walau hari ST dipilih lain (sesinya sudah pindah).
- Program jarak custom: sesi lomba memakai label dan km templat jarak standar; perkiraan dan target memakai jarak sebenarnya.
- Teks tur halaman Program (`lib/tour.ts`) belum menyebut wizard.
- Dokumen GUIDE dan README menyusul saat rilis.
