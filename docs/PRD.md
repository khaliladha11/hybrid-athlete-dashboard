# PRD — Hybrid Athlete Dashboard

> Dokumen hidup: status produk, fitur yang sudah & belum ada, keterbatasan, dan roadmap.
> Perbarui setiap rilis (lihat [§9 Cara memperbarui dokumen ini](#9-cara-memperbarui-dokumen-ini)).

| | |
| --- | --- |
| **Versi saat ini** | 1.6.0 (2026-12-04) · Layout desktop untuk semua halaman |
| **Status** | Dipakai harian oleh pemilik (single user), live di Vercel |
| **Deploy** | Vercel milik pemilik, dilindungi Deployment Protection (alamat sengaja tidak dicantumkan karena berisi data kesehatan) |
| **Repo** | https://github.com/khaliladha11/hybrid-athlete-dashboard |
| **Kualitas** | 106 file test, 1190 unit test lolos · 88 test e2e Playwright utama + 138 uji responsif (project responsive) · build produksi lolos · CI GitHub Actions di setiap push & PR (actionlint, unit, audit, bundle, e2e, Lighthouse) |
| **Dokumen terkait** | [README](../README.md) · [Panduan](GUIDE.md) · [Keterbatasan](LIMITATIONS.md) · [Dasar ilmiah](REFERENCES.md) · [Kredit](CREDITS.md) · [CHANGELOG](../CHANGELOG.md) · [TRAINING-LOGIC](TRAINING-LOGIC.md) · [ARCHITECTURE](ARCHITECTURE.md) · [DESIGN-SYSTEM](DESIGN-SYSTEM.md) · [Logo](brand/LOGO.md) · [ONBOARDING](ONBOARDING.md) · [SYNC](SYNC.md) · [Spesifikasi 0.13: PROGRAM-HIDUP](PROGRAM-HIDUP.md) · [Spesifikasi 1.4: PROGRAM-SETUP](PROGRAM-SETUP.md) · [STRENGTH-HIDUP](STRENGTH-HIDUP.md) · [Spesifikasi 0.15: INSIGHT](INSIGHT.md) · [Rencana 0.16 sampai 1.0: RELEASE-1.0](RELEASE-1.0.md) · [Audit media gerakan](movement-media-audit.md) · [Usulan gerakan 0.9](movement-library-proposal.md) · [NOTICE](../NOTICE.md) |

**Legenda status:** ✅ Selesai · 🟡 Sebagian / ada keterbatasan · ⬜ Belum dibuat · 💡 Ide. Sejak 1.0.0 semua butir ⬜ adalah kandidat **Setelah 1.0** (§7) dan tidak masuk sebelum feature freeze dibuka.

---

## Daftar isi

1. [Ringkasan produk](#1-ringkasan-produk)
2. [Latar belakang & masalah](#2-latar-belakang--masalah)
3. [Aturan yang tidak boleh dilanggar](#3-aturan-yang-tidak-boleh-dilanggar)
4. [Status fitur per modul](#4-status-fitur-per-modul)
5. [Persyaratan non-fungsional](#5-persyaratan-non-fungsional)
6. [Keterbatasan & utang teknis](#6-keterbatasan--utang-teknis)
7. [Roadmap & saran pengembangan](#7-roadmap--saran-pengembangan)
8. [Riwayat rilis singkat](#8-riwayat-rilis-singkat)
9. [Cara memperbarui dokumen ini](#9-cara-memperbarui-dokumen-ini)

---

## 1. Ringkasan produk

**Hybrid Athlete Dashboard** adalah pelatih pribadi berbentuk PWA untuk atlet yang menggabungkan **lari 10K–21K** dan **strength training di rumah**. Aplikasi membaca data latihan & wellness dari intervals.icu, lalu:

- menyusun **workout lari dan ST hari ini** yang aman untuk kondisi cedera atlet,
- memberi **saran harian** berdasarkan kesiapan tubuh dan beban 7 hari terakhir,
- menyusun **program menuju lomba** (5K, 10K, HM, FM),
- mencatat sesi ST dan **menaikkan beban secara otomatis**,
- menampilkan **detail tiap aktivitas**: split per km, interval, HR & cadence, tanpa duplikat dari sumber kedua,
- menampilkan **teknik setiap gerakan**: gambar posisi awal & akhir, cue, otot yang dilatih, dan catatan sesuai kondisi atlet.

**Model pemakaian:** satu deploy per orang. Setiap pengguna fork repo, deploy ke Vercel miliknya sendiri dengan API key intervals.icu miliknya, lalu menyiapkan profil lewat **onboarding** di dalam aplikasi (rencana 0.11, [ONBOARDING.md](ONBOARDING.md)). Tanpa akun, login, atau database; pemilik repo tidak menerima data siapa pun.

**Visi jangka panjang:** satu aplikasi yang menjawab "hari ini latihan apa, seberapa berat, dan apakah aku di jalur yang benar menuju target?" tanpa harus membuka banyak aplikasi.

## 2. Latar belakang & masalah

### Background

Saya lari 10K–21K dan latihan strength di rumah. Datanya udah rapi di jam dan intervals.icu, tapi tiap mau latihan pertanyaannya selalu sama: **hari ini ngapain?** Lari atau ST? Easy atau interval? Kemarin udah berat belum? Biasanya saya buka beberapa aplikasi, cek program dari internet, lalu nebak. Hasilnya nggak konsisten. Kadang kebanyakan sesi berat, kadang skip karena kelamaan mikir.

Dari sisi developer, ini bukan masalah kurang data. Ini masalah keputusan. Datanya ada, aturannya sebenarnya juga udah jelas (80/20, kenaikan km yang aman, prehab buat shin splints, beban sesuai alat), cuma kesebar di kepala dan di catatan. Jadi aturan-aturan itu saya pindahin ke kode yang bisa dites, biar tiap pagi tinggal buka aplikasi.

### Problem statement

> Setiap hari saya butuh jawaban cepat untuk **"hari ini latihan apa, dan seberapa berat?"** yang ngitung kondisi badan hari itu, beban 7 hari terakhir, riwayat cedera, dan alat yang ada. Tanpa itu, keputusan latihan jadi tebakan: gampang kebanyakan sesi berat, gampang skip, dan gampang bikin cedera lama kambuh.

Dianggap berhasil kalau:

- Buka aplikasi, dapat satu workout yang siap dikerjakan dalam beberapa ketukan, tanpa buka aplikasi lain.
- Workout selalu lolos aturan wajib di §3, jadi tetap aman walaupun lagi males mikir.
- Saran nggak maksa. Kalau saya mau pilih yang lain, ya bebas.

### Pengguna & masalah turunan

**Pengguna utama:** saya sendiri (pemilik), 23 tahun, pekerja kantoran, hybrid athlete dengan target Sub-30 5K, Sub-1h 10K, Sub-3h HM. Orang lain bisa memasang dengan profil dan datanya sendiri: deploy lewat tutorial README, lalu profil disiapkan lewat onboarding di dalam aplikasi (rencana 0.11), bukan dengan mengedit JSON.

| Masalah | Jawaban di aplikasi |
| --- | --- |
| Bingung hari ini mau latihan apa dan seberapa berat | Generator lari & ST plus saran hari ini dari readiness dan beban 7 hari terakhir; satu tap untuk menerapkan saran |
| Program generik tidak memperhitungkan anterior pelvic tilt, shin splints, dan overpronation | Aturan cedera dikodekan sebagai modul TypeScript yang diuji (Spine-Friendly, prehab wajib, stabilitas panggul, target cadence) |
| Alat terbatas (dumbbell modular, band, pull-up bar) | Generator hanya memakai gerakan yang bisa dilakukan dengan alat yang ada, dan beban yang bisa dirakit dari plat |
| Kondisi tubuh berubah (cedera baru, sembuh) | Kondisi diaktifkan/nonaktifkan di Setting dari katalog berbasis riset |
| Bingung menyeimbangkan lari dan ST | Aturan concurrent training dan saran harian |
| Mudah terlalu semangat (km naik drastis, terlalu banyak sesi berat) | Peringatan 80/20 dan kenaikan km > 30% |
| Latihan monoton | Periodisasi blok 4 minggu, rotasi pola, tombol "Variasi lain", 56 gerakan di library |
| Ragu tekniknya benar saat latihan sendiri di rumah | Thumbnail + detail gerakan: gambar awal/akhir, cue teknik, otot, catatan kondisi aktif |
| Data tersebar (jam, intervals.icu, catatan) | Ringkasan, kalender, dan wellness dalam satu layar |
| Jam tersambung ke Strava & intervals.icu sekaligus, aktivitas tercatat dobel | Rekaman ganda dibuang otomatis; yang disimpan yang datanya paling lengkap |

## 3. Aturan yang tidak boleh dilanggar

Aturan ini berlaku untuk setiap fitur baru. Semuanya sudah diuji otomatis.

**Keamanan & privasi**
- API key intervals.icu **hanya dibaca di server** (`server-only`), tidak pernah sampai ke browser. `.env*` ada di `.gitignore`.
- Error ditampilkan sebagai pesan singkat, **tanpa stack trace atau API key**.
- Aplikasi tetap jalan penuh tanpa API key (**Demo Mode**).

**Latihan — aturan umum (selalu berlaku, tidak bisa dimatikan)**
- ST hanya memakai gerakan dari movement library yang dipilih di Setting.
- **RPE ≤ 7** untuk semua set.
- Beban tidak melebihi **batas alat** (beban terberat yang bisa dirakit dari alat di Setting) dan **batas keamanan** gerakan bila kondisi terkait aktif. Rentang beban di library adalah titik awal. Perilaku ini aktif setelah pengguna menyetujui pemberitahuan perubahan, dan bisa dikembalikan ke rentang library di Setting. · keputusan 2026-10-26
- Bila alat sudah diisi, beban yang diresepkan selalu bisa dirakit dari alat yang dimiliki.
- Upper Pull diawali progresi pull-up (Dead Hang → Negative) selama gerakannya tersedia.
- Long run program naik ≤ 10% dan ≤ 2 km per minggu; peringatan kenaikan km > 30%; distribusi 80/20.
- Saran **tidak memblokir**: atlet tetap bebas memilih.

**Latihan — aturan kondisi (ikut toggle di Setting)** · keputusan 2026-10-11
- Spine-Friendly Protocol, prehab shin, stabilitas panggul, cue cadence/rel kereta, dan larangan gerakan tertentu **hanya berlaku bila kondisi terkait aktif**.
- Kondisi hanya dari **katalog** dengan sumber kredibel (guideline, consensus, studi). Kondisi baru di katalog wajib menyertakan sumber dan test.
- Kondisi teks bebas hanya menjadi catatan; tidak pernah mengubah generator.
- Kondisi tidak pernah menambah gerakan di luar library; hanya mewajibkan, melarang, atau memberi catatan.

**Onboarding & deploy pribadi** · keputusan 2026-10-22
- Satu deploy per orang; tanpa akun atau login. Database hanya opsional dan milik pengguna sendiri (lihat aturan 0.12 di bawah).
- Profil di repo selalu netral; data pribadi siapa pun tidak di-commit.
- Disclaimer kesehatan wajib disetujui sebelum aplikasi dipakai; versi naik → tampil ulang.
- Pemilihan kondisi wajib eksplisit ("Tidak ada" adalah pilihan, bukan default).
- Status koneksi intervals.icu dicek di server; browser hanya menerima status.
- Pengguna lama tidak dipaksa mengulang onboarding dan tidak kehilangan data.

**Sandi aplikasi & sinkron** · keputusan 2026-10-23, berlaku sejak 0.12 ([SYNC.md](SYNC.md)); diuji di `auth*.test.ts` dan `sync-*.test.ts`
- Sandi aplikasi lewat env var `APP_PASSCODE` (≥ 8 karakter) dan `SESSION_SECRET` (≥ 32 byte). Tanpa `APP_PASSCODE`, aplikasi berperilaku seperti 0.11.
- Sandi dibandingkan waktu-konstan, tidak pernah disimpan di `localStorage` dan tidak pernah dikirim balik ke browser. Sesi berupa cookie `httpOnly`, `Secure`, `SameSite=Lax`, ditandatangani HMAC; mengganti sandi membatalkan semua sesi. Percobaan gagal dibatasi (5 per 15 menit per IP).
- **Database hanya diakses server** (`server-only`), sama seperti API key intervals.icu. Browser hanya menerima data miliknya dan status berupa boolean, tidak pernah URL atau token database.
- **Sinkron opsional.** Tanpa env var database, aplikasi berjalan lokal saja. Sinkron mewajibkan sandi aplikasi.
- **Tanpa database bersama.** Setiap orang memasang database di akun Vercel-nya sendiri; pemilik repo tidak menerima data siapa pun.
- Gagal kirim tidak pernah membuang data lokal; perubahan ditandai "belum terkirim" dan dicoba lagi.

**Movement library & media** · keputusan 2026-10-12
- Gambar gerakan **hanya dari sumber berlisensi bebas** (saat ini [free-exercise-db](https://github.com/yuhonas/free-exercise-db), Unlicense), disimpan lokal di `public/movements/` (tanpa hotlink). Tidak memakai gambar buatan AI atau sumber yang lisensinya tidak mengizinkan (mis. openGym, Gym Visual).
- Gambar yang berbeda dari versi kita (🟡) hanya dipakai bila disetujui pemilik, dan selalu diberi catatan perbedaan. Tanpa padanan → "Gambar belum tersedia".
- Gerakan baru wajib punya: META (rep/tahan, cue), pemetaan alat, rentang beban yang bisa dirakit, entri media (gambar atau `null` eksplisit), dan lolos `scripts/audit-movement-media.mjs` serta seluruh test generator.
- Menambah gerakan multi-joint **tidak boleh mengubah ★ blok yang sedang berjalan**; ★ baru berlaku mulai blok berikutnya.

## 4. Status fitur per modul

### 4.1 Profil & data intervals.icu

| Fitur | Status | Catatan |
| --- | --- | --- |
| Header profil (nama, usia, gaya hidup, fokus) | ✅ | Dari profil di perangkat sejak 0.11.0 (dulu dari JSON). Tanpa avatar inisial sejak 0.10.1 |
| Target lomba | ✅ | Kondisi, zona, alat & movement library pindah ke Setting (0.8) |
| Wellness hari ini (HRV, resting HR, tidur, CTL/ATL/Form) | ✅ | Status ✓ data hari ini / ✕ data lama. Sejak 0.14.3 sinyal yang tidak dikirim jam dalam 14 hari tidak ditampilkan. Sejak 1.1.0 teks info di bawah angka (metrik kosong, dasar kesiapan, ambang) jadi carousel kartu kecil (scroll-snap, tombol ‹ ›, "1 dari 4"). **HRV:** jam pemilik (integrasi Huawei) tidak mengirim HRV ke intervals.icu, jadi HRV tidak tampil; mapping field `hrv`/`hrvSDNN` sudah benar (§6 #14) |
| Ringkasan 7 hari (km, pace, HR, long run, load, sesi) | ✅ | Plus distribusi 80/20 & tren km. Sejak 1.1.0 di Tren bagian "Minggu ini" (`/insight#minggu-ini`), bersama beban ST 7 hari dan Week Ledger |
| Kartu "Minggu ini · lari" di Profil | ✅ | 1.1.0 · `lib/week-run-card.ts`: total km minggu kalender WIB (mentah, 2 desimal), 7 bar Senin sampai Minggu (angka 1 desimal, hari kosong titik), footer jumlah lari & tanggal. Ketuk → Tren. Tombol Generate di Profil dihapus (navigasi bawah tetap) |
| Kartu "Minggu ini · latihan" di Profil (bawaan), kartu lari tetap sebagai pilihan | ✅ | 1.3.0 · `lib/weekly/training-week.ts` + `training-card.ts`: total jam semua latihan minggu kalender WIB, maksimal 3 kolom (lari, sepeda, strength; keempat olahraga ada → kolom ketiga "Lainnya" gabungan), bar bertumpuk per hari (lari oranye, sepeda biru, lainnya netral, strength garis tepi), indoor = arsir (trainer, Virtual*, treadmill; strength selalu indoor) dan ditulis di aria & "Lihat tabel". Dedupe memakai aturan yang ada (Huawei/Strava, ST lokal vs WeightTraining). Pilihan "Semua latihan / Lari" di Profil dan sheet bagikan, disimpan di perangkat |
| Waktu per olahraga di Tren | ✅ | 1.3.0 · bar bertumpuk per minggu (6/12 minggu mengikuti rentang), ringkasan minggu ini vs rata-rata, "Lihat tabel" |
| Bagikan kartu minggu ini sebagai PNG transparan | ✅ | 1.1.0 · `lib/share-card.ts`: story 1080×1920 / feed 1080×1350, teks terang (bawaan) atau gelap, bahasa kartu EN / ID (sejak 1.2.0 bawaan mengikuti bahasa app), watermark opsional; sejak 1.3.0 jenis kartu Semua latihan / Lari. SVG dari layout yang sama dengan kartu Profil, font Archivo & Geist Mono disematkan, digambar ke canvas tanpa library. Web Share API dengan file bila didukung, selalu ada Unduh PNG. Tanpa nama dan alamat deploy |
| Kalender aktivitas bulanan + detail per tanggal | ✅ | Tanpa program: bulan ini & bulan lalu. Dengan program tersimpan (0.13.0, [PROGRAM-HIDUP.md](PROGRAM-HIDUP.md) #5–#6): dari awal program sampai bulan lomba, aktivitas selesai oranye, rencana bercincin warna intensitas, terlewat & dilewati ditandai |
| Detail aktivitas: split per km + interval / lap | ✅ | `/activity/[id]`. Split dari stream intervals.icu: jarak jam, atau GPS bila jarak hanya dibagi rata / tidak konsisten. Data bertangga diratakan, lonjakan & reset dibuang, hasil divalidasi terhadap ringkasan (0.10.2). Interval hanya tampil bila > 1 |
| Split cocok dengan Strava | 🟡 | Contoh lari 4,4 km: total moving time sama (44:00), HR per km ±1 bpm, pace per km −9 sampai +7 detik (Strava menghitung ulang jarak 4,42 km, jam 4,44 km) |
| Aktivitas ganda dari dua sumber (Huawei + Strava) dihitung sekali | ✅ | 0.10.1 · `lib/intervals/dedupe.ts`. Berlaku di kalender, ringkasan 7 hari, saran, dan Program |
| Edit profil dari dalam aplikasi | ✅ | 0.11.0: nama, usia, gaya hidup, fokus, target lomba, tujuan, blok mingguan/mode bebas di Setting › Profil; kondisi, zona, alat, gerakan sejak 0.8 |
| Halaman Insight `/insight` ("Lihat tren" dari Profil & kartu terkait, tanpa tab baru) | ✅ | 0.15.0 ([INSIGHT.md](INSIGHT.md) I2): tautan di kartu minggu ini (Profil, sejak 1.1.0 seluruh kartu) dan kartu minggu ini (Program), rentang 6/12 minggu tanpa ambil data ulang. Grafik SVG sendiri (I1), tiap grafik punya ringkasan, `aria-label`, dan "Lihat tabel" (I6) |
| Tren kebugaran CTL/ATL/Form, 6/12 minggu | ✅ | 0.15.0 ([INSIGHT.md](INSIGHT.md) #1): pita Form netral −10 sampai +5; CTL/ATL yang tidak dikirim 14 hari diganti kalimat |
| Km mingguan dengan pembagian 80/20, minggu cutback/deload, kenaikan > 30% ditandai | ✅ | 0.15.0 ([INSIGHT.md](INSIGHT.md) #2): `isHardRun` & ambang coach yang sama, hanya penanda |
| Easy run: median pace & HR mingguan, cadence vs target personal | ✅ | 0.15.0 ([INSIGHT.md](INSIGHT.md) #3): median hanya dari lari yang punya nilainya; HR/cadence yang tidak ada ditulis "tidak ada data" |
| VDOT dari waktu ke waktu (keyakinan) dan selisih ke target lomba | ✅ | 0.15.0 ([INSIGHT.md](INSIGHT.md) #9): per minggu hanya dari data sampai minggu itu |
| Kalender heatmap aktivitas (lari / ST / istirahat), 12–26 minggu | ✅ | 0.15.1 ([INSIGHT.md](INSIGHT.md) #11): tanggal asli dari `calendarItems`, ST lokal tanpa dobel; jalan/sepeda = istirahat |
| Kartu ringkasan bulanan (km, sesi ST, PR baru, perubahan VDOT, otot terlewat) | ✅ | 0.15.2 ([INSIGHT.md](INSIGHT.md) #12): Profil tanggal 1–7, sekali per bulan; juga di Insight bagian Tubuh |

### 4.2 Saran hari ini (coach)

| Fitur | Status | Catatan |
| --- | --- | --- |
| Readiness: HRV turun > 15%, resting HR naik ≥ 5 bpm, sesi berat/long run kemarin | ✅ | 0.14.3: hanya sinyal yang tersedia dipakai, dan dasarnya ditulis ("Kesiapan dihitung dari resting HR dan sesi kemarin.") |
| Aturan 80/20 (≥ 2 lari berat dalam 7 hari → Easy) | ✅ | Lari berat = HR ≥ 155, nama sesi, atau pace cepat |
| Peringatan kenaikan km > 30% + sisa km aman | ✅ | |
| Concurrent training (setelah ST kaki / lari berat) | ✅ | |
| Tampilan ringkas + dropdown rekomendasi | ✅ | 0.7. Sejak 1.1.0 kartu di Profil dilipat bila ada lebih dari satu saran atau alasan panjang: saran terberat + chip level + "Lihat detail" (`aria-expanded`); diingat per hari, saran baru yang lebih berat membukanya otomatis (`lib/coach-collapse.ts`) |
| Tombol terapkan saran satu tap (di generator) | ✅ | Anti turun berantai |
| Saran ringkas satu baris di atas Generator Lari + link ke detail di Profil | ✅ | 0.8.1. Generator Strength masih kartu lengkap |
| Saran terhadap sesi rencana hari ini ("Rencana: Tempo 45'. Saran: Easy 30'.") | ✅ | 0.13.1 ([PROGRAM-HIDUP.md](PROGRAM-HIDUP.md) §4.5): basisnya rencana, jadi hanya menurunkan, tidak berantai, tidak memblokir. Terapkan membuka generator versi turun atau kartu long run yang dipendekkan. Tanpa program: perilaku lama |
| Check-in subjektif harian (nyeri shin 0–10, pegal 0–10, tidur 1–5, mood 1–5), opsional < 10 detik | ✅ | 0.15.2 ([INSIGHT.md](INSIGHT.md) #6, I5), aturan disetujui pemilik 2026-10-28: shin ≥ 4 lari maks Easy + prehab; shin ≥ 6 Easy 30 menit, istirahat/jalan dipertimbangkan, ST Upper; pegal ≥ 7 atau tidur ≤ 2 turun satu level; mood catatan. Hanya menurunkan, tidak berantai, tidak memblokir. Tersinkron (`checkins`) & cadangan v6; tren di Insight |
| Ambang personal (HR berat, HRV) dari data atlet | ✅ | 0.15.2 ([INSIGHT.md](INSIGHT.md) #7): HR berat = 90% LTHR lari intervals.icu; HRV = rata-rata 7 hari ln rMSSD < rata-rata 30 hari − 0,5 SD (hanya bila HRV tersedia); resting HR ≥ rata-rata 30 hari + maks(1 SD, 3 bpm). Konstanta sampai 30 hari data; status tampil di Wellness & Insight |

### 4.3 Generator lari

| Fitur | Status | Catatan |
| --- | --- | --- |
| 30/45/60 menit × Easy/Moderate/High | ✅ | Durasi selalu tepat |
| 13 pola (Z2, run-walk, cadence drill, tempo, cruise, progression, mini interval, Norwegian 4×4, 15/15, …) | ✅ | |
| Target pace dari zona di Setting, target cadence personal | ✅ | Cadence dari rata-rata 14 hari, maks 180 |
| Cue & catatan mengikuti kondisi aktif (cadence, rel kereta, Achilles tanpa 15/15, dll.) | ✅ | 0.8 |
| Variasi lain (seed berbeda), tombol **Copy Set** (format Huawei) | ✅ | Tampilan tab Set Huawei disembunyikan sementara (0.8) |
| Kirim workout lari ke kalender intervals.icu sebagai workout terstruktur (diteruskan ke jam yang terhubung); Copy Set tetap sebagai cadangan | ✅ | 0.17 ([RELEASE-1.0](RELEASE-1.0.md) #6): "Kirim ke jam" di Generator Lari dengan pilihan tanggal. Setiap langkah bertarget pace (jalan & jog juga), tanpa ramp, ulangan satu langkah diurai ([TRAINING-LOGIC](TRAINING-LOGIC.md) §12). Kirim ulang memperbarui event yang sama, "Hapus dari kalender" menghapusnya; offline masuk antrean. ST tidak dikirim, catatan teks opsional (bawaan mati) |
| Mengikuti blok mingguan / mode bebas | ✅ | |

### 4.4 Generator strength training

| Fitur | Status | Catatan |
| --- | --- | --- |
| Full Body / Upper Push / Upper Pull / Lower × durasi × kesulitan | ✅ | |
| Validator & sanitizer aturan wajib | ✅ | Diuji untuk semua kombinasi |
| Gerakan utama ★ per blok, skema rep berputar, deload | ✅ | |
| Mode bebas (tanpa blok) | ✅ | 0.6 |
| Gerakan wajib/terlarang mengikuti kondisi aktif | ✅ | 0.8 |
| Hanya gerakan yang dipilih & alatnya tersedia; beban dari kombinasi plat | ✅ | 0.8 |
| Gerakan baru di movement library | ✅ | 0.9: 13 gerakan dari free-exercise-db (stabilitas panggul, core, unilateral, soleus, bahu) |
| Thumbnail di setiap kartu gerakan + bottom sheet detail (crossfade awal/akhir, jeda, cue, otot, catatan kondisi) | ✅ | 0.9. Reduced motion: gambar berdampingan tanpa animasi |
| Gambar teknik untuk semua gerakan | 🟡 | 47/56 bergambar (1.0.0; Dead Hang & Negative Pull-Up sejak 0.14.2). 9 tanpa padanan berlisensi bebas (free-exercise-db, wger, Wikimedia Commons dicek 0.14.2): Knee Push-Up, Wall Push-Up, Prone Y-T-W Raise, Prone Reverse Snow Angel, Seated DB Scapular Retraction, Single-Leg Hip Thrust, Clamshell, Tibialis Wall Raise, Seated Band Tibialis Raise. Setelah 1.0 ([§7](#setelah-10)) |
| Syarat stabilitas panggul diperluas (Side Plank, Standing Band Hip Abduction) | ✅ | 0.9 |
| Prehab berputar sesuai bagian tubuh (tungkai untuk Lower/Full, bahu untuk Upper) | ✅ | 0.9, sesi 45'/60' |
| ★ baru (Split Squat, Step-Up, Plié Squat) mulai blok berikutnya | ✅ | 0.9, mode bebas langsung |
| Strength tanpa alat: gerakan cadangan Upper Push/Pull | ✅ | 0.11.2: Push-Up, Knee Push-Up, Wall Push-Up, Prone Y-T-W Raise, Prone Reverse Snow Angel; aktif otomatis hanya bila kategorinya tidak punya gerakan lain. Diuji untuk semua kombinasi × 25 seed ([TRAINING-LOGIC §11](TRAINING-LOGIC.md#11-strength-tanpa-alat-0112)) |
| Pesan alat bila jenis sesi tidak bisa disusun + catatan sesi lebih pendek | ✅ | 0.11.2: alat minimal yang dibutuhkan dan gerakan yang bisa diaktifkan; logika generator tidak berubah |
| Saran ringkas satu baris (seperti Generator Lari) | ⬜ Setelah 1.0 | Generator Strength masih memakai kartu saran lengkap · [§7](#setelah-10) |
| Batas beban: rentang library menjadi titik awal, batas = min(alat, keamanan); persetujuan sekali, toggle "Batasi ke rentang awal library", penanda di kartu | ✅ | 0.14.0 ([STRENGTH-HIDUP.md](STRENGTH-HIDUP.md) §2). Batas keamanan diusulkan dengan sumber dan disetujui pemilik (D4). Aturan §3 diubah saat diterapkan |
| Double progression saat mentok: rentang rep tetap (Easy 10–15, Moderate 8–12, High 6–10), lalu tempo/jeda, lalu varian satu sisi | ✅ | 0.14.0 ([STRENGTH-HIDUP.md](STRENGTH-HIDUP.md) §3c, D3). Menggantikan baris "Tangga progresi saat beban mentok" |
| Mode latihan: layar penuh per gerakan, timer istirahat & hitung mundur tahan, centang per set langsung tercatat | ✅ | 0.14.1 ([STRENGTH-HIDUP.md](STRENGTH-HIDUP.md) §3). Menggantikan baris "Timer istirahat antar set" |
| ST mengikuti fase program (Base volume, Build lebih berat, Peak maintenance, Taper ST kaki dikurangi) | ✅ | 0.14.1 ([STRENGTH-HIDUP.md](STRENGTH-HIDUP.md) §3) |
| Aturan lari + ST di hari yang sama: sarankan jeda ≥ 3 jam | ✅ | 0.14.1 ([STRENGTH-HIDUP.md](STRENGTH-HIDUP.md) §3). Aturan concurrent lama tetap (D5) |
| Skema "Kekuatan" 5–6 rep @ RPE 7 untuk ★ di fase Build | ⬜ Setelah 1.0 | Turun prioritas ([STRENGTH-HIDUP.md](STRENGTH-HIDUP.md) §4): dengan alat mentok, rep rendah tidak bisa dibuat lebih berat. Ditinjau lagi bila alat bertambah · [§7](#setelah-10) |
| Seated DB Curl + gerakan pengisi celah (biceps, triceps, lats, betis, tibialis) dan varian satu sisi untuk gerakan mentok | ✅ | 0.14.2 ([STRENGTH-HIDUP.md](STRENGTH-HIDUP.md) §3). Alur 0.9: audit → usulan → implementasi, lolos syarat §3 |
| Peta otot ringkasan sesi | ✅ | 0.14.1 ([STRENGTH-HIDUP.md](STRENGTH-HIDUP.md) §3): gabungan otot utama/sekunder semua gerakan sesi, di mode latihan dan setelah sesi |
| Peta otot per gerakan (depan/belakang, utama/sekunder) | ✅ | 0.14.2 ([STRENGTH-HIDUP.md](STRENGTH-HIDUP.md) §3): `MuscleMap` SVG sendiri di bottom sheet detail gerakan, data otot dari kurasi `lib/movements/media.ts` |
| Plyometric ringan (opsional, hanya bila kondisi shin splints nonaktif) | ⬜ Setelah 1.0 | Backlog P3 (D6, [STRENGTH-HIDUP.md](STRENGTH-HIDUP.md) §4): butuh shin splints nonaktif + sumber, lewat aturan §3 · [§7](#setelah-10) |

### 4.5 Periodisasi & program target

| Fitur | Status | Catatan |
| --- | --- | --- |
| Blok 4 minggu (3 normal + 1 deload) | ✅ | Tanggal mulai blok diatur di Setting › Profil sejak 0.11.0 |
| Toggle blok mingguan (mode bebas) | ✅ | |
| Program PB 5K (8 mg), PB 10K (10), HM (12), FM (16) | ✅ | Base → Build → Peak → Taper. Sejak 0.13.3 ini panjang standar; panjang sebenarnya mengikuti Hari H |
| Race pace dari target waktu, long run aman + cutback, peringatan | ✅ | |
| Salin rencana minggu ini | ✅ | |
| Program terhubung ke generator ("Sesi minggu ini") | ✅ | 0.13.1 ([PROGRAM-HIDUP.md](PROGRAM-HIDUP.md) #1), sejak 0.14.3 lewat "Sesi minggu ini": sisa sesi minggu, rekomendasi hari ini dengan alasan, Buka & Lewati per sesi; isian generator dari rencana tetap bisa diubah, chip `DARI PROGRAM · MINGGU N` selama belum diubah, pola rencana (tempo, 4×4) lewat parameter opsional generator. Long run, lomba, Race pace & Sharpener tampil sebagai kartu sesi program dengan teks Copy Set (D4) |
| Kepatuhan program (rencana vs aktual dari intervals.icu) | ✅ | 0.14.3: **program mingguan fleksibel** (D2 baru): sesi dipenuhi di hari apa pun dalam minggunya; terpenuhi / sebagian / belum / dilewati, status minggu terpenuhi / sebagian, tanpa terlewat & streak, dihitung di client (D3); catatan akhir minggu yang lembut sekali per minggu. 0.13.0: sesi ber-id + override disinkron per sesi; ST dari log lokal atau aktivitas strength |
| Prediksi waktu lomba dari performa terbaru | ✅ | 0.13.2 ([PROGRAM-HIDUP.md](PROGRAM-HIDUP.md) #3): kartu "Perkiraan waktu lomba" di Program. VDOT Daniels dari hasil lomba 90 hari (keyakinan tinggi) atau lari utuh ≥ 3 km (rendah), invers ke 5K/10K/HM/FM, selisih terhadap target, Riegel hanya pembanding (D1). FM maksimal rendah bila long run terjauh 30 hari < 12 km. Best effort intervals.icu belum dipakai (backlog) |
| Saran hari ini membaca sesi rencana hari ini | ✅ | 0.13.1 ([PROGRAM-HIDUP.md](PROGRAM-HIDUP.md) #4): readiness rendah menurunkan quality satu level dan memendekkan long run ke ±75% (pace easy); 80/20 → quality jadi Easy; kenaikan km > 30% → maks 30' dan long run ditahan di jarak minggu lalu. Lihat [TRAINING-LOGIC §5](TRAINING-LOGIC.md#5-saran-hari-ini) |
| Sesi rencana yang akan datang di kalender (rencana = warna intensitas, selesai = oranye) | ✅ | 0.13.0 ([PROGRAM-HIDUP.md](PROGRAM-HIDUP.md) #5). 0.14.3: aktivitas (termasuk ST dari mode latihan & log) selalu di tanggal aslinya; hari rencana hanya penanda, tidak pernah oranye; detail menulis "Dipenuhi Rabu" |
| Rentang kalender mengikuti panjang program (HM 12 mg, FM 16 mg) | ✅ | 0.13.0 ([PROGRAM-HIDUP.md](PROGRAM-HIDUP.md) #6): data lama diambil sekali lewat `/api/activities` (maks 200 hari) |
| Ringkasan minggu program di Profil (minggu ke-, fase, sesi selesai, long run) | ✅ | 0.13.0 ([PROGRAM-HIDUP.md](PROGRAM-HIDUP.md) #7): hanya untuk program aktif |
| Sesi ST dari program membuka Generator Strength | ✅ | 0.13.1 ([PROGRAM-HIDUP.md](PROGRAM-HIDUP.md) #8): Senin Lower 45', Rabu Upper Pull (minggu ganjil) / Upper Push (genap), taper Easy. Logika ST tidak berubah (0.14) |
| Sesi terlewat: tawaran geser atau lewati, tetap mematuhi aturan jadwal | ✅ | **0.14.3: geser dihapus** (sesi boleh di hari apa pun dalam minggunya), lewati tetap di "Sesi minggu ini"; override `move` lama dibuang. Riwayat 0.13.2 ([PROGRAM-HIDUP.md](PROGRAM-HIDUP.md) #9): baris `Tempo Selasa terlewat · Geser ke Jumat · Lewati` di Program dan Profil, disimpan sebagai override (tersinkron per sesi). Geser hanya di minggu yang sama, jadi tidak pernah menambah volume minggu berikutnya (D5); long run Minggu praktis hanya bisa dilewati. Lewati dua ketukan |
| Saran update zona saat prediksi menunjukkan kebugaran naik konsisten | ✅ | 0.13.2 ([PROGRAM-HIDUP.md](PROGRAM-HIDUP.md) #10): di Setting › Zona dan Profil bila dua hasil lomba berbeda (terpisah ≥ 14 hari) sama-sama ≥ VDOT zona + 1. Tidak pernah otomatis; Tolak diingat sampai VDOT naik ≥ 1 lagi |
| Hitung mundur & minggu lomba (sisa hari, catatan taper, checklist hari H) | ✅ | 0.13.2 ([PROGRAM-HIDUP.md](PROGRAM-HIDUP.md) #11): `14 HARI LAGI · HALF MARATHON` di Program dan Profil, checklist umum H-1 dengan rencana pace dari perkiraan, dan tawaran mencatat hasil lomba H+1 sampai H+14 |
| Hari H dipilih atlet, panjang program = minggu di antara mulai dan Hari H | ✅ | 0.13.3 ([PROGRAM-HIDUP.md](PROGRAM-HIDUP.md) §4.10): kalender bulan dengan warna band (rekomendasi umum + minimum dari data long run), alasan, tanggal paling awal, ringkasan fase, long run puncak, info VDOT. Merah butuh konfirmasi, abu-abu menambah pre-Base, di bawah taper + 2 tidak bisa disusun |
| Kesiapan HM/FM & jarak antar maraton | ✅ | 0.13.3: rata-rata km mingguan & long run terjauh, catatan maraton pertama, jarak dari FM sebelumnya. Peringatan lunak |
| Kirim sesi lari program ke kalender intervals.icu | ✅ | 0.17 ([RELEASE-1.0](RELEASE-1.0.md) #6): kartu sesi (long run, race pace, sharpener) dan generator dari program memakai id sesi, jadi kirim ulang memperbarui event yang sama; "Kirim minggu ini" untuk sisa sesi lari; sesi yang dilewati atau program yang diganti menawarkan hapus dari kalender. Lomba tidak dikirim |
| Tren kepatuhan mingguan (model mingguan 0.14.3), lari & ST terpisah | ✅ | 0.15.1 ([INSIGHT.md](INSIGHT.md) #10): terpenuhi / sebagian / belum, dilewati tidak dihitung, program aktif & arsip; tanpa merah & streak |
| Arsip program saat Hari H/mulai/jarak diganti | ✅ | 0.13.3: riwayat sesi & override tetap terbaca di Program › Program sebelumnya dan kalender, disinkron per id. Program lama tanpa Hari H dimigrasikan tanpa perubahan |
| Wizard "Buat program" 6 langkah (acara, kondisi saat ini, preferensi hari, target, penilaian, ringkasan rencana) | ✅ | 1.4.0: [PROGRAM-SETUP.md](PROGRAM-SETUP.md) §4.1: memakai ulang Hari H & band 0.13.3, prediksi 0.13.2, model mingguan 0.14.3, jadwal ST 0.14 (P1). Kondisi diisi dari data dan bisa diubah (`DARI DATA` / `DIUBAH`), tanpa field pribadi baru (P4). Hari yang dipilih menjadi hari disarankan; pilihan bawaan = jadwal lama (P7). Grafik rencana sendiri tanpa kurva pembanding, cek target tanpa vonis (P3). Draf disimpan per langkah |
| Satu program aktif: daftar program aktif / nonaktif / selesai / arsip | ✅ | 1.4.0: [PROGRAM-SETUP.md](PROGRAM-SETUP.md) §4.2: mengaktifkan satu menonaktifkan yang lain dengan konfirmasi; nonaktif = generator, Gita, Profil, kalender, dan Kirim minggu ini seperti tanpa program, riwayat tetap. Lanjut dari minggu berjalan tanpa membawa sesi (D5), "Susun ulang dari minggu ini", "Duplikat dengan tanggal baru" setelah Hari H. Sinkron: aktivasi dengan `rev` server belakangan menang (P2) |
| Laporan program (aktif, selesai, arsip) | ✅ | 1.4.0: [PROGRAM-SETUP.md](PROGRAM-SETUP.md) §4.3: Catatan Gita berbasis templat (P5), kelengkapan % (terpenuhi 1, sebagian 0,5), total km/durasi/ST (kalori hanya bila ada dari intervals.icu), bar mingguan x/y, perkiraan waktu vs target dan perubahan sejak awal. Ekspor PNG rekap (story/feed transparan, EN/ID). Rekap program selesai dibekukan sekali dan ikut sinkron. Aturan di [TRAINING-LOGIC](TRAINING-LOGIC.md#laporan-program-140). Tombol "Akhiri program" sebelum Hari H belum ada |

### 4.6 Log & progresi beban

| Fitur | Status | Catatan |
| --- | --- | --- |
| Catat beban/rep/detik/RPE untuk gerakan ★ | ✅ | |
| Progresi 2-for-2 (beban, detik tahan, band) | ✅ | Tidak melewati batas library |
| Riwayat & tren per gerakan (halaman Strength), hapus per entri | ✅ | Pindah dari halaman Log (0.8); thumbnail & detail gerakan di daftar tren (0.9) |
| Ekspor/impor JSON (log + Setting + program + preferensi) | ✅ | Setting › Data & cadangan (0.8) |
| Progresi ke beban berikutnya yang bisa dirakit | ✅ | 0.8 |
| Sinkron antar perangkat | ✅ | 0.12.1: opsional ke Upstash Redis milik pengguna (butuh sandi aplikasi). Tanpa database tetap `localStorage` saja. Lihat §4.10 |
| PR kemampuan (manual & otomatis dari log), riwayat per gerakan, jadi acuan target & progresi | ✅ | 0.14.0 ([STRENGTH-HIDUP.md](STRENGTH-HIDUP.md) §3b). Ikut ekspor/impor (format v4) dan sinkron |
| Saran Gita yang menjelaskan alasannya (syarat naik RPE ≤ target sesi − 1; naik rep, beban, tempo, atau varian) | ✅ | 0.14.0 ([STRENGTH-HIDUP.md](STRENGTH-HIDUP.md) §3d, D1). Tidak pernah memblokir |
| Pengingat beli beban per area (lower, upper push, upper pull): plat yang membuka progresi paling banyak | ✅ | 0.14.0 ([STRENGTH-HIDUP.md](STRENGTH-HIDUP.md) §3e). Ambang 80% gerakan aktif di area itu mentok (D2), tanpa tautan toko |
| Session-RPE untuk ST (RPE sesi × durasi) masuk beban 7 hari, kepatuhan program, Week Ledger | ✅ | 0.14.1 ([STRENGTH-HIDUP.md](STRENGTH-HIDUP.md) §3) |
| Tes kekuatan berkala di minggu deload (maks push-up, tahan side plank, single-leg calf raise) + milestone pull-up (band → negative → penuh) | ⬜ Setelah 1.0 | Sebagian besar tergantikan PR kemampuan 0.14.0 ([STRENGTH-HIDUP.md](STRENGTH-HIDUP.md) §4); milestone pull-up tetap direncanakan. Menggabungkan baris "Milestone pull-up" · [§7](#setelah-10) |
| Tren volume ST per pola gerakan (set × rep × kg; tahan dalam detik; band dihitung) + beban session-RPE mingguan | ✅ | 0.15.1 ([INSIGHT.md](INSIGHT.md) #4): sesi mode latihan kini menyimpan rincian set (sinkron & cadangan tanpa versi baru); minggu lama ditandai perkiraan (hanya gerakan ★) |
| Heatmap otot 7/30 hari (frekuensi atau volume), otot tanpa kerja utama 14 hari ditandai | ✅ | 0.15.1 ([INSIGHT.md](INSIGHT.md) #5): bobot utama 1 / sekunder 0,5; hanya otot yang bisa dilatih dengan alat & kondisi sekarang; ketuk otot → gerakan tersedia |
| Tren PR per gerakan, termasuk tahap tempo/jeda dan varian saat beban mentok | ✅ | 0.15.1 ([INSIGHT.md](INSIGHT.md) #8): penanda R/T/V dan garis batas alat |

### 4.7 Platform, UI & pengaturan

| Fitur | Status | Catatan |
| --- | --- | --- |
| PWA installable, full-screen, safe area | ✅ | `orientation: any` sejak 1.6.0 (tablet landscape); ukuran jendela PWA desktop ditentukan sistem operasi |
| Layout tablet dan desktop (shell rail/sidebar, semua halaman, overlay panel/dialog) | ✅ | 1.5.0 shell, Profil, Lari; 1.6.0 Strength, mode latihan, Program, Tren, Setting, onboarding, /unlock. Satu basis kode, CSS saja, ponsel tidak berubah ([DESIGN-SYSTEM §4a](DESIGN-SYSTEM.md)) |
| Design system "Tag" (dark-first, aksen `#FC4C02`, Archivo + Geist Mono, StatRow, Segment Skyline, Week Ledger) | ✅ | 0.10.0-ui · [DESIGN-SYSTEM.md](DESIGN-SYSTEM.md). Rencana = warna intensitas, selesai = oranye |
| Logo "Forward H" (AppBar, ikon PWA, favicon) | ✅ | 0.10.1 · [brand/LOGO.md](brand/LOGO.md). Di UI lewat `LogoMark`, hanya di AppBar |
| Tema Sistem/Terang/Gelap tersimpan | ✅ | |
| Sistem warna intensitas (hijau/kuning/merah) & status (hijau/merah) | ✅ | |
| Navigasi 5 tab (Profil, Lari, Program, Strength, Setting) | ✅ | Log → Setting di 0.8; `/log` diarahkan ke Strength |
| Efek hover (bayangan tipis) di semua tombol | ✅ | Hanya perangkat dengan pointer |
| Mode offline (service worker): aplikasi terbuka tanpa sinyal dengan workout, program, dan log terakhir | ✅ | 0.16 ([RELEASE-1.0](RELEASE-1.0.md) #1): SW tulisan sendiri; tab utama, Insight, dan mode latihan tersimpan; "Data terakhir {waktu}"; `/api/*` tidak pernah di-cache; salinan dihapus saat terkunci. Diuji e2e (`context.setOffline`) |
| Mode latihan dan log ST berjalan offline, terkirim lewat antrean sinkron 0.12; banner "Sedang offline" | ✅ | 0.16 ([RELEASE-1.0](RELEASE-1.0.md) #1): juga prompt "Versi baru tersedia · Muat ulang" tanpa reload paksa selama latihan |
| Tes end-to-end (Playwright) dan tes komponen di CI | ✅ | 0.16 ([RELEASE-1.0](RELEASE-1.0.md) #2): 43 test (onboarding baru/lama/disclaimer naik, sandi, generate lari + Copy Set, ST + mode latihan + RPE sesi, program + Hari H, Insight + Lihat tabel, offline, ekspor/impor, CSP) di 375px gelap dan desktop terang; tanpa kerangka test komponen terpisah karena logika ada di modul murni |
| Audit aksesibilitas (kontras non-teks, keyboard, pembaca layar) dan anggaran performa Lighthouse mobile | ✅ | 0.16 ([RELEASE-1.0](RELEASE-1.0.md) #3): axe di e2e (WCAG 2.1 AA, gagal pada serius/kritis), kontras non-teks diuji; Lighthouse: Profil 0,93 · Lari 0,99 · Strength 0,96 · Program 0,92 · Insight 0,99 (LCP 0,8–1,2 detik, TBT 136–342 ms, CLS 0; aksesibilitas 1,0, Strength 0,96 karena `target-size`; best practices 1,0). Pembaca layar: checklist manual |
| Copy konsisten: tanpa em dash di string `lib/`, istilah seragam termasuk "Gita" | ✅ | 0.17 ([RELEASE-1.0](RELEASE-1.0.md) #8): sisa 4 cue dan 1 judul referensi dirapikan (catatan 56 string sudah usang); `copy-lib-strings.test.ts` memindai semua string `lib/` (em dash dilarang, en dash hanya di rentang angka) dan teks UI memakai "Gita", bukan "coach" |
| Pemasangan mudah: tombol Deploy to Vercel dengan variabel lingkungan berdeskripsi, INSTALL-WITH-AI.md (rahasia diketik pengguna sendiri), AGENTS.md, jalur Vercel CLI | ✅ | 0.17 ([RELEASE-1.0](RELEASE-1.0.md) #9): tombol mewajibkan `INTERVALS_API_KEY`, `APP_PASSCODE`, `SESSION_SECRET` (deploy baru langsung terkunci), URL dirakit dari `lib/env-schema.ts` dan dijaga test; Upstash dipasang manual karena slug tombol tidak didokumentasikan Vercel; `npm run secret`; tautan dari onboarding |
| Panduan pengguna lengkap dan bantuan singkat di dalam aplikasi | ✅ | 1.0.0-rc.2 ([RELEASE-1.0](RELEASE-1.0.md) #11): [GUIDE.md](GUIDE.md) (memakai aplikasi, memasang, memperbarui, pemecahan masalah, galeri) dan halaman `/bantuan` (saran Gita, program, mode latihan, kirim ke jam per merek, cadangan), ditautkan dari Setting › Tentang dan lembar "Apa ini?"; README dipersingkat menjadi halaman masuk |
| Dasar ilmiah, kredit, dan keterbatasan sebagai dokumen tersendiri | ✅ | 1.0.0-rc.2: [REFERENCES.md](REFERENCES.md) (setiap sumber dengan DOI dan label tingkat bukti, tabel panjang program ditandai rekomendasi praktisi), [CREDITS.md](CREDITS.md), [LIMITATIONS.md](LIMITATIONS.md); pemeriksa tautan semua Markdown di CI (`scripts/check-links.mjs`) |
| Bahasa ID/EN: tombol di AppBar dan pilihan di Setting › Tampilan; semua teks UI, saran Gita, generator, program, insight, kondisi, cue gerakan, dan disclaimer dalam dua bahasa | ✅ | 1.2.0: kamus bertipe sendiri tanpa library (`lib/i18n/`), bawaan dari bahasa browser lalu Indonesia; pilihan disimpan di perangkat, cookie `ha-lang` untuk render server, ikut sinkron & cadangan. Logika tidak berubah, dibuktikan test paritas id vs en. Tampilan angka ID tetap; EN memakai format en-GB. Teks yang sudah tersimpan (judul sesi, workout terkirim) tetap dalam bahasa saat dibuat. Kartu bagikan mengikuti bahasa app, opsi EN/ID tetap ada |
| Setting › Tentang & versi: versi terpasang, tanggal rilis, tautan repo/changelog/lisensi/kredit/referensi, "Ada versi baru" | ✅ | 1.0.0-rc.1 ([RELEASE-1.0](RELEASE-1.0.md) #14): versi dari package.json di server, tanggal dijaga test terhadap CHANGELOG; `/api/app/latest` membaca GitHub Releases tanpa token (cache 6 jam, batas 3 detik, gagal tanpa suara); prarilis tidak ditawarkan |
| Lisensi MIT dan atribusi lengkap | ✅ | 1.0.0-rc.1 ([RELEASE-1.0](RELEASE-1.0.md) #12): `LICENSE` atas nama Muhammad Khalil Adha; NOTICE.md mencantumkan sumber, lisensi, dan tautan setiap aset (gambar Unlicense, SVG anatomi MIT, font Archivo & Geist Mono OFL 1.1, ikon Feather MIT & Lucide ISC, dependensi); tanpa kode openGym |
| Kontribusi: CONTRIBUTING, CODE_OF_CONDUCT, SECURITY, templat issue & PR, GitHub Discussions | ✅ | 1.0.0-rc.1 ([RELEASE-1.0](RELEASE-1.0.md) #13): masukan logika latihan wajib kolom sumber; templat PR berisi checklist §3; laporan keamanan & perilaku lewat laporan privat GitHub |
| Kode mati dari fitur yang diganti dihapus | ✅ | 1.0.0-rc.1 ([RELEASE-1.0](RELEASE-1.0.md) #15): 7 export tanpa pemakai dan komentar usang geser & Set Huawei |
| Login / proteksi akses | ✅ | 0.12.0: sandi aplikasi opsional (`APP_PASSCODE` + `SESSION_SECRET`), lihat §4.10. Vercel Authentication tetap dianjurkan sebagai lapisan luar |
| Notifikasi / pengingat latihan | ⬜ Setelah 1.0 | [§7](#setelah-10) |

### 4.8 Setting

| Fitur | Status | Catatan |
| --- | --- | --- |
| Katalog 10 kondisi & batasan, toggle aktif/nonaktif, sumber per kondisi | ✅ | APT, shin splints, overpronation, MCU, punggung bawah, PFP, ITBS, Achilles, plantar fasciitis, bahu |
| Catatan kondisi teks bebas | ✅ | Tampil di workout, tidak mengubah generator |
| Zona pace Easy/Tempo/Interval/4×4: manual atau VDOT Daniels dari hasil lomba | ✅ | Default dari JSON, reset per zona. Sejak 0.10.1 diisi lewat pemilih jam/menit/detik (`TimePicker`), tanpa mengetik ":" di HP |
| Alat: dumbbell, barbell, plat, band, pull-up bar, kursi, alat lain | ✅ | Daftar beban yang bisa dirakit tampil langsung |
| Pengaturan alat diperluas: daftar alat bisa ditambah/diubah/dihapus, item berbobot tetap (DB fixed, kettlebell), migrasi data lama, jalan pintas dari Strength | ✅ | 0.14.0 ([STRENGTH-HIDUP.md](STRENGTH-HIDUP.md) §3a). Tetap satu data dan satu komponen dengan Setting › Alat |
| Toggle titik tambat band | ✅ | 0.9 — untuk Band Reverse Fly, Band External Rotation, Standing Band Hip Abduction, Seated Band Hamstring Curl |
| Pilihan movement library + alasan bila tidak tersedia | ✅ | Gerakan wajib kondisi dikunci; 56 gerakan sejak 0.14.2 (6 cadangan tanpa alat diberi label "Cadangan", termasuk Close-Grip Push-Up) |
| Menambah gerakan sendiri (custom) | ⬜ Setelah 1.0 | Gerakan hanya dari kurasi developer · [§7](#setelah-10) |
| Tema & blok mingguan, Data & cadangan | ✅ | |
| Nav bagian sticky: smooth scroll, highlight kartu tujuan, scroll spy | ✅ | 0.8.1, menghormati reduced motion |
| Zona HR & RPE bisa diubah | ✅ | 0.17 ([RELEASE-1.0](RELEASE-1.0.md) #7): Setting › Zona HR & RPE dengan sumber Bawaan / LTHR (Friel) / HR maks (Edwards) / Manual. LTHR & HR maks terisi dari intervals.icu, validasi mencegah zona tumpang tindih, Kembalikan bawaan. Dipakai generator, Program, dan workout yang dikirim ke jam. RPE lari tampil per level; RPE ST per level bisa diubah 4–7 (tidak pernah > 7). **Tidak mengubah ambang lari berat atau saran** ([TRAINING-LOGIC](TRAINING-LOGIC.md) §1) |
| Edit nama, target lomba, tanggal mulai blok | ✅ | 0.11.0, bagian Profil (paling atas). Target lomba lewat pemilih waktu |
| Hasil lomba / time trial tersimpan (jarak, waktu, tanggal) | ✅ | 0.13.2: dari kalkulator VDOT ("Terapkan ke semua zona" atau "Simpan hasil saja"), bisa dihapus, tersinkron per kunci. Sumber utama perkiraan waktu lomba dan saran update zona |

### 4.9 Onboarding

Selesai di 0.11 (0.11.0 sampai 0.11.2), spesifikasi lengkap di [ONBOARDING.md](ONBOARDING.md).

| Fitur | Status | Catatan |
| --- | --- | --- |
| Wizard `/onboarding` 10 langkah, lanjut dari langkah terakhir, tombol Kembali | ✅ | 0.11.0 (langkah 1, 2, 5–8, 10) + 0.11.1 (langkah 3, 4, 9). Langkah 9 selesai sendiri bila aplikasi sudah terpasang |
| Disclaimer kesehatan & lisensi wajib, tampil ulang bila versi naik | ✅ | 0.11.0. Poin lisensi menautkan NOTICE.md; sejak 1.0.0-rc.1 repo berlisensi MIT (`LICENSE`) |
| Profil dasar (nama, usia, fokus, target lomba, blok/mode bebas) di onboarding & Setting | ✅ | 0.11.0 |
| Kondisi wajib eksplisit, opsi "Tidak ada kondisi" | ✅ | 0.11.0 |
| Zona lari: VDOT / manual / "belum tahu" (zona perkiraan) | ✅ | 0.11.0. Isian awal VDOT dari lari terbaik 90 hari dipindah ke backlog (P2) |
| Alat opsional (lewati = bodyweight) | ✅ | 0.11.0, plus catatan sesi ST yang jadi lebih pendek |
| `config/athlete-profile.json` netral + file migrasi profil pemilik | ✅ | 0.11.0: zona dari VDOT 30; `scripts/make-owner-settings.mjs` → `owner-settings.local.json` (diabaikan git) |
| Ekspor/impor format v3 (profil dasar + status onboarding), impor v2 tetap diterima | ✅ | 0.11.0. File `kind: "defaults"` hanya mengisi yang kosong; log selalu digabung |
| Gate di client: pengguna lama hanya melihat disclaimer, tanpa kehilangan data | ✅ | 0.11.0 |
| Cek koneksi intervals.icu di server (browser hanya menerima status) | ✅ | 0.11.1: `GET /api/connection` → `{ status, athleteName? }`, tanpa cache; key & athlete ID tidak pernah dikirim |
| Pengingat amankan deploy (Vercel Authentication › All Deployments) | ✅ | 0.11.1, konfirmasi tersimpan (`protectionConfirmedAt`). Aplikasi tidak bisa memeriksanya dari dalam |
| Pasang ke layar utama (install prompt Android, panduan iOS) | ✅ | 0.11.1, plus catatan masih butuh internet |
| Bagian "Belum selesai" di Setting untuk langkah yang dilewati | ✅ | 0.11.1: koneksi, proteksi (termasuk pengguna lama), zona perkiraan, pasang |
| Tur in-app 4 sampai 5 sorotan + "Ulangi tur" | ✅ | 0.11.2: 5 sorotan lintas tab (Profil, Lari, Strength, Program, Setting), spotlight sendiri, Escape & fokus terjebak, reduced motion hanya fade. Ulangi dari Setting › Tampilan |

### 4.10 Sinkron & keamanan

Selesai di 0.12 (0.12.0 sampai 0.12.2), spesifikasi lengkap di [SYNC.md](SYNC.md).

| Fitur | Status | Catatan |
| --- | --- | --- |
| CI GitHub Actions (typecheck, test, build tiap push & PR, Demo Mode) + badge README | ✅ | 0.12.0: `.github/workflows/ci.yml`, Node 22, tanpa env rahasia |
| Sandi aplikasi: middleware mengunci halaman & API, `/unlock`, pengecualian aset & PWA | ✅ | 0.12.0: `proxy.ts` (nama middleware di Next.js 16). Halaman → `/unlock?next`, API → 401; manifest, ikon, dan `_next/static` tetap terbuka. Data intervals.icu dicek ulang sebelum diambil. Tanpa `APP_PASSCODE` identik dengan 0.11; konfigurasi tidak lengkap → semua terkunci |
| Sesi cookie 90 hari bertanda tangan HMAC; ganti sandi membatalkan semua sesi | ✅ | 0.12.0: `httpOnly`, `Secure`, `SameSite=Lax`; sidik jari sandi di tanda tangan; perbandingan waktu-konstan |
| Pembatasan percobaan sandi (Redis bila ada, memori sebagai upaya terbaik) | ✅ | 0.12.0: 5 gagal per 15 menit per IP (di-hash); Upstash REST lewat `fetch`, tanpa dependensi baru |
| Tombol **Kunci perangkat ini** di Setting | ✅ | 0.12.0: kartu Keamanan di Setting › Data, hanya saat sandi aktif |
| Sinkron per bagian (profil, setting, program, preferensi, onboarding, log) ke Upstash Redis milik pengguna | ✅ | 0.12.1: `/api/sync` (sesi wajib), satu hash per bagian, baca 1 pipeline, tulis EVAL atomik; tiap bagian divalidasi dengan parser impor. Aktivasi pertama: server kosong → unggah; keduanya berisi → server menang, lokal mengisi yang kosong, log & onboarding digabung |
| Log per entri: `id` stabil, migrasi entri lama, hapus memakai tombstone | ✅ | 0.12.1: `updatedAt`; entri tanpa `id` diberi id deterministik; tombstone tidak tampil, tidak dihitung progresi, tidak diekspor; dipadatkan setelah 90 hari |
| Konkurensi dengan `rev` dari server (`baseRev`, merge lalu ulang, maks 3 kali, status konflik) | ✅ | 0.12.1: pemenang ditentukan oleh kunci yang diubah lokal sejak `rev` terakhir, bukan jam perangkat |
| Pemicu sinkron (buka, kembali terlihat, debounce 2 detik, Sinkron sekarang) + antrean "belum terkirim" | ✅ | 0.12.1: juga saat kembali online. Gagal kirim tidak membuang data lokal |
| Setting › **Sinkron & keamanan** (status, Sinkron sekarang) + titik status di AppBar hanya saat bermasalah | ✅ | 0.12.1: menggantikan kartu Keamanan 0.12.0; titik muncul saat konflik atau belum terkirim > 10 menit |
| Onboarding langkah 4: status sandi aplikasi & database (endpoint status hanya boolean) | ✅ | 0.12.1: `/api/status` → `{ passcode, database, sync }` |
| Cadangan otomatis harian (7 snapshot) + Riwayat cadangan & Pulihkan | ✅ | 0.12.2: snapshot saat sinkron pertama tiap hari WIB (SET NX); Pulihkan menyimpan keadaan sekarang dulu (bisa dibatalkan) dan menaikkan `epoch` sehingga semua perangkat mengganti datanya; kemajuan onboarding tidak ikut mundur |
| Onboarding langkah 1: **Sambungkan perangkat ini** | ✅ | 0.12.2: hanya saat sinkron aktif; sandi diminta proxy lebih dulu; wizard dilewati bila server sudah punya onboarding selesai, disclaimer tampil bila versinya belum disetujui |
| Perangkat atau browser baru memulihkan data, bukan mengulang onboarding | ✅ | 1.4.1: gate bertanya ke server dulu (sinkron aktif) lalu masuk ke Profil dengan catatan "Data dipulihkan dari perangkat lain"; tanpa sinkron, langkah 1 menawarkan impor cadangan atau aktifkan sinkron; kartu "Profilmu ditemukan" di tengah wizard; pertanyaan sekali "Pakai data yang sudah ada" / "Ganti data di semua perangkat" (snapshot server dulu). Perangkat belum mapan tidak menulis ke server ([ONBOARDING.md](ONBOARDING.md) §6, [SYNC.md](SYNC.md) §4) |
| Disclaimer diperbarui untuk sinkron (`TERMS_VERSION` naik) + README panduan Upstash | ✅ | 0.12.2: `TERMS_VERSION` 2; README dengan batas paket gratis (dicek 2026-10-23) |
| Header keamanan (CSP dan lainnya), audit dependensi di CI, tinjauan sandi, sinkron, dan pencatatan | ✅ | 0.16 ([RELEASE-1.0](RELEASE-1.0.md) #4): CSP dengan nonce per request (`strict-dynamic`, tanpa `unsafe-inline` di script), `frame-ancestors none`, nosniff, Referrer-Policy, Permissions-Policy; `npm audit --audit-level=high` di CI; rahasia sentinel tidak ada di bundle klien; log server tanpa ID atlet |
| Latihan pemulihan data (HP hilang, data browser terhapus, perangkat baru, cadangan v2 sampai v7) sebagai test dan checklist | ✅ | 0.16 ([RELEASE-1.0](RELEASE-1.0.md) #5): `recovery.test.ts` + checklist di [SYNC.md](SYNC.md) "Latihan pemulihan" |
| Jalur pembaruan untuk clone dan fork: GitHub Action terjadwal yang membuka pull request, migrasi data aman, catatan rilis menandai langkah manual | ✅ | 1.0.0-rc.1 ([RELEASE-1.0](RELEASE-1.0.md) #10): `upstream-update.yml` mingguan + manual, patch tag dasar → tag target (fork dan salinan tombol Deploy), konflik = PR draft berisi daftar file, tidak pernah merge; `release.yml` membuat GitHub Release dari CHANGELOG. Kerangka migrasi `lib/migrations/` dengan satu versi skema untuk perangkat, server, dan cadangan v7; snapshot sebelum migrasi; fixture v1–v7 |
| Zona HR, RPE ST, dan merek jam ikut sinkron | ✅ | 1.0.0-rc.1: perbaikan, sejak 0.17 ketiganya tidak disinkron dan bisa terhapus saat setting dari server diterapkan |

## 5. Persyaratan non-fungsional

| Area | Target | Status |
| --- | --- | --- |
| Keamanan API key | Tidak pernah ke browser | ✅ |
| Privasi data | Hanya pemilik deploy yang bisa melihat | 🟡 Deploy pemilik dilindungi Deployment Protection. Sejak 0.12.0 tersedia sandi aplikasi opsional, sehingga fork yang melewatkan Vercel Authentication tetap bisa dikunci; belum aktif bila pemilik deploy tidak mengisi `APP_PASSCODE` |
| Mobile-first | Nyaman di layar 375px, area sentuh ≥ 44px | ✅ |
| Aksesibilitas | Kontras teks AA di kedua tema, kontras non-teks ≥ 3:1, fokus keyboard, reduced motion | ✅ 0.16: teks ≥ 4.5:1; non-teks ≥ 3:1 (`line-strong`, `track`, warna data) dijaga `contrast.test.ts`; axe tanpa pelanggaran serius/kritis di semua halaman utama dan mode latihan (kedua tema); kalender memakai struktur grid yang benar. Pembaca layar (TalkBack/VoiceOver) dicek manual |
| Keandalan logika | Semua aturan latihan diuji unit test | ✅ |
| Akurasi data aktivitas | Split per km konsisten dengan ringkasan aktivitas dan dekat dengan Strava | 🟡 Jumlah jarak & waktu split = total; hasil yang meleset > 5% jarak / 10% waktu tidak ditampilkan. Per km masih bisa beda beberapa detik dari Strava (lihat §6) |
| Lisensi aset | Hanya aset berlisensi bebas, atribusi di `NOTICE.md` | ✅ free-exercise-db (Unlicense). ✅ 0.14.1: path SVG anatomi depan/belakang dari MuscleMapJS (MIT; turunan MuscleMap SwiftUI, MIT; nama region sama dengan react-native-body-highlighter, MIT) disalin ke `components/charts/muscle-paths.ts`, bukan dependensi; ketiga pemberitahuan MIT di `NOTICE.md` (keputusan D8) |
| Ukuran aset & performa | Gambar lokal WebP ≤ 600 px, lazy loading, tanpa hotlink | ✅ 72 gambar, ±1,3 MB total |
| Ketersediaan | Tetap jalan tanpa API key / saat intervals.icu error | ✅ |
| Offline | Bisa dibuka tanpa sinyal | ✅ 0.16 ([RELEASE-1.0](RELEASE-1.0.md) #1): diuji e2e dan di build produksi dengan server mati |
| Pengujian UI | Test komponen / end-to-end | ✅ 0.16: 43 test e2e Playwright di CI (Demo Mode, tanpa rahasia) |
| Performa | Lighthouse mobile: performa ≥ 0,85, aksesibilitas & best practices ≥ 0,95, LCP ≤ 2,5 detik, TBT ≤ 350 ms, CLS ≤ 0,1 | ✅ 0.16 (kunjungan berulang dengan service worker): Profil 0,93 · Lari 0,99 · Strength 0,96 · Program 0,92 · Insight 0,99 (LCP 0,8–1,2 detik, TBT 136–342 ms, CLS 0; aksesibilitas 1,0, Strength 0,96 karena `target-size`; best practices 1,0) |
| Keamanan header | CSP dengan nonce, frame-ancestors, nosniff, Referrer-Policy, Permissions-Policy | ✅ 0.16 |
| CI | Test & build otomatis tiap push/PR | ✅ 0.12.0: GitHub Actions (typecheck, test, build) tanpa env rahasia |
| Menulis ke intervals.icu | Hanya atas ketukan pengguna, key tetap di server, respons hanya status | ✅ 0.17: `/api/intervals/workout` dilindungi sandi, body divalidasi ketat (≤ 16 KB), event dicari per id luar sebelum PUT/POST, respons tanpa key atau id event, log tanpa ID atlet; 429 membawa waktu tunggu |

## 6. Keterbatasan & utang teknis

Diurutkan dari yang paling berdampak. Versi untuk pemakai (dampak dan jalan keluar, tanpa istilah teknis) ada di [LIMITATIONS.md](LIMITATIONS.md).

1. **Movement library hanya dari kurasi developer.** 56 gerakan sejak 0.14.2, tetapi pengguna belum bisa menambah gerakan sendiri; alat lain (mis. kettlebell) baru dicatat. 9 gerakan belum punya gambar karena tidak ada padanan berlisensi bebas (free-exercise-db, wger, dan Wikimedia Commons sudah dicek di 0.14.2), termasuk 2 prehab wajib (Clamshell, Tibialis Wall Raise). Celah anti-rotasi (Pallof, bird dog, suitcase carry) belum ada di sumber gambar. Kondisi di luar katalog hanya catatan.
2. ~~**Ambang tetap.**~~ Selesai 0.15.2: HR lari berat dari LTHR, HRV & resting HR dari baseline 30 hari. Konstanta (155 bpm, 15%, +5 bpm) tetap dipakai sampai datanya cukup atau bila LTHR belum diisi di intervals.icu. Aturan check-in memakai ambang tetap (default aplikasi), belum z-score pribadi.
3. **Data per detik dari jam tidak selalu bisa dipercaya.** Untuk data Huawei, intervals.icu kadang hanya punya total jarak yang dibagi rata, atau jarak bertangga (datar lalu melompat). Split lalu dihitung dari GPS dan diskalakan ke jarak jam, sehingga per km bisa beda beberapa detik dari Strava yang menghitung ulang jarak sendiri. Kalibrasi lebih lanjut butuh data mentah (lihat backlog).
4. **Isi aktivitas Strava tidak bisa dibaca.** Kebijakan Strava melarang intervals.icu meneruskan data Strava lewat API. Salinan Strava dibuang bila ada rekaman lain; aktivitas yang hanya ada di Strava tampil sebagai "Aktivitas Strava" tanpa data.
5. **Kalender tanpa program terbatas 2 bulan.** Sejak 0.13.0 rentang mengikuti program tersimpan (awal program sampai bulan lomba, maks 200 hari ke belakang); tanpa program hanya bulan ini dan bulan lalu. Program hanya ada di perangkat (atau disinkron), jadi data lama diambil di client setelah halaman terbuka.
6. **Offline terbatas pada halaman yang pernah tersimpan.** Sejak 0.16 rute utama disimpan otomatis; halaman lain (mis. detail aktivitas) hanya bila pernah dibuka online. Data intervals.icu offline adalah salinan terakhir.
7. ~~**Pengujian UI manual.**~~ Selesai 0.16: e2e Playwright di CI. Tersisa: pembaca layar dan animasi bottom sheet/crossfade dicek manual di perangkat nyata; Lighthouse mengukur kunjungan berulang dengan service worker, bukan kunjungan pertama.
8. **Script media & ikon memakai `sharp` dari Next.js** (dependensi tidak langsung). Bila Next.js berhenti membawanya, `sharp` perlu ditambahkan sebagai devDependency.
9. **Batas percobaan sandi tanpa Redis hanya upaya terbaik.** Tanpa Upstash, hitungan gagal disimpan di memori per instance serverless, jadi bisa ter-reset saat instance baru dibuat. IP diambil dari `x-forwarded-for` yang di Vercel diisi oleh platform; di hosting lain header ini bisa dipalsukan.
10. **Sinkron bergantung pada paket gratis Upstash** (500K perintah/bulan, data 256 MB, dicek 2026-10-23; lihat README). Desainnya hemat: satu baca + satu tulis per sinkron, ditambah satu snapshot harian. Tema ikut tersinkron, jadi mengganti tema di satu perangkat mengubah semua perangkat.
11. **Pulihkan bersifat otoritatif.** Pulihkan mengganti data di semua perangkat (lewat `epoch`). Perubahan yang belum terkirim dari perangkat lain saat itu ikut tergantikan; snapshot "Sebelum pulihkan" hanya menyimpan keadaan server. Kemajuan onboarding dan persetujuan disclaimer tidak ikut mundur.
14. **Jam pemilik tidak mengirim HRV.** Integrasi Huawei di intervals.icu tidak menyertakan HRV, jadi baris HRV disembunyikan dan readiness memakai resting HR dan sesi kemarin (0.14.3). Baseline HRV personal hanya masuk akal bila ada sumber HRV lain.
12. **Tanpa enkripsi sisi klien.** Data di database tersimpan apa adanya (Upstash mengenkripsi saat disimpan, database ada di akun pengguna, dibatasi sandi aplikasi). Enkripsi dengan passphrase ada di backlog P2.
15. **Kirim ke jam baru diuji di Huawei.** 0.17 mengikuti dokumentasi intervals.icu (teks workout native, pace absolut). Uji pemilik di Huawei: workout masuk kalender tetapi tidak langsung ke jam, dan unggah manual gagal; penyebab yang paling didukung forum adalah threshold pace lari kosong di intervals.icu, jadi aplikasi kini memeriksanya setelah kirim dan memberi langkah perbaikan. Setelah threshold pace diisi, workout masuk sendiri ke Huawei Health. intervals.icu tidak punya API untuk mendorong satu workout ke jam atau melaporkan keberhasilan, jadi aplikasi hanya membaca sakelar unggah dan `push_errors` serta menampilkan langkah per merek. Belum terdokumentasi: apakah header Warmup/Cooldown menjadi tipe langkah di jam, apakah rentang pace tampil di jam (satu laporan pengguna Garmin tanpa jawaban), dan dukungan HUAWEI Watch Fit 4 (model tidak disebut). Huawei hanya menerima satu lari terencana berikutnya. HR tidak dikirim sebagai target. Catatan "sudah dikirim" hanya di perangkat yang mengirim.
13. **Sesi ST hanya terukur bila dikerjakan di mode latihan.** Sejak 0.14.1 session-RPE masuk beban 7 hari dan ST mengikuti fase program, tetapi ST yang hanya tercatat di jam (tanpa RPE) dihitung jumlah & menitnya saja, tanpa beban AU.
16. **Aktivasi sinkron pertama pada perangkat yang sudah mapan memakai "server menang per kunci".** Sejak 1.4.1 perangkat baru tidak bisa menimpa data (tidak menulis sebelum menarik), tetapi bila ponsel punya data nyata yang belum pernah disinkronkan, lalu desktop menyelesaikan wizard baru dengan sengaja dan menekan **Ganti data di semua perangkat** (atau mengaktifkan sinkron lebih dulu), ponsel menerima data desktop saat sinkron pertamanya. Mitigasi: snapshot server (harian dan "Sebelum data diganti") dan pilihan bawaan "Pakai data yang sudah ada". Aturan merge pertama tidak diubah di patch ini.

## 7. Roadmap & saran pengembangan

Prioritas: **P0** = segera (risiko/fondasi) · **P1** = nilai besar berikutnya · **P2** = peningkatan · **P3** = nanti.
Ukuran: **S** ≈ < 1 hari · **M** ≈ 1–3 hari · **L** ≈ > 3 hari.

### Rilis berikutnya yang disarankan

| Usulan versi | Isi | Alasan |
| --- | --- | --- |
| ~~**0.15 Insight**~~ ✅ ([INSIGHT.md](INSIGHT.md)) | 0.15.0 tren lari (CTL/ATL/Form, km mingguan 80/20, easy run pace/HR/cadence, VDOT); 0.15.1 tren kekuatan (volume ST, heatmap otot, tren PR, kepatuhan mingguan, kalender heatmap); 0.15.2 tubuh & saran (**check-in harian sebagai sinyal kesiapan subjektif utama**, ambang personal, ringkasan bulanan); baseline HRV personal hanya bila data HRV ada | Menjawab "makin bugar, makin kuat, tetap bebas cedera?" dengan tampilan mingguan & bulanan |
| ~~**0.16 Siap offline & teruji**~~ ✅ ([RELEASE-1.0](RELEASE-1.0.md)) | Mode offline (aplikasi terbuka tanpa sinyal, mode latihan dan log ST offline lewat antrean sinkron 0.12); tes e2e Playwright dan tes komponen di CI; audit aksesibilitas dan performa; pengerasan keamanan (header/CSP, audit dependensi, tinjauan sandi dan sinkron); latihan pemulihan data | Dipakai di gym tanpa sinyal dengan keyakinan: alur inti teruji otomatis dan data bisa dipulihkan |
| ~~**0.17 Terhubung & mudah dipasang**~~ ✅ ([RELEASE-1.0](RELEASE-1.0.md)) | Kirim workout lari (generator dan program) ke kalender intervals.icu sebagai workout terstruktur, diteruskan ke jam (ST tetap di aplikasi, Copy Set tetap); zona HR dan RPE di Setting; rapikan copy (em dash di `lib/`, istilah "Gita"); pemasangan mudah (Deploy to Vercel, INSTALL-WITH-AI.md, AGENTS.md, Vercel CLI) | Workout sampai ke jam tanpa menyalin, dan orang lain bisa memasang sendiri |
| ~~**1.0 Rilis**~~ ✅ ([RELEASE-1.0](RELEASE-1.0.md)) | Jalur pembaruan untuk fork (GitHub Action membuka PR dari upstream, migrasi aman, langkah manual ditandai); panduan pengguna lengkap dan bantuan di aplikasi; feature freeze, semua dokumen diselaraskan, tag versi | Stabil dan mudah diperbarui tanpa edit kode |

> 2026-12-04: **1.6.0** melengkapi layout tablet/desktop untuk semua halaman (Strength, mode latihan, Program, Tren, Setting, onboarding, /unlock, overlay) dengan uji lebar 375 sampai 1920 px. **1.5.0** menambah layout tablet/desktop untuk shell, Profil, dan Lari (halaman lain menyusul). **1.4.1 dirilis** (perbaikan atas laporan pemilik: membuka di desktop setelah ponsel mengulang onboarding). Gate bertanya ke server sinkron sebelum wizard, ada jalur pulih tanpa sinkron (impor cadangan atau aktifkan sinkron), kartu "Profilmu ditemukan" di tengah wizard, dan perangkat yang onboarding-nya belum selesai tidak pernah menulis ke server. Ganti data lewat `/api/sync/replace` dengan snapshot dulu. Batasan tersisa di §6 #16.

> 2026-12-03 (2): **1.4.0 dirilis** sesuai [PROGRAM-SETUP.md](PROGRAM-SETUP.md): wizard "Buat program", tepat satu program aktif, dan Laporan program dengan Catatan Gita berbasis templat serta PNG rekap (semula opsional 1.4.x). Rumus kelengkapan Q3 dan aturan catatan di [TRAINING-LOGIC](TRAINING-LOGIC.md#laporan-program-140). Belum: tombol "Akhiri program" sebelum Hari H dan kelengkapan % di baris daftar.
>
> 2026-12-02: **Spesifikasi 1.4.0** [PROGRAM-SETUP.md](PROGRAM-SETUP.md) atas permintaan pemilik: wizard "Buat program" 6 langkah seperti wawancara pelatih, tepat satu program aktif (bisa dijeda dan diaktifkan lagi), dan Laporan program untuk setiap program. Konsep dari alur program di aplikasi jam pemilik, sengaja tanpa kurva pembanding, tanpa perbandingan dengan pelari lain, dan tanpa target yang disarankan. Belum dibuat; baris §4.5 bertanda ⬜ 1.4.0. 2026-12-03: pemilik menyetujui jarak custom 2 sampai 43 km dengan rencana jarak standar terdekat ke atas (Q1) dan rumus kelengkapan bawaan dengan minggu jeda di luar penyebut (Q3).
>
> 2026-11-20: **1.3.0 dirilis** atas permintaan pemilik: kartu mingguan multi-aktivitas "Minggu ini · latihan" (lari, sepeda, strength, lainnya; indoor diarsir) di Profil dan ekspor PNG, kartu lari tetap sebagai pilihan, grafik waktu per olahraga di Tren.
>
> 2026-11-14: **1.1.0 dirilis** atas permintaan pemilik (rilis minor pertama setelah feature freeze): Profil ringkas (saran Gita dilipat, carousel info Wellness, kartu "Minggu ini · lari", tanpa tombol Generate), ringkasan 7 hari & Week Ledger pindah ke Tren, dan backlog "Bagikan kartu story" dikerjakan sebagai ekspor PNG kartu mingguan.
>
> 2026-11-02 (2): **1.0.0 dirilis.** Feature freeze berlaku (RELEASE-1.0 R7): sesudahnya hanya perbaikan bug, keamanan, dan dokumentasi sampai rencana minor berikutnya disetujui. Audit akhir di [RELEASE-1.0 §12](RELEASE-1.0.md#12-audit-akhir-100-2026-11-02).
>
> 2026-11-02: **1.0.0-rc.2 dirilis**: README dipersingkat, [REFERENCES.md](REFERENCES.md) dengan label tingkat bukti, [CREDITS.md](CREDITS.md), [GUIDE.md](GUIDE.md) dan halaman Bantuan di aplikasi, [LIMITATIONS.md](LIMITATIONS.md), backlog ditata ulang menjadi "Setelah 1.0", pemeriksa tautan dokumen di CI. Sisa 1.0: feature freeze, dokumen diselaraskan, tag 1.0.0.
>
> 2026-11-01 (2): **1.0.0-rc.1 dirilis** (kandidat rilis 1.0): workflow pembaruan untuk salinan & fork lewat PR, kerangka migrasi data berversi dengan snapshot dan fixture v1–v7, lisensi MIT + NOTICE lengkap, berkas kontribusi, Setting › Tentang & versi, kode mati dihapus, dan perbaikan sinkron zona HR/RPE/merek jam. Sisa 1.0: panduan pengguna & bantuan di aplikasi, feature freeze, tag 1.0.0.
>
> 2026-11-01: **0.17.0 dirilis** (terhubung & mudah dipasang): kirim workout lari ke kalender intervals.icu sebagai workout terstruktur (langkah sampai di jam per merek, cek sakelar unggah & error unggah, peringatan threshold pace), zona HR & RPE di Setting (tidak mengubah ambang saran), copy `lib/` dijaga pemindai, tombol Deploy to Vercel + INSTALL-WITH-AI.md + AGENTS.md + jalur Vercel CLI. Uji pemilik di Huawei Watch Fit 4: workout masuk ke Huawei Health setelah threshold pace lari diisi. Berikutnya 1.0.
>
> 2026-10-29 (2): **0.16.0 dirilis** (siap offline & teruji): mode offline, 43 test e2e Playwright, axe & kontras non-teks, anggaran Lighthouse mobile, CSP dengan nonce dan header keamanan, pemeriksaan rahasia di bundle klien, latihan pemulihan data. Berikutnya 0.17.
>
> 2026-10-29: **rencana 0.16, 0.17, dan 1.0** ([RELEASE-1.0](RELEASE-1.0.md)). Tujuan: stabil, teruji, bisa dipakai tanpa sinyal, mudah dipasang dan diperbarui orang lain. **0.16 Siap offline & teruji:** mode offline (mode latihan dan log ST offline lewat antrean sinkron 0.12, banner "Sedang offline"), tes e2e Playwright dan komponen di CI, audit aksesibilitas dan performa, pengerasan keamanan, latihan pemulihan data. **0.17 Terhubung & mudah dipasang:** workout lari dikirim ke kalender intervals.icu sebagai workout terstruktur lalu diteruskan ke jam (Garmin: workout seminggu ke depan; Coros; Huawei: hanya lari/jalan/hiking, lari terencana berikutnya dalam seminggu tampil sebagai running course), ST tetap di aplikasi, Copy Set tetap; zona HR dan RPE di Setting; rapikan copy; Deploy to Vercel, INSTALL-WITH-AI.md (rahasia diketik pengguna sendiri), AGENTS.md, Vercel CLI. Huawei tidak membuka HRV harian lewat API-nya (Health Sync sebagai jalan keluar). **1.0 Rilis:** jalur pembaruan fork lewat PR terjadwal, panduan pengguna lengkap, feature freeze, tag versi. Aturan saran tidak berubah tanpa sumber dan persetujuan pemilik. Fakta perangkat diverifikasi ke dokumentasi intervals.icu sebelum 0.17.
>
> 2026-10-28 (5): **0.15.2 dirilis, 0.15 Insight selesai** (tubuh & saran, aturan disetujui pemilik): check-in harian (nyeri shin, pegal, tidur, mood) yang hanya menurunkan saran tanpa berantai, ambang pribadi (HR berat 90% LTHR, baseline HRV & resting HR 30 hari) dengan status yang terlihat, ringkasan bulanan, bagian Tubuh di Insight. Bagian sinkron `checkins` dan cadangan v6. Berikutnya 1.0.
>
> 2026-10-28 (4): **0.15.1 dirilis** (tren kekuatan): volume ST per pola (set; kg × rep; detik tahan; rep tanpa beban) + beban session-RPE mingguan, heatmap otot 7/30 hari dengan otot jarang dilatih, tren PR dengan tahap rep/tempo/varian dan batas alat, tren kepatuhan lari & ST, kalender heatmap 12/26 minggu. Sesi mode latihan menyimpan rincian set. Berikutnya 0.15.2 tubuh & saran.
>
> 2026-10-28 (3): **0.15.0 dirilis** (tren lari): rute `/insight` dengan CTL/ATL/Form, km mingguan 80/20 (penanda > 30%, cutback, deload), easy run pace/HR/cadence, dan VDOT per minggu; grafik SVG sendiri dengan skala murni, ringkasan & "Lihat tabel". Insight mengambil aktivitas 182 hari dan wellness 84 hari (2 request per buka halaman). Berikutnya 0.15.1 tren kekuatan.
>
> 2026-10-28 (2): **spesifikasi 0.15 Insight** ([INSIGHT.md](INSIGHT.md)). Tujuan: menjawab pertanyaan jangka panjang (makin bugar, makin kuat, tetap bebas cedera?) lewat tampilan mingguan & bulanan; sampai 0.14 aplikasi memutuskan hari ini. Keputusan: **I1** grafik SVG sendiri dengan logika skala murni yang diuji; **I2** tanpa tab baru, rute `/insight` dari Profil ("Lihat tren") & kartu terkait; **I3** grafik hanya menampilkan data di 0.15.0 & 0.15.1, perubahan saran hanya di 0.15.2 dengan sumber & persetujuan pemilik; **I4** tanpa ACWR sebagai alarm cedera, tren beban memakai load intervals.icu (lari) & session-RPE (ST); **I5** baseline HRV hanya bila HRV tersedia, check-in harian jadi sinyal kesiapan subjektif utama; **I6** setiap grafik punya ringkasan `aria-label` dan "Lihat tabel", jalan di 375px, gelap/terang, reduced motion. Rilis: 0.15.0 tren lari, 0.15.1 tren kekuatan, 0.15.2 tubuh & saran. Offline & kirim workout tetap 1.0; kartu story tetap backlog P2.
>
> 2026-10-28: **0.14.3 dirilis** (temuan uji manual): program **mingguan fleksibel** menggantikan pencocokan ±1 hari (D2 baru), kalender menampilkan aktivitas di tanggal aslinya, "Sesi minggu ini" dengan rekomendasi hari ini, catatan akhir minggu yang lembut, geser dihapus. HRV tidak tampil karena jam tidak mengirimnya (bukan bug); sinyal yang tidak dikirim disembunyikan dan readiness menyebut dasarnya.
>
> 2026-10-27 (3): **0.14.2 dirilis, 0.14 Strength hidup selesai** (11 gerakan baru dari [movement-library-proposal-0.14.md](movement-library-proposal-0.14.md): Seated DB Curl, Hammer Curl, Lying DB Triceps Extension, Close-Grip Push-Up, Scapular Pull-Up, Band-Assisted Pull-Up, Standing DB Calf Raise, Seated Band Tibialis Raise, dan varian satu sisi Single-Leg DB RDL / Single-Leg Hip Thrust / Single-Arm DB Floor Press; gambar Dead Hang & Negative Pull-Up; peta otot per gerakan). Berikutnya 0.15 Insight.
>
> 2026-10-27 (2): **0.14.1 dirilis** (sesi ST: mode latihan + timer, session-RPE ke beban 7 hari / kepatuhan / Week Ledger, ST mengikuti fase program termasuk taper, aturan jeda 3 jam di hari yang sama, peta otot sesi dari SVG MIT). Berikutnya 0.14.2 Library & visual.
>
> 2026-10-27: **0.14.0 dirilis** (progresi dengan alat terbatas: batas beban, alat, PR, double progression, saran Gita, pengingat beli). Berikutnya 0.14.1 Sesi ST (mode latihan, session-RPE, fase program, aturan hari yang sama, peta otot sesi).
>
> 2026-10-26 (5): **keputusan 0.14** ([STRENGTH-HIDUP.md](STRENGTH-HIDUP.md) §6, D1–D8): coach bernama **Gita**; pengingat beli pada 80% gerakan per area; rentang rep tetap saat mentok Easy 10–15 / Moderate 8–12 / High 6–10; batas keamanan diusulkan dengan sumber dan disetujui di Prompt 1A; aturan concurrent lama tetap ditambah jeda ≥ 3 jam di hari yang sama; plyometric ditunda ke backlog P3; warna peta otot brand / brand-soft / subtle-strong; sumber SVG dipilih di Prompt 2. Baris §4.4, §4.6, §4.8 kini memakai tag 0.14.0 / 0.14.1 / 0.14.2.
>
> 2026-10-26 (4): rencana **peta otot** ditambahkan ke [STRENGTH-HIDUP.md](STRENGTH-HIDUP.md): 0.14.1 ringkasan otot per sesi, 0.14.2 peta otot per gerakan (`MuscleMap`, SVG anatomi MIT disalin dengan atribusi di `NOTICE.md`), dan 0.15 Insight heatmap otot mingguan/bulanan dari log ST.
>
> 2026-10-26 (3): **0.13.3 Hari H** ditambahkan setelah 0.13 selesai: atlet memilih Hari H dengan saran lama program (rekomendasi umum + data long run), pre-Base untuk Hari H yang jauh, dan arsip program. Rilis berikutnya tetap **0.14 Strength hidup**.
>
> 2026-10-26 (2): **0.13 Program hidup selesai** (0.13.0 kepatuhan & kalender, 0.13.1 program → generator & saran tahu rencana, 0.13.2 prediksi, saran zona, geser/lewati, hitung mundur) dan pindah ke §8. Rilis berikutnya **0.14 Strength hidup**. Sumber 2 prediksi (best effort intervals.icu) tidak dipakai: endpoint `GET /api/v1/athlete/{id}/pace-curves` ada di dokumentasi resmi, tetapi satuan `values` tidak dijelaskan dan data per detik jam tidak selalu bisa dipercaya (§6), jadi masuk backlog P2. Saran update zona memakai dua hasil lomba berbeda yang terpisah ≥ 14 hari.
>
> 2026-10-26: **spesifikasi 0.13 Program hidup selesai** ([PROGRAM-HIDUP.md](PROGRAM-HIDUP.md), menggantikan dokumen cakupan). Dirilis bertahap: 0.13.0 kepatuhan & kalender, 0.13.1 program → generator & saran tahu rencana, 0.13.2 prediksi, zona, geser/lewati, hitung mundur. Keputusan: **D1** prediksi memakai VDOT Daniels yang sama dengan zona, Riegel hanya pembanding. **D2** sesi selesai bila ada lari di tanggal rencana ±1 hari (WIB) dengan jenis cocok dan durasi atau jarak ≥ 80%, di bawahnya sebagian. **D3** kepatuhan dihitung di client lewat modul murni, aktivitas tetap diambil di server. **D4** long run dan sesi spesifik lomba tidak dibuat ulang lewat generator 30/45/60 menit, tetapi tampil sebagai kartu sesi program. **D5** geser/lewati tidak pernah otomatis dan tidak pernah menambah volume minggu berikutnya.
>
> 2026-10-23 (3): roadmap disetujui: **0.13 Program hidup**, **0.14 Strength hidup**, **0.15 Insight**, 1.0. ST dipisah menjadi rilis sendiri karena ST belum tereksplorasi untuk aplikasi hybrid athlete (masih prehab & pelengkap lari, belum dihitung sebagai beban dan belum mengikuti fase program). Insight bergeser dari 0.14 ke 0.15 dan kini mencakup tren volume ST. CI tidak lagi tercantum di 1.0 karena sudah ada sejak 0.12.0. Cakupan: [PROGRAM-HIDUP.md](PROGRAM-HIDUP.md), [STRENGTH-HIDUP.md](STRENGTH-HIDUP.md).
>
> 2026-10-23 (2): **0.12 Aman & tersinkron selesai** (0.12.0 CI + sandi aplikasi, 0.12.1 sinkron, 0.12.2 cadangan otomatis & perangkat kedua) dan pindah ke §8. Rilis berikutnya **0.13 Program hidup**. Enkripsi sisi klien tetap di backlog P2.
>
> 2026-10-23: spesifikasi **Aman & tersinkron** ditulis ([SYNC.md](SYNC.md)) dan menjadi rencana **0.12** (0.12.0 CI + sandi aplikasi, 0.12.1 sinkron, 0.12.2 cadangan otomatis & perangkat kedua). Tiga item backlog P0 (proteksi akses, sinkron data, CI) masuk 0.12. Enkripsi sisi klien tidak masuk 0.12 dan dicatat sebagai backlog opsional.
>
> 2026-10-22 (2): **0.11 Onboarding & deploy pribadi selesai** (0.11.0, 0.11.1, 0.11.2) dan pindah ke §8. Rilis berikutnya **0.12 Aman & tersinkron**. Isian awal VDOT dari lari terbaik masuk backlog P2.
>
> 2026-10-22: spesifikasi **Onboarding & deploy pribadi** disetujui ([ONBOARDING.md](ONBOARDING.md)) dan masuk sebagai **0.11** (0.11.0, 0.11.1, 0.11.2). Isi roadmap lama bergeser satu nomor: Aman & tersinkron → 0.12, Program hidup → 0.13, Insight → 0.14. Edit target & tanggal blok pindah dari 1.0 ke 0.11.
>
> 2026-10-21: 0.10.1 (logo, dedupe Huawei + Strava, split per km, pemilih waktu) dan 0.10.2 (akurasi split) adalah rilis perbaikan dari pemakaian harian. Urutan roadmap tidak berubah: berikutnya tetap **0.11 Aman & tersinkron**.
>
> Catatan urutan (2026-10-11): "Edit profil di aplikasi" dimajukan ke 0.8 atas permintaan pemilik, disimpan di perangkat dulu. Proteksi akses & sinkron database bergeser ke 0.10.
>
> 2026-10-12 (2): redesign visual dirilis sebagai **0.10.0-ui**, sehingga isi roadmap bergeser satu nomor (Aman & tersinkron → 0.11).
>
> 2026-10-12: 0.9 "Library & alat" selesai sebagai **Visual gerakan + perluasan library**. Rekomendasi berikutnya tetap 0.10 — log, Setting, dan pilihan gerakan kini makin berharga untuk disinkron & dilindungi.

### Setelah 1.0

Setelah 1.0 berlaku feature freeze (RELEASE-1.0 R7): rilis hanya perbaikan sampai rencana minor berikutnya disetujui pemilik. Butir di bawah adalah kandidat rilis minor itu (lihat kebijakan versi di §9). Perubahan logika latihan tetap butuh sumber dan test (§3).

| Prioritas | Fitur | Ukuran | Nilai untuk atlet | Catatan |
| --- | --- | --- | --- | --- |
| P2 | **Gerakan custom**: tambah gerakan sendiri + alat + rentang beban, tetap lewat validator | M | Library mengikuti alat baru tanpa menunggu developer | Butuh migrasi data (bagian `settings`) dan aturan kondisi tetap berlaku |
| P3 | **Pengingat/notifikasi** (web push) | L | Konsisten latihan | Butuh service worker push dan izin; tanpa server pihak ketiga |
| P3 | **Plyometric bersyarat**, progresi bertahap | M | Running economy membaik (Llanos-Lagos 2024, [REFERENCES](REFERENCES.md#kekuatan)) | Ditunda (D6, 2026-10-26): hanya bila shin splints nonaktif, dengan sumber dosis dan test |
| P3 | **Video singkat per gerakan** | M | Eksekusi lebih aman | Gambar awal/akhir sudah ada sejak 0.9; hanya dari sumber berlisensi bebas (§3) |
| P3 | **Lari trail/treadmill & cuaca** (panas → turunkan target pace) | M | Target realistis di cuaca tropis | Butuh sumber penyesuaian pace terhadap suhu/kelembapan |
| P3 | **Kalibrasi split vs Strava** (penghalusan GPS & skala jarak) dengan data mentah beberapa lari, target ±2 detik/km | S | Split sama dengan yang dilihat di Strava | Lihat [LIMITATIONS](LIMITATIONS.md#jam--data-latihan) |
| P1 | **Gambar untuk 9 gerakan sisa** & gerakan anti-rotasi | M | Detail teknik lengkap untuk prehab wajib (Clamshell, Tibialis Wall Raise) | free-exercise-db, wger, dan Wikimedia Commons tidak punya padanan (dicek 0.14.2); perlu foto sendiri |
| P2 | **Enkripsi sisi klien (opsional)**: passphrase + WebCrypto sebelum data dikirim ke database | M | Database pun tidak bisa membaca data kesehatan | [SYNC.md](SYNC.md) §4, §11 |
| P2 | **Best effort intervals.icu sebagai sumber kedua prediksi** (`GET /api/v1/athlete/{id}/pace-curves`, `type=Run`, `curves=90d`) | S | Perkiraan lebih yakin tanpa harus lomba | Satuan `values` belum jelas di skema API; perlu penyaring data jam yang rusak |
| P2 | **Isian awal VDOT dari lari terbaik 90 hari** di onboarding & Setting | S | Zona lari tepat tanpa harus ingat hasil lomba | Butuh data intervals.icu di client |
| P2 | **Milestone pull-up** dan gerakan baru otomatis aktif saat siap (mis. negative pull-up) | S | Progres ST terlihat seperti pace/VDOT di lari | Sebagian besar sudah tergantikan PR kemampuan (0.14.0) |
| P2 | **Skema "Kekuatan" 5–6 rep @ RPE 7** untuk ★ di fase Build | S | Beban relatif tinggi untuk running economy | Butuh persetujuan pemilik; ditinjau bila alat bertambah |
| P3 | **Saran ringkas satu baris di Generator Strength** | S | Konsisten dengan Generator Lari | |

### Sudah dikerjakan (dari backlog lama)

Disimpan sebagai riwayat; rinciannya di §4 dan CHANGELOG.

| Fitur | Versi |
| --- | --- |
| Proteksi akses (sandi aplikasi), CI GitHub Actions | 0.12.0 |
| Sinkron data ke Upstash Redis milik pengguna, cadangan otomatis | 0.12.1–0.12.2 |
| Edit profil di aplikasi (target lomba, tanggal mulai blok) | 0.11 |
| Kepatuhan program dari aktivitas intervals.icu | 0.13.0 |
| Program → generator ("Kerjakan sesi hari ini") | 0.13.1 |
| Prediksi waktu lomba (VDOT Daniels, Riegel pembanding) | 0.13.2 |
| Tangga progresi saat beban mentok (double progression) | 0.14.0 |
| ST mengikuti fase program, session-RPE ST, mode latihan ST, aturan lari + ST di hari yang sama | 0.14.1 |
| Grafik tren CTL/ATL/Form, km mingguan, cadence & pace easy run | 0.15.0 |
| Tren volume ST, heatmap otot | 0.15.1 |
| Check-in harian, ambang personal (LTHR, HRV, resting HR) | 0.15.2 |
| Mode offline, kontras non-teks | 0.16 |
| Kirim workout lari ke kalender intervals.icu, zona HR & RPE, copy `lib/` tanpa em dash | 0.17 |
| ✅ **Bagikan kartu story**: dikerjakan sebagai kartu mingguan Profil → PNG transparan story 1080×1920 / feed 1080×1350 (bukan RunTag `/activity/[id]` 1920×1280 seperti usulan lama) | 1.1.0 |

### Ide yang sengaja **tidak** dikerjakan

- **AI chat bebas sebagai generator.** Aturan cedera harus deterministik dan teruji; AI boleh dipakai untuk penjelasan, bukan untuk meresepkan beban.
- **Akun, multi-atlet, dan berbagi ke pelatih.** Satu deploy untuk satu orang; akun dan data bersama menambah risiko privasi untuk data kesehatan.
- **Program adaptif penuh (volume berubah otomatis dari kepatuhan).** Saran tidak boleh memaksa; versi aman adalah lewati sesi dan "Sesi minggu ini" (0.14.3), dengan keputusan tetap di tangan atlet.
- **Tab "Set Huawei" (pratinjau format set).** Diganti Kirim ke jam (0.17); format set tetap tersedia lewat tombol Copy Set.

## 8. Riwayat rilis singkat

| Versi | Tanggal | Tema |
| --- | --- | --- |
| 0.1 | 2026-09-28 | Fondasi: profil, intervals.icu, generator lari & ST, Demo Mode, PWA |
| 0.2 | 2026-09-29 | Periodisasi blok, pola lari baru, polesan mobile |
| 0.3 | 2026-09-29 | Saran mingguan (80/20, km, concurrent) |
| 0.4 | 2026-09-29 | Log sesi & progresi beban |
| 0.5 | 2026-10-05 | Redesign design system |
| 0.6 | 2026-10-05 | Tema terang/gelap, sistem warna, mode bebas, Program target |
| 0.7 | 2026-10-09 | Kalender aktivitas, saran ringkas, kondisi dropdown |
| 0.8 | 2026-10-11 | Halaman Setting: kondisi berbasis riset, zona VDOT, alat & beban, movement library; Log → Strength & Setting |
| 0.8.1 | 2026-10-11 | Saran ringkas di Generator Lari; navigasi Setting (smooth scroll, highlight, scroll spy) |
| 0.9 | 2026-10-12 | Gambar & detail teknik gerakan (free-exercise-db), 13 gerakan baru, titik tambat band |
| 0.10.0-ui | 2026-10-12 | Redesign "Tag": token dark-first, Archivo + Geist Mono, StatRow, Segment Skyline, Week Ledger, kontras tombol diperbaiki |
| 0.10.1 | 2026-10-16 | Logo "Forward H" (AppBar, ikon PWA, favicon); split per km dari stream (GPS bila jarak dibagi rata); aktivitas ganda Huawei + Strava dihitung sekali; pemilih waktu & pace di Setting |
| 0.10.2 | 2026-10-21 | Split per km akurat: data jarak bertangga, lonjakan, reset; ambang bergerak seperti Strava; validasi terhadap ringkasan aktivitas |
| 0.11.0 | 2026-10-22 | Onboarding (langkah 1, 2, 5–8, 10) + gate, profil dasar di Setting, JSON profil netral + migrasi pemilik, cadangan v3 |
| 0.11.1 | 2026-10-22 | Onboarding langkah 3 (cek koneksi intervals.icu di server), 4 (amankan deploy), 9 (pasang ke HP); pengingat "Belum selesai" di Setting |
| 0.11.2 | 2026-10-22 | Tur in-app 5 sorotan + Ulangi tur; strength tanpa alat (5 gerakan cadangan, pesan alat, test semua kombinasi); screenshot onboarding |
| 0.11.3 | 2026-10-23 | Pembaruan keamanan dependensi (Next.js 16.4.2, Vitest 5.0.5, Vite); popover tur lebih ringkas |
| 0.12.0 | 2026-10-23 | CI GitHub Actions; sandi aplikasi opsional (proxy, `/unlock`, sesi HMAC 90 hari, batas percobaan, Kunci perangkat ini) |
| 0.12.1 | 2026-10-23 | Sinkron opsional ke Upstash Redis milik pengguna: merge per bagian, log ber-id + tombstone, `rev`/`baseRev`, antrean belum terkirim, Setting › Sinkron & keamanan, status di AppBar & onboarding langkah 4 |
| 0.12.2 | 2026-10-23 | Cadangan otomatis harian (7 snapshot) + Riwayat cadangan & Pulihkan yang bisa dibatalkan; Sambungkan perangkat ini; disclaimer v2; README panduan Upstash |
| 0.13.0 | 2026-10-26 | Program hidup tahap 1: sesi rencana ber-id + override (disinkron per sesi), kepatuhan otomatis, rencana di kalender sepanjang program, ringkasan minggu di Profil |
| 0.13.1 | 2026-10-26 | Program hidup tahap 2: "Kerjakan sesi hari ini" (isian generator lari & ST dari rencana, kartu sesi program untuk long run & sesi spesifik lomba), saran hari ini terhadap rencana |
| 0.13.2 | 2026-10-26 | Program hidup selesai: perkiraan waktu lomba (VDOT, Riegel pembanding), hasil lomba tersimpan, saran update zona, geser/lewati sesi terlewat, hitung mundur & checklist minggu lomba |
| 0.13.3 | 2026-10-26 | Hari H dipilih atlet: kalender dengan saran lama program, kesiapan HM/FM, jarak antar maraton, panjang program variabel & pre-Base, arsip program |
| 0.16.0 | 2026-10-29 | Siap offline & teruji: service worker & mode offline, e2e Playwright di CI, axe & kontras non-teks, anggaran Lighthouse, CSP dengan nonce & header keamanan, pemeriksaan bundle, latihan pemulihan |
| 0.17.0 | 2026-11-01 | Terhubung & mudah dipasang: kirim workout lari ke kalender intervals.icu (lalu ke jam), zona HR & RPE di Setting, rapikan copy, tombol Deploy to Vercel, INSTALL-WITH-AI.md, AGENTS.md, Vercel CLI |
| 1.0.0-rc.1 | 2026-11-01 | Kandidat rilis 1.0: pembaruan lewat PR untuk salinan & fork, migrasi data berversi, lisensi MIT & NOTICE lengkap, berkas kontribusi, Tentang & versi |
| 1.0.0-rc.2 | 2026-11-02 | README baru, dasar ilmiah dengan label bukti, kredit, panduan pengguna & halaman Bantuan, keterbatasan, backlog setelah 1.0 |
| **1.0.0** | 2026-11-02 | **Rilis stabil pertama.** Feature freeze. Dokumen diselaraskan dengan kode, audit akhir ([RELEASE-1.0 §12](RELEASE-1.0.md#12-audit-akhir-100-2026-11-02)), video pratinjau |
| 1.1.0 | 2026-11-14 | Profil ringkas: saran Gita dilipat, carousel info Wellness, kartu "Minggu ini · lari", tombol Generate dihapus; ringkasan 7 hari & Week Ledger pindah ke Tren; bagikan kartu minggu ini sebagai PNG transparan (story/feed, teks terang/gelap, EN/ID) |
| 1.6.0 | 2026-12-04 | Layout tablet dan desktop untuk semua halaman, overlay panel/dialog, mode latihan terpusat; uji responsif 375 sampai 1920 px gelap dan terang |
| 1.5.0 | 2026-12-04 | Layout tablet dan desktop untuk shell (rail/sidebar), Profil, dan Lari; token layout; sheet jadi panel/dialog di desktop; ponsel tidak berubah |
| 1.4.1 | 2026-12-04 | Perbaikan: perangkat atau browser baru memulihkan data dari server (atau menawarkan impor/aktifkan sinkron) alih-alih mengulang onboarding; perangkat belum mapan tidak menulis ke server; ganti data di semua perangkat dengan snapshot dulu |
| 1.4.0 | 2026-12-03 | Setup program: wizard "Buat program" 6 langkah dengan hari disarankan dan jarak custom, tepat satu program aktif (nonaktif, susun ulang, duplikat, arsip, sinkron aktivasi), Laporan program (kelengkapan, total, bar mingguan, perkiraan, Catatan Gita) dan PNG rekap |
| 1.3.2 | 2026-12-03 | Perbaikan: pemilih Hari H tidak lagi menggambar baris kosong (aksesibilitas, mis. Februari 2027); spesifikasi 1.4.0 PROGRAM-SETUP |
| 1.3.1 | 2026-11-20 | Patch keamanan: Next.js 16.4.6 (advisory moderat 16.0.0 sampai 16.4.4), tanpa perubahan fitur |
| 1.3.0 | 2026-11-20 | Kartu "Minggu ini · latihan": total jam semua latihan, kolom lari/sepeda/strength, bar bertumpuk per olahraga dengan arsir indoor, pilihan kartu lari, ekspor PNG story/feed; penanda indoor dari intervals.icu; waktu per olahraga di Tren |
| 1.2.0 | 2026-11-14 | Bahasa Indonesia / English: tombol ganti bahasa di AppBar, semua teks app (UI, Gita, generator, program, insight, konten keselamatan) dalam dua bahasa, kamus bertipe tanpa dependensi, test paritas logika dan kecocokan angka konten keselamatan, e2e & axe di kedua bahasa |
| 0.15.2 | 2026-10-28 | Insight selesai, tubuh & saran: check-in harian (hanya menurunkan, tanpa berantai), ambang pribadi LTHR/HRV/resting HR, ringkasan bulanan, bagian Tubuh, sinkron `checkins` & cadangan v6 |
| 0.15.1 | 2026-10-28 | Insight tahap 2, tren kekuatan: rincian set di mode latihan, volume ST per pola & session-RPE, heatmap otot (jarang dilatih, ketuk otot), tren PR dengan tahap, kepatuhan mingguan, kalender heatmap |
| 0.15.0 | 2026-10-28 | Insight tahap 1, tren lari: rute `/insight` (tanpa tab baru), CTL/ATL/Form, km mingguan 80/20, easy run pace/HR/cadence, VDOT per minggu; grafik SVG sendiri dengan "Lihat tabel" |
| 0.14.3 | 2026-10-28 | Program mingguan fleksibel (sesi di hari apa pun dalam minggunya, Sesi minggu ini, catatan akhir minggu, tanpa geser), kalender di tanggal asli, sinyal wellness yang tidak dikirim jam disembunyikan & dasar readiness |
| 0.14.2 | 2026-10-27 | Strength hidup selesai: 11 gerakan baru (bisep, trisep, lats, betis, tibialis, varian satu sisi untuk gerakan mentok) dengan gambar free-exercise-db, gambar Dead Hang & Negative Pull-Up, relasi varian lebih sulit, peta otot per gerakan di detail gerakan; 56 gerakan |
| 0.14.1 | 2026-10-27 | Sesi ST: mode latihan layar penuh (centang per set, timer istirahat & tahan, layar tetap menyala), session-RPE (RPE × menit) ke beban 7 hari, kepatuhan & Week Ledger tanpa hitung dobel, ST mengikuti fase program (Peak maintenance, taper volume setengah, ST kaki terakhir ≥ 8 hari), jeda ≥ 3 jam lari + ST, peta otot sesi, cadangan v5 & sinkron `sessions` |
| 0.14.0 | 2026-10-27 | Strength hidup tahap 1: batas beban dari alat & keamanan (dengan persetujuan), item alat berbobot tetap, PR kemampuan (cadangan v4, sinkron), double progression saat mentok, saran Gita berangka, pengingat beli plat |

Detail tiap versi ada di [CHANGELOG.md](../CHANGELOG.md).

## 9. Cara memperbarui dokumen ini

### Kebijakan versi (sejak 1.0.0-rc.1)

Versi mengikuti [Semantic Versioning](https://semver.org/lang/id/) `MAYOR.MINOR.PATCH`:

| Naik | Kapan | Contoh |
| --- | --- | --- |
| **PATCH** (1.0.**1**) | Perbaikan bug, keamanan, dependensi, dan dokumen. Tanpa fitur baru dan tanpa langkah manual | Pesan error salah, celah CSP |
| **MINOR** (1.**1**.0) | Fitur yang kompatibel. Migrasi data **otomatis** boleh (lewat `lib/migrations/schema.ts`, idempoten, dengan fixture) | Grafik baru, setting baru |
| **MAYOR** (**2**.0.0) | **Hanya** bila pemilik deploy harus melakukan langkah manual (env wajib baru, setelan Vercel/GitHub, database baru) **atau** ada perubahan data besar yang tidak bisa dimigrasi otomatis tanpa risiko | Env wajib baru, format sinkron baru |

- Sebelum rilis besar ada prarilis `-rc.N` (prarilis tidak ditawarkan otomatis ke salinan; tag-nya bisa diisi manual di workflow pembaruan).
- Setiap rilis = tag `vX.Y.Z` yang sama dengan `version` di `package.json`, dan bagian `## [X.Y.Z] · tanggal · judul` di CHANGELOG. Push tag membuat GitHub Release (`release.yml`).
- Tindakan untuk pemilik deploy selalu ditulis di `### Langkah manual` di bagian rilis itu; workflow pembaruan mengangkatnya ke atas PR.
- Setelah 1.0 berlaku feature freeze (RELEASE-1.0 R7): hanya patch sampai rencana minor berikutnya disetujui.

### Langkah setiap rilis

Setiap kali ada rilis:

1. Naikkan versi di `package.json` dan `RELEASE_DATE` di `lib/app-info.ts`, lalu tambahkan entri di `CHANGELOG.md` (dengan `### Langkah manual` bila ada).
2. Di dokumen ini:
   - ubah tabel di bagian atas (versi, tanggal, jumlah test),
   - ubah status fitur di §4 (⬜ → 🟡 → ✅),
   - hapus keterbatasan yang sudah teratasi di §6,
   - pindahkan item roadmap yang selesai di §7 ke §8.
3. Perbarui baris versi/roadmap di `README.md`, galeri di `docs/GUIDE.md` bila tampilan berubah, dan [LIMITATIONS.md](LIMITATIONS.md) bila keterbatasan berubah.
4. Bila movement library berubah: putuskan media di `scripts/audit-movement-media.mjs`, isi `lib/movements/media.ts`, lalu jalankan `node scripts/audit-movement-media.mjs` dan `node scripts/fetch-movement-media.mjs`.

Saat mengusulkan fitur baru, tambahkan barisnya di backlog §7 dengan prioritas, ukuran, dan nilai untuk atlet, lalu pastikan tidak melanggar aturan di §3.
