# Logika Latihan

Dokumen ini menjelaskan **semua aturan** yang dipakai generator dan sistem saran, beserta dasar ilmiahnya. Setiap aturan WAJIB dijaga oleh validator dan unit test. Aturan-aturan ini tidak hanya ditulis di dokumentasi.

- [1. Aturan dasar & kondisi atlet](#1-aturan-dasar--kondisi-atlet)
- [2. Generator lari](#2-generator-lari)
- [3. Generator strength training](#3-generator-strength-training)
- [4. Periodisasi & variasi](#4-periodisasi--variasi)
- [5. Saran hari ini](#5-saran-hari-ini)
- [6. Progresi beban](#6-progresi-beban)
- [7. Program target (5K / 10K / HM / FM)](#7-program-target-5k--10k--hm--fm)
- [8. Referensi](#8-referensi)
- [9. Setting: kondisi, zona, alat & gerakan](#9-setting-kondisi-zona-alat--gerakan)
- [10. Gerakan tambahan & media (0.9, 0.14.2)](#10-gerakan-tambahan--media-09-0142)
- [11. Strength tanpa alat (0.11.2)](#11-strength-tanpa-alat-0112)
- [12. Kirim ke jam (0.17)](#12-kirim-ke-jam-017)

---

## 1. Aturan dasar & kondisi atlet

Default berasal dari [`config/athlete-profile.json`](../config/athlete-profile.json). Kondisi, zona lari, alat, dan pilihan gerakan bisa diubah di halaman **Setting** (disimpan di perangkat) — lihat [bagian 9](#9-setting-kondisi-zona-alat--gerakan).

**Aturan umum — selalu berlaku, apa pun kondisinya:**
- Hanya gerakan dari **movement library** yang dipilih di Setting.
- **RPE ≤ 7** di semua set. Sejak 0.17 RPE ST per level bisa diubah di Setting › Zona dalam rentang 4–7 (bawaan Easy 5, Moderate 6, High 7); minggu deload turun satu, minimal 5, tidak pernah naik dari nilai pengguna. Batas 7 tetap dijaga `sanitizeStrength`.
- Beban tidak pernah melebihi batas library, dan (bila berat handle/batang sudah diisi) selalu bisa dirakit dari plat yang ada.
- Long run program naik ≤ 10% dan ≤ 2 km per minggu; peringatan bila km mingguan naik > 30%; distribusi 80/20.

**Aturan kondisi — aktif hanya bila kondisinya dinyalakan** (katalog lengkap & sumbernya di [bagian 9](#9-setting-kondisi-zona-alat--gerakan)):

| Kondisi default atlet | Konsekuensi di generator |
| --- | --- |
| Anterior pelvic tilt / hiperlordosis | **Spine-Friendly Protocol**: pola axial loading berat tanpa tumpuan (conventional deadlift, back squat, front squat, good morning, dll.) diblokir. **Dead Bug** (anti-ekstensi) wajib di Lower & Full Body. |
| Riwayat shin splints | **Tibialis Wall Raise + Eccentric Calf Raise wajib** di setiap sesi Lower & Full Body. Pengingat cadence & tanda bahaya nyeri tulang kering di lari. |
| Overpronation / crossover gait | Minimal satu gerakan **stabilitas panggul** (Lateral Band Walk / Clamshell) di Lower & Full Body. Pengingat cadence 175–180 SPM dan cue "rel kereta" di setiap workout lari. |
| Jeda sebelum MCU | Catatan jeda 24–48 jam dari latihan beban berat sebelum tes darah. |

**Zona HR (0.17, [`lib/hr-zones.ts`](../lib/hr-zones.ts)).** Model 5 zona dengan batas atas Z1–Z4 dalam bpm. Sumbernya dipilih di Setting › Zona:

| Sumber | Z1 | Z2 | Z3 | Z4 | Z5 | Dasar |
| --- | --- | --- | --- | --- | --- | --- |
| **Bawaan** | < 130 | 130–139 | 140–159 | 160–170 | ≥ 171 | Angka konservatif generator sejak 0.8 (Easy < 140, Tempo 160–170) |
| **Dari LTHR** | < 85% | 85–89% | 90–94% | 95–99% | ≥ 100% | Zona lari Friel (Triathlete's Training Bible, 2016) |
| **Dari HR maks** | < 60% | 60–69% | 70–79% | 80–89% | ≥ 90% | Lima zona %HRmax (Edwards, The Heart Rate Monitor Book, 1993) |
| **Manual** | isi sendiri | | | | | Batas naik ketat, tiap zona ≥ 3 bpm, 80–230 bpm |

- LTHR dan HR maks terisi awal dari pengaturan lari intervals.icu (`sportSettings[].lthr`, `max_hr`), bisa diubah. Pengaturan yang tidak valid atau belum lengkap memakai bawaan.
- Target di generator: pemulihan/jalan/jog `< Z2 bawah`, **Easy `< Z3 bawah`**, **Tempo dan Norwegian 4×4 = Z4**, Mini interval dan 15/15 `≥ Z4 bawah`, jog 15/15 "turun ke" batas Easy. Catatan "Jaga HR < X" dan detail sesi Easy/long run program memakai batas Easy yang sama. Workout yang dikirim ke jam membawa HR sebagai catatan (§12).
- **Zona tidak mengubah saran.** Ambang lari berat tetap 90% LTHR atau 155 bpm (§5 Ambang pribadi); readiness, 80/20, dan check-in tidak membaca zona. Keputusan RELEASE-1.0 §11 #1, dijaga `zones-effective.test.ts`.
- Profil JSON boleh berisi `maxHr`/`hr` per zona pace (contoh lama); nilai itu tidak dipakai.

## 2. Generator lari

Kode: [`lib/generator/run.ts`](../lib/generator/run.ts). Durasi total selalu **tepat** sama dengan pilihan (30/45/60 menit).

| Level | Pola (dipilih acak dengan seed) | Target |
| --- | --- | --- |
| **Easy** | Continuous Z2 · Run-walk 4'/1' · Z2 + cadence drill (1' fokus cadence / 2' normal) | Pace easy, **HR < 140**, RPE 3–4 |
| **Moderate** | Tempo continuous · Tempo terputus (2–3 blok) · Cruise interval (jeda 1') · Progression run (Z2 → tempo tanpa jeda) | Pace 6:15–6:30/km, **HR 160–170**, RPE 6–7 |
| **High 30'** | Mini interval 1'/1', 2'/2', 3'/2', atau 30"/30". Jumlah repetisi dihitung supaya muat | Pace 5:15–5:35/km, RPE 7–8 |
| **High 45'/60'** | Norwegian 4×4 (4' kerja / 3' jog) · 15/15 (set 20 × 15" cepat / 15" jog, 3' jog antar set) | 4×4 @ 5:50/km · 15/15 @ pace mini interval |

**Target cadence personal:** generator membaca rata-rata cadence lari 14 hari terakhir dari intervals.icu. Jika di bawah 175 SPM, target sesi = rata-rata + 5% (maksimal 180). Jika sudah ≥ 175, pesannya "pertahankan". Cadence dari API yang tercatat per kaki (< 120) otomatis dikali 2.

**Format keluaran:**
- Teks list ringkas (tanpa tabel) untuk deskripsi Strava/catatan HP.
- Format "Set" ala Huawei Health, contohnya `Set 1: Run [4:00, Pace 5:50] & Rest [3:00] × 4`.

## 3. Generator strength training

Kode: [`lib/generator/strength.ts`](../lib/generator/strength.ts). Validator: [`lib/generator/validate.ts`](../lib/generator/validate.ts).

| Aturan | Detail |
| --- | --- |
| Intensitas | Easy RPE 5 · Moderate RPE 6 · High RPE 7. **RPE tidak pernah > 7.** |
| Beban | Easy = sepertiga bawah rentang library, Moderate = tengah, High = sepertiga atas. Rentang library adalah **titik awal**; batas atasnya = batas atas library (aturan lama) atau, sejak 0.14.0 setelah persetujuan, min(batas alat, batas keamanan). Lihat bagian 9 "Batas beban". |
| Lower & Full Body | Gerakan wajib dari kondisi aktif (default: Tibialis Wall Raise + Eccentric Calf Raise + Dead Bug + stabilitas panggul). |
| Upper Pull | Selalu diawali progresi pull-up (Dead Hang, lalu Negative Pull-Up jika sudah diaktifkan) selagi grip masih segar. |
| Durasi | Jumlah gerakan dan set diatur supaya estimasi waktu ±2 menit dari target. Waktu yang tersisa diisi gerakan stabilitas/prehab. Bila gerakan wajib membuat sesi terlalu padat, aksesori boleh tinggal 1 set. Bila gerakan aktif di Setting terlalu sedikit untuk mengisi durasi, sesi ditandai **lebih pendek** (tidak diisi volume berlebih). |
| Urutan | Pemanasan (mobilitas) → aktivasi panggul → gerakan utama → aksesori → prehab → pendinginan. |

**Pembuat pola dan validator dipisah.** Setelah pola dibuat, sanitizer membuang gerakan yang tidak terdaftar atau terlarang, lalu meng-clamp RPE dan beban. Validator kemudian memeriksa semua aturan di atas. Bila ada pelanggaran, generator melempar error, dan test akan gagal.

## 4. Periodisasi & variasi

Kode: [`lib/generator/block.ts`](../lib/generator/block.ts).

**Blok 4 minggu** dihitung dari `training.blockStart`: minggu 1–3 normal, lalu minggu 4 deload.

| | Minggu normal | Minggu deload |
| --- | --- | --- |
| RPE ST | Sesuai level | Turun 1 (minimal 5) |
| Beban | Sesuai level | Turun satu tingkat |
| Set gerakan utama | Sesuai level | Dikurangi 1 (Moderate/High) |
| Progresi beban | Aktif | Ditunda |
| Lari | Normal | Catatan untuk menurunkan intensitas |

**Variasi sistematis, bukan acak:**
- **Gerakan utama ★** (multi-joint) **dikunci selama satu blok** supaya progres terukur, dan berganti otomatis saat blok baru dimulai.
- **Aksesori** berputar setiap kali **Variasi lain** ditekan.
- **Skema rep** berputar antar sesi (undulating): Volume 12–15, Standar 10–12, Tegangan 8–10. Easy tidak memakai Tegangan, dan High tidak memakai Volume.
- Tombol **Variasi lain** selalu menghasilkan workout yang berbeda dari yang sedang tampil.

## 5. Saran hari ini

Kode: [`lib/coach.ts`](../lib/coach.ts) dan [`lib/readiness.ts`](../lib/readiness.ts). Semua saran **non-blokir**. Tombol aksinya hanya pernah menurunkan pilihan, tidak pernah menaikkan.

| Aturan | Pemicu | Saran |
| --- | --- | --- |
| **Readiness** | HRV < 85% rata-rata 7 hari · resting HR ≥ rata-rata + 5 bpm · long run (≥ 12 km / ≥ 75') atau sesi berat kemarin. Sejak 0.14.3 aturan HRV/resting HR hanya dipakai bila sinyalnya tersedia (lihat bawah) | Turun satu level, sekali saja (tidak berantai) |
| **80/20** | ≥ 2 lari berat dalam 7 hari. Lari dianggap berat bila HR ≥ 155, namanya berisi tempo/interval/4×4, atau pace ≤ 6:30/km tanpa HR | Lari: Easy |
| **Progresi jarak** | km lari 7 hari naik > 30% dibanding 7 hari sebelumnya (basis ≥ 5 km) | Lari: 30' + sisa km aman |
| **Setelah ST kaki** | Sesi ST bernama Lower/Full/Leg/Squat/… kemarin atau hari ini, atau sesi mode latihan Lower/Full Body (0.14.1) | Lari: maksimal Moderate |
| **Hari yang sama** (0.14.1, D5) | Lari dan ST di hari yang sama: tercatat, sesi program hari ini, sesi mode latihan, atau generator yang sedang dibuka. Diam bila keduanya sudah tercatat | Jeda minimal 3 jam (Schumann dkk. 2022). Tidak mengubah isian |
| **Setelah lari berat** | Lari berat atau long run kemarin atau hari ini | ST: Upper Pull/Push |

Kartu "7 hari terakhir" di halaman Profil juga menampilkan bar distribusi easy/berat (dengan garis acuan 80%) dan persentase perubahan km.

Saran dihitung di server dari intervals.icu; sesi mode latihan tersimpan di perangkat, jadi klien menambahkannya (`withStSessions`): ST kaki lokal memicu "Setelah ST kaki" bila belum ada, dan aturan hari yang sama memakai ringkasan `todayDone` dari server.

### Sinyal wellness yang tidak dikirim jam (0.14.3)

Kode: [`lib/wellness-signals.ts`](../lib/wellness-signals.ts), [`lib/readiness.ts`](../lib/readiness.ts).

- Sinyal HRV, resting HR, tidur, dan CTL/ATL yang **tidak punya nilai sama sekali dalam 14 hari terakhir** dianggap tidak tersedia. Wellness diambil 14 hari; baseline readiness tetap 7 hari.
- Sinyal tidak tersedia: barisnya tidak ditampilkan di kartu Wellness dan aturan readiness-nya dilewati.
- Readiness menyebut dasarnya, mis. "Kesiapan dihitung dari resting HR dan sesi kemarin." Tanpa HRV dan resting HR: "Data HRV dan resting HR dari jam belum ada, jadi kesiapan hanya dihitung dari sesi kemarin."
- Integrasi Huawei di intervals.icu tidak mengirim HRV (pengumuman resmi di forum intervals.icu mencantumkan steps, tidur, resting HR, berat, VO2max). Kode membaca `hrv` (rMSSD) lalu `hrvSDNN`.

### Check-in harian (0.15.2)

Kode: [`lib/checkin.ts`](../lib/checkin.ts). Aturan disetujui pemilik 2026-10-28. Isian opsional (nyeri shin 0–10, pegal 0–10, kualitas tidur 1–5, mood 1–5), sekali per hari; "Lewati hari ini" tidak menanyakan lagi.

| Pemicu | Saran | Sumber / alasan |
| --- | --- | --- |
| Nyeri shin ≥ 4/10 | Lari maks **Easy** hari itu (tanpa quality) + catatan prehab (Tibialis Wall Raise, Eccentric Calf Raise) | Pain-monitoring model membolehkan ≤ 5/10 untuk **tendon** (Silbernagel 2007). Shin splints (MTSS) berada di kontinum stres tulang yang butuh nyeri mendekati nol (Winters 2013), jadi ambangnya lebih ketat |
| Nyeri shin ≥ 6/10 | Lari maks Easy **30 menit**, pertimbangkan istirahat atau jalan; bila menetap atau memburuk beberapa hari, periksakan ke tenaga profesional. ST: Upper didahulukan | Sama, ditambah nyeri tinggi sebagai tanda waspada stres tulang |
| Pegal ≥ 7/10 | Turun satu level (lari & ST) | Ukuran subjektif lebih peka terhadap beban latihan dibanding ukuran objektif (Saw dkk. 2016); kuesioner wellness pegal/tidur/mood (McLean dkk. 2010; Hooper & Mackinnon 1995) |
| Tidur ≤ 2/5 | Turun satu level (lari & ST) | Sama |
| Mood | Catatan saja | |

- Angka 4/6/7/2 adalah **default aplikasi** yang sengaja konservatif. Literatur wellness biasanya memakai perubahan terhadap kebiasaan pribadi (z-score), belum dipakai di sini.
- Semua aturan **hanya menurunkan** dan tidak memblokir. "Turun satu level" dari check-in dan readiness **tidak berantai**: berapa pun pemicunya, hasilnya turun satu level dari pilihan/rencana (`suggestFor`). Batas maks Easy/30 menit berlaku sendiri. Lomba tidak pernah diturunkan.
- Dasar kesiapan menyebut check-in bila ada ("Kesiapan dihitung dari resting HR, check-in, dan sesi kemarin.").

### Ambang pribadi (0.15.2)

Kode: [`lib/thresholds.ts`](../lib/thresholds.ts). Aturan disetujui pemilik 2026-10-28.

| Ambang | Umum (sebelumnya) | Pribadi | Syarat aktif | Sumber |
| --- | --- | --- | --- | --- |
| HR lari berat | 155 bpm | **90% LTHR** lari dari intervals.icu (`sportSettings[].lthr`) | LTHR lari diisi di intervals.icu | Zona HR lari dari LTHR (Friel): di bawah zona 3 = intensitas rendah dalam model 3 zona (Seiler 2010) |
| Penurunan HRV | HRV hari ini < 85% rata-rata 7 hari | Rata-rata 7 hari ln rMSSD < rata-rata 30 hari − **0,5 SD** (smallest worthwhile change) | ≥ 30 hari bernilai HRV dalam 60 hari **dan** HRV dikirim jam | Plews dkk. 2012, 2013 |
| Kenaikan resting HR | ≥ rata-rata 7 hari + 5 bpm | Hari ini ≥ rata-rata 30 hari + maks(**1 SD**, 3 bpm) | ≥ 30 hari bernilai resting HR | Rentang normal pribadi, analog dengan HRV (usulan aplikasi, dasar lebih lemah) |

- Server menandai setiap aktivitas dengan ambang HR pribadi (`hardHrBpm`), jadi coach, kepatuhan, kalender, dan Insight memakai angka yang sama. Hanya angka LTHR (dan sejak 0.17 HR maks, untuk isian Setting) yang di-cache di memori proses (1 jam).
- Zona HR dari Setting › Zona (0.17, §1) **tidak** menggantikan ambang ini; zona hanya untuk target workout dan tampilan.
- Wellness readiness diambil 60 hari. Status tampil di kartu Wellness dan Insight bagian Tubuh: "ambang pribadi aktif sejak …" atau "masih memakai ambang umum (12 dari 30 hari data)". Sinyal yang tidak dikirim jam (0.14.3) disebut dan aturannya tidak dipakai.

### Session-RPE ST (0.14.1)

Kode: [`lib/st-session.ts`](../lib/st-session.ts), [`lib/workout-state.ts`](../lib/workout-state.ts), [`lib/week-ledger.ts`](../lib/week-ledger.ts).

| Aturan | Detail |
| --- | --- |
| Beban | **RPE sesi (0–10, skala CR-10) × durasi menit** = AU (Foster dkk. 2001). Durasi terisi dari timer mode latihan dan bisa diubah |
| Beban 7 hari | `weekStats`: jumlah sesi ST, menit, dan beban AU 7 hari. AU **tidak dijumlahkan** dengan `trainingLoad` intervals.icu karena skalanya berbeda; ditampilkan sendiri di kartu 7 hari |
| Dedupe | Sesi lokal dan aktivitas `strength` intervals.icu dianggap satu sesi bila **tanggal WIB sama** dan jam mulai selisih **≤ 2 jam** (atau salah satunya tanpa jam). Satu sesi lokal satu aktivitas (selisih terkecil). Pasangan dihitung sekali memakai sesi lokal; aktivitas tanpa pasangan tetap dihitung, tanpa AU ("sesi tanpa RPE") |
| Kepatuhan | Sesi mode latihan di minggu yang sama (0.14.3): set dicentang ≥ 80% rencana → terpenuhi, di bawahnya → sebagian (dengan rasio). Sesi yang dimulai dari sesi program itu diutamakan. Aktivitas yang sudah berpasangan dan log ★ di tanggal sesi lokal tidak dihitung lagi |
| Week Ledger | Baris ST per sesi, mis. `Senin · ST Lower` dengan `45'`; aktivitas tanpa pasangan `ST` dengan waktu geraknya. Total tetap km lari |
| Log ★ | Mode latihan menulis satu entri log per ★ dari set terakhir (sama dengan "Catat sesi"), jadi progresi & PR tetap satu sumber |
| Data | Sinkron bagian `sessions` (tombstone 90 hari), cadangan v5. Sesi yang sedang berjalan hanya di perangkat (`st-active`) |

### Saran terhadap sesi rencana (0.13.1)

Bila ada program aktif dan sesi lari yang direkomendasikan untuk hari ini ("Sesi minggu ini", 0.14.3), saran dihitung **terhadap rencana**, bukan terhadap pilihan di generator ([PROGRAM-HIDUP.md](PROGRAM-HIDUP.md) §4.5). Karena basisnya tetap rencana, menerapkan saran tidak membuatnya turun lagi (tidak berantai). Hasilnya hanya berisi nilai yang lebih ringan dari rencana; tanpa rencana, aturan di atas berlaku persis seperti sebelumnya.

| Pemicu | Sesi rencana | Saran |
| --- | --- | --- |
| Readiness rendah | Quality | Turun satu level, durasi sama |
| Readiness rendah | Easy / recovery | Tidak ada (easy tidak diturunkan) |
| Readiness rendah | Long run | ±75% jarak rencana (dibulatkan 0,5 km), seluruhnya pace easy |
| 80/20 terlampaui | Quality | Easy |
| Kenaikan km > 30% | Lari 30/45/60' | Maksimal 30' |
| Kenaikan km > 30% | Long run | Ditahan di jarak long run minggu lalu bila lebih pendek |
| Setelah ST kaki | Quality High | Maksimal Moderate |
| Apa pun | Lomba | Tidak ada saran |

Beberapa pemicu sekaligus → yang paling ringan. Kartu saran di Profil menulis `Rencana: Tempo 45'. Saran: Easy 30'.` dengan alasan di dropdown; **Terapkan** membuka generator dengan versi yang diturunkan, atau kartu long run dengan jarak yang dipendekkan. Strip saran di Generator Lari (bila dibuka dari program) memakai aturan yang sama, dan tombol **Gunakan** hanya menurunkan isian saat ini.

## 6. Progresi beban

Kode: [`lib/progression.ts`](../lib/progression.ts). Penyimpanan: [`lib/training-log.ts`](../lib/training-log.ts).

Setelah sesi ST, atlet mencatat **beban, rep set terakhir (atau detik), dan RPE** untuk setiap gerakan ★. Rekomendasi sesi berikutnya:

| Kondisi sesi terakhir | Rekomendasi |
| --- | --- |
| 2 sesi berturut-turut mencapai batas atas rep dengan RPE ≤ target | **Naik** satu langkah (1 kg untuk rentang ≥ 10 kg, 0,5 kg untuk ≥ 3 kg, 0,25 kg untuk rentang di bawahnya) |
| Baru 1 sesi tuntas | Tahan ("1/2 sesi tuntas") |
| RPE di atas target | Tahan |
| RPE > target + 1 | **Turun** satu langkah |
| Sudah di batas atas (library, alat, atau keamanan) | Tahan, dengan alasan batas mana yang menahan. Progresi dilanjutkan lewat rep atau tempo. |
| Gerakan tahan (Dead Hang, Farmer's Hold) | +5 detik, maksimal 60 |
| Gerakan band | Naik ke band berikutnya (Light → Medium) |
| Minggu deload | Progresi ditunda. Sesi deload tidak dipakai sebagai basis. |

Rekomendasi diterapkan ke workout lalu **tetap di-clamp ke batas atas yang berlaku** (rentang library, atau sejak 0.14.0 min(batas alat, batas keamanan)), sehingga aturan beban maksimal tidak pernah bisa dilanggar. Beban terakhir dari log dipakai apa adanya dan naik satu langkah beban yang bisa dirakit, jadi tidak ada lompatan saat aturan baru aktif. Gerakan ★ tanpa log memakai **PR terbaru** sebagai titik awal (beban yang bisa dirakit ≤ PR). Data log dan PR disimpan di localStorage perangkat, ikut cadangan v4, dan disinkron per entri.

**PR kemampuan (0.14.0):** entri gerakan library, beban, set & rep (boleh tidak diketahui), tanggal, sumber manual atau log. PR dari log terdeteksi otomatis saat sesi mengalahkan PR terbaik (beban, lalu rep).

### Double progression & saran Gita (0.14.0)

Kode: [`lib/progression.ts`](../lib/progression.ts). Hanya berlaku saat aturan batas beban aktif; sebelum persetujuan atau saat "Batasi ke rentang awal library" nyala, aturan 2-for-2 di atas berlaku tanpa perubahan. Spesifikasi: [STRENGTH-HIDUP.md](STRENGTH-HIDUP.md) §3c–e, D1–D3.

| Aturan | Detail |
| --- | --- |
| Syarat naik | Dua sesi terakhir (bukan deload) di ujung atas rep dengan **RPE ≤ target sesi − 1**. Berlaku juga untuk gerakan tahan (+5 detik) dan band |
| Mentok | Beban terakhir di batas alat atau batas keamanan, dan tidak ada beban lebih berat yang bisa dirakit |
| Rentang tetap (D3) | Gerakan mentok keluar dari rotasi skema rep: Easy 10–15, Moderate 8–12, High 6–10 rep (satuan per kaki/sisi dipertahankan). RPE tetap ≤ 7 |
| Urutan | 1) rep sampai ujung atas rentang; 2) dua sesi tuntas → tempo/jeda (turun 3 detik, jeda 2 detik di bawah); 3) dua sesi tuntas dengan tempo → varian satu sisi yang lebih sulit |
| Varian | Dari relasi `harderVariant` di META, hanya gerakan library yang tersedia dan lolos kondisi aktif: Barbell Squat → Rear-Foot-Elevated Split Squat, Reverse Lunge → Rear-Foot-Elevated Split Squat. Tanpa varian: tetap tempo dan saran menyebutnya. Varian yang sudah ada di sesi tidak dibuat dobel |
| Waktu berlaku | Tempo boleh di tengah blok. Ganti ★ ke varian mulai blok berikutnya (mode bebas: langsung). Varian mulai dari titik awal rentang library-nya |
| Alat bertambah | Batas naik → tidak mentok lagi → progresi beban jalan otomatis dan rotasi rep kembali |
| Log | Entri baru mencatat `tempo` dan `variantOf`; entri lama dibaca sebagai tanpa tempo, bukan varian |
| Saran Gita (D1) | Setiap saran menyebut alasannya dengan angka, mis. "2 sesi terakhir RPE 5 di 12 rep (target RPE 6), beban sudah di batas alat 20 kg. Tambah tempo: turun 3 detik, jeda 2 detik di bawah." Tampil di kartu gerakan dan detail gerakan. Tidak pernah memblokir |

### Pengingat beli plat (0.14.0)

Kode: [`lib/buy-reminder.ts`](../lib/buy-reminder.ts).

- Per area: lower, upper push, upper pull.
- Muncul bila ≥ 80% gerakan berbeban yang aktif di area itu mentok di **batas alat** (batas keamanan tidak dihitung), masing-masing dua sesi terakhir di ujung atas rep dengan RPE ≤ target − 1 (D2).
- Isi: sepasang plat dari berat umum (0,5 / 1 / 1,25 / 2 / 2,5 / 5 kg) yang membuka progresi untuk gerakan terbanyak; seri → paling ringan. Contoh: "Sepasang plat 2,5 kg membuka progresi untuk 4 gerakan lower." Tanpa tautan toko.
- Dihitung dari data saja. "Tutup pengingat" menyimpan tanda tangan syaratnya (daftar gerakan + batas); pengingat muncul lagi hanya bila syaratnya baru terpenuhi.

## 7. Program target (5K / 10K / HM / FM)

Kode: [`lib/program.ts`](../lib/program.ts). Halaman **Program**.

| Target | Panjang standar | Taper | Long run puncak | Quality fase Peak |
| --- | --- | --- | --- | --- |
| PB 5K | 8 minggu | 1 minggu | 10 km | Interval 5×800 m @ pace mini interval |
| PB 10K | 10 minggu | 1 minggu | 14 km | Interval 4×1 km @ pace mini interval |
| Half Marathon | 12 minggu | 2 minggu | 18 km | Race pace 3×2 km |
| Full Marathon | 16 minggu | 3 minggu | 30 km | Norwegian 4×4 + long run dengan 3 km terakhir di race pace |

Sejak 0.13.3 panjang program mengikuti Hari H yang dipilih atlet (lihat "Hari H & saran lama program" di bawah); panjang standar adalah titik acuan dan tetap menghasilkan program yang sama seperti sebelumnya.

- **Fase:** Base (fartlek ringan) → Build (tempo) → Peak (spesifik lomba) → Taper (strides, volume turun). Minggu terakhir adalah minggu lomba dengan sesi sharpener.
- **Long run:** naik ≤ 10% **dan** ≤ 2 km per minggu. Setiap minggu ke-4 ada cutback ±75% tanpa sesi berat. Long run awal diambil dari long run terjauh 30 hari terakhir di intervals.icu (maksimal 75% puncak).
- **Pace:** zona easy/tempo/interval dari profil, sedangkan race pace = target waktu ÷ jarak. Target default diambil dari `targets.raceTargets` di profil (Sub-30m 5K, Sub-1h 10K, Sub-3h HM).
- **Jadwal:** Selasa quality, Kamis easy, (Jumat recovery bila 4×/minggu), Minggu long run. ST di Senin (Lower/Full) & Rabu (Upper), tidak sehari sebelum quality atau long run. Isi ST mengikuti fase (0.14.1, lihat di bawah).
- **Peringatan (non-blokir):**
  - FM dengan long run terjauh < 12 km.
  - Target pace jauh lebih cepat dari zona tempo.
  - Long run puncak > 55% volume mingguan pada 3 lari/minggu (sarankan 4×).

### Kepatuhan program mingguan (0.13.0, model mingguan 0.14.3)

Kode: [`lib/program/compliance.ts`](../lib/program/compliance.ts), [`lib/program/sessions.ts`](../lib/program/sessions.ts). Spesifikasi: [PROGRAM-HIDUP.md](PROGRAM-HIDUP.md) D2 (2026-10-28), §3–§4.1.

| Aturan | Detail |
| --- | --- |
| Sesi rencana | Setiap sesi punya id `{programId}:{minggu}:{hari}:{jenis}`; `programId` = jarak lomba + Senin mulai. Hari di rencana adalah **hari disarankan**. Sesi ST mengikuti jadwal di atas: Senin Lower/Full & Rabu Upper; sejak 0.14.1 taper sebelum minggu lomba tetap 2× ringan dan minggu lomba hanya Upper ringan |
| Minggu | Senin sampai Minggu (WIB). Sesi dipenuhi oleh aktivitas di **minggu kalender yang sama**, hari apa pun. Aktivitas minggu lain tidak dihitung |
| Pencocokan | Satu aktivitas untuk satu sesi. Urutan: kecocokan jenis (quality ↔ lari berat, long run ↔ jarak ≥ 80%, easy ↔ lari tidak berat; ST ↔ sesi dari sesi program itu, lalu tipe Lower/Upper cocok, lalu log/aktivitas), lalu hari disarankan terdekat, lalu tanggal. Lari lain di hari yang sama dengan aktivitas utama dijumlah |
| Terpenuhi | Jenis cocok dan durasi **atau** jarak ≥ 80% rencana. Long run & lomba memakai jarak. Aktivitas tanpa durasi & jarak (salinan Strava kosong) dianggap memenuhi karena tidak terukur. Tanggal aktual dicatat ("dipenuhi Rabu") |
| Sebagian | Ada aktivitas tapi < 80%, quality (selain strides/sharpener ringan) dikerjakan tanpa lari berat, atau ST < 80% set |
| Lebih berat | Easy/recovery yang aktivitasnya tergolong berat (`isHardRun`, ambang yang sama dengan saran): tetap terpenuhi, diberi catatan, dan sudah ikut hitungan 80/20 |
| Belum | Tanpa aktivitas cocok. Tidak ada "terlewat", tidak ada merah, tidak ada streak |
| Status minggu | Terpenuhi bila semua sesi yang tidak dilewati terpenuhi; selain itu sebagian |
| ST | Sesi mode latihan (set ≥ 80% → terpenuhi), log ★ lokal, atau aktivitas strength intervals.icu di minggu yang sama. Tanpa hitung dobel (lihat "Session-RPE ST") |
| Override | Hanya `skip` → dilewati (tidak dicocokkan). `move` lama dibuang (0.14.3). Tidak pernah menambah volume minggu lain (D5) |
| Long run awal | Lari terjauh 30 hari **sebelum program mulai**, supaya target long run minggu yang sudah lewat tidak bergeser |

Referensi: Daniels J. (2014). *Daniels' Running Formula* (3rd ed.), Human Kinetics, untuk jenis sesi per fase yang dicocokkan.

### Sesi minggu ini (0.14.3)

Kode: [`lib/program/week-plan.ts`](../lib/program/week-plan.ts). Tampil di Program › Minggu ini dan ringkasan Profil, menggantikan "Kerjakan sesi hari ini". Semua saran **tidak memblokir**: setiap sesi sisa bisa dibuka kapan saja di minggu itu.

| Aturan | Detail |
| --- | --- |
| Sisa sesi | Sesi minggu kalender ini yang belum terpenuhi/sebagian dan tidak dilewati |
| Tidak disarankan hari ini | Quality atau long run sehari setelah lari berat atau long run · quality bila long run masih terbuka dan minggu tinggal ≤ 2 hari (supaya tidak sehari sebelum long run) · quality High setelah ST kaki kemarin/hari ini (lari maks Moderate) · ST Lower setelah lari berat/long run bila ST Upper masih ada |
| Urutan rekomendasi | Sesi yang disarankan hari ini → long run bila minggu tinggal ≤ 2 hari → sesi tertunda paling awal (lari sebelum ST). Alasan menyebut harinya |
| Coach | Readiness, 80/20, dan progresi km tetap diterapkan pada sesi yang direkomendasikan lewat "Saran terhadap sesi rencana" dan hanya menurunkan |
| Lewati | Sesi minggu berjalan yang belum dikerjakan (bukan lomba), dua ketukan |
| Catatan akhir minggu | Untuk minggu yang baru selesai bila ada sesi yang belum dikerjakan (bukan dilewati), sekali sampai ditutup (`weekNotesSeen`, tersinkron). Spesifik per jenis: quality → progres pace, long run → daya tahan, easy → volume dasar, ST → kekuatan. Contoh: "Minggu ini tanpa sesi quality. Wajar sesekali, kalau sering progres pace bisa melambat." Sesi tidak pernah dibawa ke minggu berikutnya (D5) |

### ST mengikuti fase program (0.14.1)

Kode: [`lib/program/st-phase.ts`](../lib/program/st-phase.ts), [`lib/program/sessions.ts`](../lib/program/sessions.ts), [`lib/program/to-generator.ts`](../lib/program/to-generator.ts). Hanya saat program aktif dan isian generator dari sesi program tidak diubah; tanpa program perilaku lama.

| Fase | ST | Dasar |
| --- | --- | --- |
| Pre-Base / Base | 2×/minggu (Senin Lower/Full, Rabu Upper), Moderate 45', rotasi skema rep | Fondasi volume |
| Build | 2×/minggu **High** 45' (beban lebih berat sejauh alat & batas keamanan 0.14.0 memungkinkan). Minggu cutback Moderate | Heavy ST paling konsisten memperbaiki running economy (Rønnestad & Mujika 2014) |
| Peak | **Maintenance**: Moderate 30', set gerakan inti maks 2, **beban ditahan** (progresi naik, naik band, dan pindah varian menunggu; rep, tempo, dan turun beban tetap) | Satu sesi/minggu cukup mempertahankan kekuatan & CSA paha selama musim lomba (Rønnestad, Hansen & Raastad 2010) |
| Taper (sebelum minggu lomba) | **Volume ±50%**: 30', inti maks 2 set, aksesori 1, intensitas & frekuensi tetap (Senin "ST Lower ringan", Rabu "ST Upper ringan"), beban ditahan | Taper optimal: volume turun 41–60%, intensitas & frekuensi tetap (Bosquet dkk. 2007); volume boleh turun jauh, frekuensi turun ≤ 20% (Mujika & Padilla 2003); untuk kekuatan volume-load ±50% ≤ 2 minggu (Travis dkk. 2020) |
| Minggu lomba | **Tanpa ST kaki**. Upper ringan (aturan taper) paling lambat 3 hari sebelum Hari H; lebih dekat → tidak dibuat | Setelah ST kaki, torsi turun dan DOMS/CK naik 24–48 jam (de Carvalho e Silva dkk. 2022); running economy masih terganggu 48 jam setelah kerusakan otot (Burt, Doma & Connor 2023) |

- **ST kaki terakhir ≥ 8 hari sebelum Hari H.** Senin taper sebelum minggu lomba = 13 hari untuk lomba hari Minggu; bila Hari H lebih awal dan selisihnya < 8 hari, sesi itu tidak dibuat. Jarak ini sengaja jauh di atas jendela 48 jam di literatur karena profil APT/LBP.
- 5K/10K: taper = minggu lomba, jadi ST kaki terakhir ada di minggu Peak. HM: 1 minggu taper dengan ST Lower ringan. FM: 2 minggu.
- Batas set diterapkan setelah generator (`applyPhaseRule`; generator menandai aksesori). Catatan sesi menyebut fasenya, mis. "Taper: volume setengah. Set gerakan inti maks 2, aksesori 1, beban tidak dinaikkan."
- Program baseline (`program-baseline.test.ts`) sejak 0.14.1 hanya membandingkan sesi lari: identik dengan sebelum 0.14.1.

### Sesi rencana → generator (0.13.1)

Kode: [`lib/program/to-generator.ts`](../lib/program/to-generator.ts). Spesifikasi: [PROGRAM-HIDUP.md](PROGRAM-HIDUP.md) §4.4, D4. Sejak 0.14.3 tombol di "Sesi minggu ini" membuka sesi yang direkomendasikan untuk hari ini, dan setiap sesi sisa punya tombol **Buka**.

| Sesi | Tujuan |
| --- | --- |
| Easy / recovery | Lari Easy, menit dibulatkan ke 30/45/60 terdekat (seri → yang lebih pendek) |
| Quality Base: Fartlek | Moderate |
| Quality Build: Tempo | Moderate, pola tempo |
| Quality cutback/taper: Easy + strides | Easy 30' |
| Quality Peak 5K/10K: Interval | High |
| Quality Peak FM: Norwegian 4×4 | High, pola 4×4, minimal 45' |
| Quality Peak HM: Race pace 3×2 km · minggu lomba: Sharpener | Kartu sesi program |
| Long run · lomba | Kartu sesi program |
| ST Senin | Strength Lower 45' |
| ST Rabu | Strength Upper Pull (minggu ganjil) / Upper Push (genap) 45'; taper & minggu lomba Easy |

- **Durasi quality** tanpa menit tertulis = km × 7,5 menit (termasuk pemanasan & pendinginan), lalu dibulatkan. Judul yang tidak dikenali menjadi kartu, tidak pernah dipaksa masuk generator.
- **Isian generator** lewat query (`/run?src=program&w=6&k=quality&d=45&lvl=moderate&p=tempo&t=Tempo`). Nilai yang tidak dikenal dibuang, jadi query yang diubah tidak bisa menyuntik isi. Isian tetap bisa diubah; chip `DARI PROGRAM · MINGGU N` tampil selama isian sama dengan rencana (atau dengan versi saran, ditambah `· DISESUAIKAN SARAN`).
- **Pola rencana** (`RunInput.pattern`, opsional) hanya dipakai selama isian sama dengan rencana. Generator tetap memanggil `rng.pick` yang sama, sehingga tanpa `pattern` keluarannya identik dengan sebelum 0.13.1 (dijaga test hash `run-baseline`). Pola yang tidak cocok dengan level diabaikan; 15/15 tetap dilarang bila Achilles aktif.
- **Kartu sesi program**: jarak, detail rencana, cue kondisi aktif (cadence, rel kereta, catatan kondisi), dan teks salin format Copy Set, misalnya `Run [14 km, Pace 7:20–8:43]`. Long run FM dengan 3 km race pace dipecah (km − 3 easy, lalu 3 km race pace). Long run yang dipendekkan saran menampilkan jarak baru dan jarak rencana.
- **Quality spesifik lomba yang diturunkan saran** dikerjakan sebagai lari biasa di generator dengan durasi rencana (Race pace 3×2 km = 60', Sharpener = 30').

### Hari H & saran lama program (0.13.3)

Kode: [`lib/program/timeline.ts`](../lib/program/timeline.ts), panjang variabel di [`lib/program.ts`](../lib/program.ts). Spesifikasi: [PROGRAM-HIDUP.md](PROGRAM-HIDUP.md) §4.10. Semua saran tidak memblokir; hanya batas teknis (taper + 2 minggu) yang membuat program tidak bisa disusun.

**Rekomendasi umum** (bukan bukti klinis):

| Jarak | Batas teknis | Minimum | Rekomendasi | Maksimum (lebih = pre-Base) | Taper |
| --- | --- | --- | --- | --- | --- |
| 5K | taper + 2 (3) | 6 | 8–10 | 12 | 1 |
| 10K | taper + 2 (3) | 8 | 10–12 | 14 | 1 |
| HM | taper + 2 (4) | 10 | 12–16 | 20 | 2 |
| FM | taper + 2 (5) | 16, atau 12 bila sudah pernah menyelesaikan FM | 16–20 | 24 | 3 |

| Aturan | Detail |
| --- | --- |
| Minggu tersedia | Berbasis Senin: dari minggu mulai sampai minggu yang berisi Hari H, inklusif. Hari H boleh hari apa saja |
| Minimum dari data | Simulasi kenaikan long run program (≤ 10%, ≤ 2 km, cutback tiap minggu ke-4) dari long run terjauh 30 hari yang sebenarnya (paling rendah 5 km) sampai puncak program standar (5K 8,5 · 10K 10 · HM 18 · FM 25 km), ditambah taper. Tanpa data: dari long run awal default |
| Minimum efektif | max(minimum tabel, minimum data). FM: minimum tabel 12 bila sudah pernah menyelesaikan FM |
| Band | Merah < minimum efektif (butuh konfirmasi), kuning sampai < rekomendasi bawah, hijau sampai maksimum, abu-abu > maksimum (pre-Base) |
| Lebih pendek | Base dipangkas dulu, lalu Build. Peak tetap 2 minggu (FM 3), taper utuh, aturan kenaikan tidak berubah; puncak yang tidak tercapai diberi peringatan dengan angka yang tercapai |
| Lebih panjang | Sampai maksimum: rumus proporsional yang sama (Base 40%, Build 35%). Lebih dari maksimum: pre-Base (easy + strides, long run naik pelan dari terjauh asli sampai titik awal program inti), lalu program sepanjang maksimum |
| Kesiapan HM | Rata-rata ≥ 25 km/minggu (4 minggu) dan long run terjauh 30 hari ≥ 10 km |
| Kesiapan FM | ≥ 24 km/minggu (ideal 32–48 km) dan ≥ 10 km; belum pernah HM/FM → catatan satu tahun lari rutin |
| Jarak antar lomba | Hanya FM: FM sebelumnya < 2 minggu sebelum mulai → 1–2 minggu pemulihan dulu; FM lagi < 12 minggu setelahnya → 8–12 minggu untuk target waktu, ≥ 12 minggu bagi yang belum berpengalaman |
| Target waktu | VDOT yang dibutuhkan vs VDOT perkiraan sekarang, tanpa penilaian |
| Ganti Hari H/mulai/jarak | Program lama diarsipkan dengan riwayatnya, program baru mulai minggu ini (sesi mulai hari ini) |

Catatan: dengan aturan kenaikan yang ada, program panjang standar hanya mencapai puncak nominal untuk HM (5K 8,5 dari 10, 10K 10 dari 14, FM 25 dari 30 km). Karena itu minimum data memakai puncak program standar, dan program yang lebih panjang tetap boleh naik sampai puncak nominal.

Referensi rekomendasi umum (label "rekomendasi praktisi" di [REFERENCES.md](REFERENCES.md#panjang-program-dan-kesiapan-lomba-0133)):
- Hal Higdon, jarak mingguan sebelum program maraton (TrainingPeaks): https://www.trainingpeaks.com/blog/weekly-mileage-before-starting-a-marathon-training-program/
- REI, How to Train for a Marathon: https://www.rei.com/learn/expert-advice/training-for-your-first-marathon.html
- Active.com, Are You Ready to Run a Marathon: https://origin-a3.active.com/running/articles/are-you-ready-to-run-a-marathon-8598743
- Runner's World SA, program half marathon pemula 12 minggu (prasyarat): https://www.runnersworld.co.za/training/12-week-half-marathon-plan-beginners/
- Marathon Handbook, program half marathon (≥ 12 minggu dengan latar belakang lari): https://marathonhandbook.com/trainingplans/half-marathon-training-plans/
- Peloton, berapa lama latihan untuk maraton: https://www.onepeloton.com/en-GB/blog/how-long-does-it-take-to-train-for-a-marathon
- iRunFar, pemulihan di antara lomba: https://www.irunfar.com/quick-turnarounds-recover-and-train-during-a-full-race-season
- Panduan Pfitzinger tentang 8–12 minggu di antara maraton (sebagaimana dikutip): https://www.chiacharge.co.uk/blogs/news/how-long-should-you-rest-between-marathons
- Active.com, program 5K menengah 7 minggu: https://www.active.com/running/articles/intermediate-5k-training-plan-7-weeks

### Hari disarankan & penilaian wizard (1.4.0)

Kode: [`lib/program/day-prefs.ts`](../lib/program/day-prefs.ts), [`lib/program/assessment.ts`](../lib/program/assessment.ts). Spesifikasi: [PROGRAM-SETUP.md](PROGRAM-SETUP.md) §4.1. Keduanya **pemetaan dari aturan yang ada**, bukan aturan latihan baru: `buildProgram` tetap menyusun isi, jarak, dan fase yang sama.

| Aturan | Detail |
| --- | --- |
| Hari lari | Minimal 3 untuk semua jarak (quality, easy, long). 4 hari atau lebih = 4 lari per minggu (tambah recovery) |
| Long run | Harus salah satu hari lari |
| Quality | Hari lari paling awal dalam minggu yang berjarak ≥ 2 hari (≥ 48 jam) dari long run di kedua arah. Tanpa kandidat: jarak terbesar, dengan peringatan |
| Recovery (4 lari) | Sehari setelah long run bila dipilih, selain itu hari tersisa paling akhir |
| Easy | Hari tersisa paling awal. Minggu lomba: sehari sebelum hari easy, seperti jadwal lama |
| ST | Lower di hari strength pertama, Upper di hari kedua; tanpa pilihan Senin & Rabu. Aturan fase ST (jarak ke Hari H) memakai tanggal hari pilihan |
| Peringatan lunak | Quality < 48 jam dari long run; ST sehari sebelum long run atau quality. Tidak memblokir |
| Bawaan | Quality Selasa, easy Kamis, recovery Jumat, long run Minggu, ST Senin & Rabu: identik dengan jadwal sebelum 1.4.0 (id sesi tidak berubah) |
| Minggu lomba | Hanya sesi yang jatuh sebelum Hari H, ditambah sesi lomba |

Di model mingguan 0.14.3 hari ini hanya **hari disarankan**; kepatuhan tetap dicocokkan per minggu kalender.

**Penilaian (langkah 5)** hanya menampilkan baris yang dipicu aturan 0.13.3:
- **Daya tahan:** minimum dari data long run (B) lebih besar dari minimum tabel, atau long run terjauh 30 hari di bawah long run awal program.
- **Volume easy:** syarat kesiapan HM/FM (D) tidak terpenuhi.
- **Kualitas:** VDOT target lebih tinggi dari VDOT perkiraan sekarang (G, informasi saja).
- Urutan: peringatan (daya tahan, volume) menurut selisih relatif terbesar, lalu kualitas. "Sesi yang ditekankan" = porsi km rencana per jenis sesi lari, tiga teratas.

**Jarak custom (2 sampai 43 km):** templat jarak standar terdekat ke atas (≤ 5 → 5K, ≤ 10 → 10K, ≤ 21,1 → HM, lainnya FM). Perkiraan dan target memakai jarak sebenarnya lewat invers VDOT yang sama.

### Laporan program (1.4.0)

Kode: [`lib/program/report.ts`](../lib/program/report.ts), [`lib/program/recap.ts`](../lib/program/recap.ts). Spesifikasi: [PROGRAM-SETUP.md](PROGRAM-SETUP.md) §4.3 (Q3 disetujui pemilik 2026-12-03). Hanya merangkum data, bukan aturan latihan baru: status sesi tetap dari kepatuhan mingguan 0.14.3.

**Kelengkapan %**

| Aturan | Detail |
| --- | --- |
| Pembilang | terpenuhi × 1 + sebagian × 0,5 |
| Penyebut | semua sesi rencana di minggu yang sudah lewat + sesi minggu berjalan yang sudah berstatus (terpenuhi, sebagian, dilewati). `belum` di minggu berjalan tidak dihitung |
| Dilewati | ikut penyebut (berbeda dari tren kepatuhan Insight 0.15.1, yang mengeluarkannya). Rinciannya tampil di bawah bar |
| Jeda | sesi yang tanggal rencananya jatuh di `pauses` keluar dari pembilang dan penyebut. Minggu yang seluruhnya dijeda tampil `Jeda` |
| Tanpa data | sesi sebelum tanggal awal data yang diambil (batas 200 hari) keluar dari hitungan; minggunya tampil `Tanpa data` |
| Penyebut 0 | kelengkapan `·` (mis. hari pertama), bukan 0% |
| Akhir laporan | arsip 0.13.3: `endedAt`. Lainnya: Hari H atau `endedAt` (mana yang lebih dulu). Status tersimpan bukan aktif: berhenti di awal jeda terakhir; program yang tidak pernah aktif tidak punya riwayat |
| Rekap dibekukan | program selesai/diarsipkan yang datanya lengkap (data mencakup tanggal mulai) disimpan sekali sebagai `recap` dan ikut sinkron; laporan memakai rekap itu bila ada |

**Total:** semua aktivitas lari (km, durasi, terjauh) dan sesi ST (dedupe sesi lokal + aktivitas strength) di rentang laporan, di luar tanggal jeda dan di luar jangkauan data. Kalori dijumlah hanya dari aktivitas yang punya angka dari intervals.icu; baris tampil bila minimal satu ada, dengan keterangan "dari n aktivitas" bila sebagian.

**Perubahan perkiraan:** perkiraan di akhir laporan (atau hari ini) dikurangi `baseline.predictionSec`. Selisih < 1% dari baseline ditulis "relatif sama" (ambang tampilan, bukan aturan latihan). Tanpa baseline: `·`.

**Catatan Gita (templat, maks 4 kalimat, urut prioritas):**
1. Posisi + kelengkapan ("Minggu ke-6 dari 14, kelengkapan 78%." / "Program 14 minggu selesai …"), ditambah "n minggu jeda tidak dihitung." bila ada.
2. Konsistensi per jenis (long run, quality, easy, recovery, ST): hanya jenis dengan ≥ 2 sesi dihitung, dan hanya bila jenis terbaik punya ≥ 1 terpenuhi. "Paling sering tertinggal" hanya bila rasionya < 1 dan di bawah yang terbaik.
3. Perkiraan turun / naik / relatif sama sejak awal program, hanya bila ada baseline.
4. Long run terjauh, ditambah rencana long run minggu ini untuk program aktif.

Tanpa vonis, tanpa saran, tanpa perbandingan dengan orang lain. Program yang tidak pernah aktif hanya mendapat satu kalimat.

### Perkiraan waktu lomba (0.13.2)

Kode: [`lib/program/prediction.ts`](../lib/program/prediction.ts), invers di [`lib/run-zones.ts`](../lib/run-zones.ts). Spesifikasi: [PROGRAM-HIDUP.md](PROGRAM-HIDUP.md) §4.6, D1.

| Aturan | Detail |
| --- | --- |
| Rumus | VDOT Daniels & Gilbert yang sama dengan zona. Waktu per jarak = waktu yang menghasilkan VDOT sama (`timeForVdot`, bisection), cocok dengan tabel Daniels dalam 0,5%: VDOT 30 → 5K 30:40, 10K 63:46, HM 2:21:04, FM 4:49:17 |
| Sumber 1 | Hasil lomba / time trial di Setting › Zona dalam 90 hari terakhir; yang terbaru dipakai. Keyakinan **tinggi** |
| Sumber 2 | Best effort intervals.icu: belum dipakai (satuan kurva pace tidak dijelaskan di dokumentasi API, data per detik jam tidak selalu bisa dipercaya). Backlog |
| Sumber 3 | Lari utuh ≥ 3 km dalam 90 hari (pace wajar 2:30–15:00/km, bukan salinan kosong); VDOT tertinggi. Keyakinan **rendah**: lari latihan biasanya lebih lambat dari kemampuan lomba, jadi perkiraannya cenderung hati-hati |
| Maraton | Selalu diberi catatan volume long run. Bila long run terjauh 30 hari < 12 km, keyakinan FM paling tinggi rendah |
| Target | `di jalur` bila perkiraan ≤ target; selain itu `perlu N"/km lebih cepat` (dibulatkan ke atas) |
| Pembanding | Riegel: T2 = T1 × (D2/D1)^1,06 dari performa sumber, hanya di detail. Riegel cenderung terlalu optimis untuk jarak jauh pada volume rendah, jadi bukan angka utama (D1) |

Copy selalu "perkiraan", bukan janji: cuaca, rute, dan kondisi hari lomba ikut menentukan.

### Saran update zona (0.13.2)

Spesifikasi: [PROGRAM-HIDUP.md](PROGRAM-HIDUP.md) §4.7. VDOT zona sekarang dibaca dari zona tempo tersimpan (batas cepat di 88%, batas lambat di 83% VDOT, dirata-rata).

- Tawaran muncul di Setting › Zona dan Profil bila ada **dua hasil lomba berbeda** dalam 90 hari, tanggalnya terpisah **≥ 14 hari**, dan keduanya **≥ VDOT zona + 1**. Zona baru dihitung dari hasil terbaru.
- Tidak pernah otomatis. **Perbarui** menulis keempat zona dari VDOT itu; **Tolak** mengingat VDOT-nya, dan tawaran baru muncul hanya bila hasil terbaru ≥ VDOT yang ditolak + 1.
- Lari latihan (sumber 3) tidak pernah memicu saran.

### Sesi terlewat: geser atau lewati (0.13.2) · geser dihapus 0.14.3

Di model mingguan sesi boleh dikerjakan di hari apa pun dalam minggunya, jadi geser tidak diperlukan lagi dan dihapus (logika `reschedule.ts` & entri `move` lama). "Lewati" tetap ada di "Sesi minggu ini" (lihat di atas). Tidak ada "membayar utang" latihan (D5).

### Hitung mundur & minggu lomba (0.13.2)

- Program dan ringkasan Profil menampilkan `14 HARI LAGI · HALF MARATHON` (`HARI INI` di hari lomba).
- Minggu lomba: catatan taper dan sesi sharpener dari program, plus checklist umum H-1: tidur cukup dua malam terakhir, sepatu yang sudah dipakai latihan, makan dan minum yang sudah biasa, rencana pace dari perkiraan (bila berbeda dari target) dengan awal sedikit lebih lambat. Bukan saran medis.
- Hari ke-1 sampai ke-14 setelah lomba: tawaran mencatat hasil di Setting › Zona (memperkuat sumber 1), hilang setelah hasil jarak itu dicatat.

**Mode bebas:** program blok mingguan (bagian 4) bisa dimatikan lewat toggle. Saat mati, tidak ada minggu deload, dan gerakan utama ★ dipilih per sesi (tetap multi-joint dan tetap dicatat untuk progresi beban).

### Tren Insight (0.15.0)

Grafik Insight **hanya menampilkan data**; tidak ada saran yang berubah karenanya ([INSIGHT.md](INSIGHT.md) I3).

- **Minggu** = Senin sampai Minggu WIB, sama dengan program dan Week Ledger. Minggu berjalan ditandai "minggu ini" dan tidak masuk rata-rata ringkasan.
- **CTL/ATL/Form:** nilai harian dari wellness intervals.icu, Form = CTL − ATL. Hari tanpa nilai tetap kosong (garis putus). Bila CTL/ATL tidak dikirim dalam 14 hari (aturan sinyal 0.14.3) atau kurang dari 14 hari terisi, grafik diganti kalimat. Pita −10 sampai +5 hanya konteks.
- **Km mingguan 80/20:** jumlah jarak lari per minggu, dibagi easy dan berat memakai `isHardRun` yang sama dengan coach. Kenaikan dibanding minggu sebelumnya ditandai bila > 30% dan basis ≥ 5 km (konstanta coach, Nielsen dkk. 2014). Minggu cutback dari program tersimpan, minggu deload dari blok periodisasi bila aktif.
- **Easy run:** lari yang tidak berat dan bukan long run (< 12 km). Per minggu: median pace (waktu ÷ jarak), median HR, median cadence, masing-masing **hanya dari lari yang punya nilainya**. Target cadence = aturan cadence personal (rata-rata 14 hari, naik ±5% bertahap, maks 180).
- **VDOT per minggu:** sumber perkiraan waktu lomba (hasil lomba 90 hari lebih diutamakan, keyakinan tinggi; lalu lari ≥ 3 km 90 hari dengan VDOT tertinggi, keyakinan rendah) dihitung ulang dengan data sampai akhir minggu itu. Target dari tujuan program aktif; selisih = perkiraan waktu dari VDOT terakhir dibanding target, dalam detik per km.

### Tren kekuatan (0.15.1)

- **Rincian set:** sesi mode latihan menyimpan setiap set yang dicentang (gerakan, kg atau band, rep atau detik, tempo). Sesi sebelum 0.15.1 dan log ★ dari generator hanya punya set terakhir gerakan ★ → dihitung **1 set** dan minggunya ditandai **perkiraan (hanya gerakan ★)**. Aktivitas strength intervals.icu tidak punya isi gerakan, jadi tidak masuk volume.
- **Volume per pola** (kategori library: Upper Push, Upper Pull, Lower, Core/Stabilitas, Prehab), per minggu:
  - set berbeban rep: **kg × rep**, kg seperti tercatat (dumbbell sepasang = per tangan, sama dengan log & PR);
  - set tahan (termasuk Farmer's Hold berbeban): **detik**, tidak masuk kg;
  - band & bodyweight rep: **rep tanpa beban**, tanpa kg;
  - semua set masuk **jumlah set**, satu-satunya ukuran yang bisa dibandingkan antar jenis (grafik memakai set).
- **Beban ST mingguan** = jumlah session-RPE (RPE sesi × menit, AU), tidak dijumlah dengan load lari (INSIGHT I4).
- **Heatmap otot:** bobot otot utama **1**, sekunder **0,5**. Frekuensi = jumlah sesi, satu sesi menyumbang bobot terbesar otot itu (maks 1); volume = jumlah set × bobot. Rentang 7 atau 30 hari.
- **Otot jarang dilatih:** otot utama dari gerakan yang **tersedia sekarang** (alat, kondisi, pilihan Setting) tanpa **kerja utama** dalam **14 hari**. Kerja sekunder tidak cukup. Hanya dinilai bila ada ≥ 1 sesi ST dalam 14 hari, dan otot yang tidak bisa dilatih dengan alat sekarang tidak didaftar. Tidak mengubah generator (I3).
- **Tren PR:** beban terbaik per tanggal dari PR dan log ★; garis hanya digambar di titik pertama & terakhir, PR beban baru, dan hari dengan tahap progresi: **R** rep naik di beban yang sama, **T** tempo/jeda, **V** pindah varian (`variantOf`). Batas alat = batas beban 0.14.0 bila aktif, selain itu beban terberat yang bisa dirakit; "mentok sejak" = tanggal pertama beban mencapai batas itu.
- **Kepatuhan mingguan:** status sesi model mingguan 0.14.3 per minggu kalender, lari (termasuk lomba) dan ST terpisah; terpenuhi / sebagian / belum, dilewati tidak dihitung. Ringkasan hanya dari minggu yang sudah selesai.
- **Kalender heatmap:** hari lari / ST / lari + ST / istirahat dari aktivitas di tanggal aslinya (`calendarItems`), ST lokal tanpa dobel. Jalan dan sepeda dihitung istirahat.

## 8. Referensi

Semua sumber aturan di dokumen ini, dengan sitasi lengkap, DOI, aturan yang didukung, dan label tingkat bukti (Guideline, Meta-analysis, Systematic review, RCT, Book, rekomendasi praktisi, dan lainnya), ada di **[REFERENCES.md](REFERENCES.md)**. Sitasi singkat di tabel bagian lain tetap dibiarkan di tempatnya supaya aturan dan sumbernya terbaca berdampingan.

Koreksi 1.0.0-rc.2:
- Artikel Frontiers in Physiology 2015 tentang distribusi intensitas ditulis Stöggl & Sperlich (sebelumnya dicantumkan atas nama Seiler).
- *Daniels' Running Formula* yang dipakai adalah edisi ke-3 (2014).
- *NSCA Essentials* adalah edisi ke-4 (2016).

## 9. Setting: kondisi, zona, alat & gerakan

Kode: [`lib/conditions.ts`](../lib/conditions.ts), [`lib/run-zones.ts`](../lib/run-zones.ts), [`lib/equipment.ts`](../lib/equipment.ts), [`lib/athlete-settings.ts`](../lib/athlete-settings.ts). Halaman **Setting**.

### Katalog kondisi & batasan

Kondisi dipilih dari katalog (bukan teks bebas), supaya setiap kondisi punya aturan yang jelas dan teruji. Catatan teks bebas tetap bisa ditambahkan, tapi hanya tampil di catatan workout.

| Kondisi | Aturan ST | Aturan lari | Sumber |
| --- | --- | --- | --- |
| Anterior pelvic tilt / hiperlordosis | Spine-Friendly; Dead Bug wajib (Lower/Full) | — | McGill, *Low Back Disorders* (2016); NSCA Essentials (2016) |
| Shin splints (MTSS) | Tibialis Wall Raise + Eccentric Calf Raise wajib | Cue cadence; stop bila nyeri tulang kering | Winters 2013 (Sports Med); Nielsen 2014 (JOSPT); Heiderscheit 2011 (MSSE) |
| Overpronation / crossover gait | Stabilitas panggul wajib | Cue cadence + "rel kereta" | Willy & Davis 2011 (JOSPT); Meardon 2012 (Sports Biomech) |
| Jeda sebelum MCU | Catatan jeda 24–48 jam | — | Pettersson 2008 (Br J Clin Pharmacol) |
| Nyeri punggung bawah | Spine-Friendly; tanpa Barbell Squat; Dead Bug wajib | — | NICE NG59 (2016); Hayden 2021 (Cochrane) |
| Nyeri lutut depan (PFP) | Stabilitas panggul wajib; pantau nyeri ≤ 3/10 | Cue cadence; kurangi turunan | Willy 2019 (JOSPT CPG); Crossley 2016 (BJSM) |
| IT Band Syndrome | Stabilitas panggul wajib | Cue cadence + anti-crossover; hindari turunan panjang | Fredericson 2000 (Clin J Sport Med); Meardon 2012 |
| Tendinopati Achilles | Eccentric Calf Raise wajib | High 45/60 selalu 4×4 (tanpa sprint 15/15); nyeri ≤ 5/10 | Alfredson 1998 (AJSM); Silbernagel 2007 (AJSM) |
| Plantar fasciitis | Eccentric Calf Raise wajib | Catatan nyeri pagi & peregangan betis | Martin 2014 (JOSPT CPG); Rathleff 2015 (Scand J Med Sci Sports) |
| Nyeri bahu (subacromial) | Tanpa Seated Overhead Press, Overhead Triceps Extension, DB Floor Pullover | — | Diercks 2014 (Acta Orthop); Littlewood 2012 (Physiotherapy) |

Gerakan yang diwajibkan kondisi aktif dikunci terpilih di Movement library. Bila gerakan wajib tidak tersedia (mis. tidak punya band), Setting menampilkan peringatan dan validator hanya menagih aturan yang bisa dipenuhi.

### Zona lari (VDOT Daniels)

Pace bisa diisi manual per zona, atau dihitung dari hasil lomba/time trial dengan rumus **Daniels & Gilbert**:

- VO2(v) = −4,60 + 0,182258·v + 0,000104·v² (v dalam m/menit)
- %VO2max(t) = 0,8 + 0,1894393·e^(−0,012778·t) + 0,2989558·e^(−0,1932605·t) (t dalam menit)
- VDOT = VO2(v) ÷ %VO2max(t)

| Zona | Intensitas | Dasar |
| --- | --- | --- |
| Easy / Z2 | 59–74% VDOT | Daniels: Easy |
| Tempo | 83–88% VDOT | Daniels: Threshold |
| Interval (mini, 15/15, 30/30) | 95–100% VDOT | Daniels: Interval |
| Norwegian 4×4 | 88–92% VDOT | Helgerud 2007: 90–95% HRmax, di antara Threshold & Interval |

Contoh: 5K 30:40 → VDOT ±30 → tempo ±6:24–6:42/km (sesuai tabel Daniels).

Sejak 0.13.2 hasil yang dihitung bisa disimpan (jarak, waktu, tanggal) dengan atau tanpa mengubah zona. Hasil 90 hari terakhir menjadi sumber utama perkiraan waktu lomba dan saran update zona (bagian 7).

### Alat & beban

- Setiap gerakan punya kebutuhan alat (mis. Seated Overhead Press = dumbbell + kursi; Clamshell & Lateral Band Walk = band; Dead Hang = pull-up bar), mengikuti deskripsi teknik di NSCA *Exercise Technique Manual for Resistance Training* (2016). Dinding & lantai dianggap selalu ada. Clamshell tetap sah tanpa band (progresi bodyweight).
- Setelah berat handle dumbbell / batang barbell diisi, beban yang diresepkan **hanya dari kombinasi yang bisa dirakit**: plat dipasang berpasangan (kiri–kanan), sepasang dumbbell butuh dua kali jumlah plat, dan plat kecil boleh dipegang langsung. Kombinasi tetap dibatasi rentang movement library.
- Progresi beban naik/turun ke beban **berikutnya yang bisa dirakit**, bukan sekadar +1/0,5/0,25 kg.
- Gerakan yang rentang bebannya tidak bisa dirakit sama sekali otomatis tidak dipakai, dengan alasan yang tampil di Setting.
- Sejak 0.14.0: **item berbobot tetap** (dumbbell fixed, kettlebell) di samping model handle + plat. Dumbbell fixed ikut beban dumbbell (sepasang butuh 2 buah); kettlebell hanya dicatat karena library belum punya gerakan kettlebell. Data alat lama dimigrasi otomatis (daftar item kosong).

### Batas beban (0.14.0, keputusan pemilik 2026-10-26)

Kode: [`lib/load-bounds.ts`](../lib/load-bounds.ts). Spesifikasi: [STRENGTH-HIDUP.md](STRENGTH-HIDUP.md) §2.

| Aturan | Detail |
| --- | --- |
| Rentang library | Titik awal untuk gerakan tanpa log/PR dan acuan level Easy/Moderate/High, bukan plafon |
| Batas alat | Beban terberat yang bisa dirakit dari alat di Setting (per tangan untuk dumbbell, total untuk barbell). Alat belum diisi → batas atas library |
| Batas keamanan | Hanya untuk gerakan sensitif dan hanya saat kondisi terkaitnya aktif (tabel di bawah). Gerakan yang dilarang kondisi tetap dilarang |
| Beban resep | min(batas alat, batas keamanan). Kenaikan tetap satu langkah ke beban berikutnya yang bisa dirakit; saat aturan aktif, beban awal dari log atau PR terakhir, tidak melompat |
| Persetujuan | Kartu "Perubahan batas beban" sekali. Sampai "Saya mengerti, aktifkan" ditekan, rentang library tetap jadi batas atas. Persetujuan tersimpan di Setting (ikut sinkron) |
| Kembali | Toggle Setting › Alat "Batasi ke rentang awal library" mengembalikan perilaku lama |
| Penanda | Beban resep di atas rentang library → label `DI ATAS RENTANG AWAL` di kartu, dan detail gerakan menjelaskan sumbernya (PR/log) serta batas yang berlaku |

**Batas keamanan** (D4, disetujui pemilik). Angkanya sama dengan batas atas rentang library sebelum 0.14, jadi saat kondisinya aktif perilakunya seperti dulu:

| Gerakan | Kondisi aktif | Batas | Sumber |
| --- | --- | --- | --- |
| Barbell Squat | APT (Spine-Friendly). Saat nyeri punggung bawah gerakan ini sudah dilarang | 16 kg | McGill S. *Low Back Disorders* (ed. 3), 2016: batasi beban aksial pada tulang belakang |
| Barbell Sumo Deadlift / Hip Thrust | APT atau nyeri punggung bawah (Spine-Friendly) | 20 kg | McGill 2016; NICE NG59 (2016): latihan bertahap, bukan beban maksimal |
| Seated Lateral Raise | Nyeri bahu | 3 kg/tangan | Diercks R dkk. 2014 (guideline subacromial pain); Littlewood C dkk. 2012 (beban rendah progresif) |
| DB Scaption | Nyeri bahu | 2 kg/tangan | Diercks 2014; Littlewood 2012 |

Tanpa batas: nyeri lutut depan & ITB (CPG Willy 2019 memakai pemantauan nyeri ≤ 3/10, bukan angka beban), Achilles & plantar fasciitis (Alfredson 1998, Rathleff 2015 justru memakai beban berat).

Referensi tambahan bagian ini:
- Daniels, J. & Gilbert, J. (1979). *Oxygen Power: Performance Tables for Distance Runners*. Rumus VDOT.
- Willy RW dkk. (2019). Patellofemoral Pain: Clinical Practice Guidelines. *JOSPT* 49(9) ([doi](https://doi.org/10.2519/jospt.2019.0302)).
- Crossley KM dkk. (2016). Patellofemoral pain consensus statement. *Br J Sports Med* 50(14) ([doi](https://doi.org/10.1136/bjsports-2016-096384)).
- Fredericson M dkk. (2000). Hip abductor weakness in distance runners with ITBS. *Clin J Sport Med* 10(3) ([doi](https://doi.org/10.1097/00042752-200007000-00004)).
- Meardon SA dkk. (2012). Step width alters iliotibial band strain during running. *Sports Biomech* 11(4) ([doi](https://doi.org/10.1080/14763141.2012.699547)).
- Willy RW & Davis IS (2011). Hip-strengthening program & running mechanics. *JOSPT* 41(9) ([doi](https://doi.org/10.2519/jospt.2011.3470)).
- Winters M dkk. (2013). Treatment of medial tibial stress syndrome. *Sports Med* 43(12) ([doi](https://doi.org/10.1007/s40279-013-0087-0)).
- Alfredson H dkk. (1998). Heavy-load eccentric calf training for Achilles tendinosis. *Am J Sports Med* 26(3) ([doi](https://doi.org/10.1177/03635465980260030301)).
- Saw AE, Main LC, Gastin PB (2016). Monitoring the athlete training response: subjective self-reported measures trump commonly used objective measures. *Br J Sports Med* 50(5).
- McLean BD dkk. (2010). Neuromuscular, endocrine, and perceptual fatigue responses during different length between-match microcycles in professional rugby league players. *Int J Sports Physiol Perform* 5(3).
- Hooper SL & Mackinnon LT (1995). Monitoring overtraining in athletes. *Sports Med* 20(5).
- Plews DJ dkk. (2012). Heart rate variability in elite triathletes, is variation in variability the key to effective training? *Eur J Appl Physiol* 112(11).
- Plews DJ dkk. (2013). Training adaptation and heart rate variability in elite endurance athletes: opening the door to effective monitoring. *Sports Med* 43(9).
- Seiler S (2010). What is best practice for training intensity and duration distribution in endurance athletes? *Int J Sports Physiol Perform* 5(3).
- Friel J. *The Triathlete's Training Bible*: zona HR lari dari LTHR.
- Silbernagel KG dkk. (2007). Pain-monitoring model in Achilles tendinopathy. *Am J Sports Med* 35(6) ([doi](https://doi.org/10.1177/0363546506298279)).
- Martin RL dkk. (2014). Heel pain—plantar fasciitis CPG. *JOSPT* 44(11) ([doi](https://doi.org/10.2519/jospt.2014.0303)).
- Rathleff MS dkk. (2015). High-load strength training for plantar fasciitis. *Scand J Med Sci Sports* 25(3) ([doi](https://doi.org/10.1111/sms.12313)).
- NICE NG59 (2016). Low back pain and sciatica in over 16s ([tautan](https://www.nice.org.uk/guidance/ng59)).
- Hayden JA dkk. (2021). Exercise therapy for chronic low back pain. *Cochrane* ([doi](https://doi.org/10.1002/14651858.CD009790.pub2)).
- Diercks R dkk. (2014). Guideline for subacromial pain syndrome. *Acta Orthop* 85(3) ([doi](https://doi.org/10.3109/17453674.2014.920991)).
- Littlewood C dkk. (2012). Exercise for rotator cuff tendinopathy. *Physiotherapy* 98(2) ([doi](https://doi.org/10.1016/j.physio.2011.08.002)).
- Pettersson J dkk. (2008). Muscular exercise can cause highly pathological liver function tests. *Br J Clin Pharmacol* 65(2) ([doi](https://doi.org/10.1111/j.1365-2125.2007.03001.x)).
- McGill S. (2016). *Low Back Disorders* (ed. 3). Human Kinetics.
- NSCA (2016). *Exercise Technique Manual for Resistance Training* (ed. 3). Human Kinetics.

## 10. Gerakan tambahan & media (0.9, 0.14.2)

Kode: [`lib/movements/media.ts`](../lib/movements/media.ts), [`lib/generator/meta.ts`](../lib/generator/meta.ts). Usulan & alasan: [`movement-library-proposal.md`](movement-library-proposal.md) (0.9) dan [`movement-library-proposal-0.14.md`](movement-library-proposal-0.14.md) (0.14.2). Audit gambar: [`movement-media-audit.md`](movement-media-audit.md).

| Aturan | Detail |
| --- | --- |
| Stabilitas panggul | Dipenuhi oleh Lateral Band Walk, Clamshell, **Side Plank**, atau **Standing Band Hip Abduction** (aktivasi gluteus medius tinggi — Ekstrom 2007; Distefano 2009). |
| Prehab tungkai berputar | Lower/Full 45'/60' mendapat satu prehab tungkai tambahan (Tibialis Wall Raise / Eccentric Calf Raise / **Seated Single-Leg Calf Raise** untuk soleus, Dorn 2012; sejak 0.14.2 juga **Standing DB Calf Raise** dan **Seated Band Tibialis Raise**). |
| Prehab bahu berputar | Upper Push/Pull 45'/60' mendapat satu prehab bahu (**DB Scaption** / **Band External Rotation** — Reinold 2004). Pengisi sisa waktu juga mengutamakan prehab sesuai bagian tubuh sesi. |
| ★ baru | Rear-Foot-Elevated Split Squat, DB Step-Up, dan DB Plié Squat masuk daftar multi-joint, tetapi baru boleh jadi ★ di blok yang dimulai **setelah** tanggal ditambahkan (`ANCHOR_SINCE`), supaya ★ & progresi blok yang berjalan tidak berubah. Mode bebas: langsung boleh. |
| Titik tambat band | Band Reverse Fly, Band External Rotation, Standing Band Hip Abduction, dan Seated Band Hamstring Curl butuh band + titik tambat (toggle di Setting › Alat). |
| Tahan per sisi | Side Plank dihitung 2× durasi untuk estimasi waktu dan ditampilkan "/sisi". |
| Kondisi | Gerakan baru 0.9 tidak dilarang kondisi mana pun; batasannya berupa catatan teknik di detail gerakan (mis. PFP → batasi kedalaman split squat/step-up/plié; nyeri bahu → batasi side plank/plank/scaption). |
| Gerakan 0.14.2 | Bisep: **Seated DB Curl**, **Hammer Curl**. Trisep: **Lying DB Triceps Extension**, **Close-Grip Push-Up** (cadangan tanpa alat seperti Push-Up; dihindari saat nyeri bahu). Lats: **Scapular Pull-Up** (jembatan Dead Hang → Negative), **Band-Assisted Pull-Up** (hanya bila ada band Heavy). Betis & tibialis: **Standing DB Calf Raise**, **Seated Band Tibialis Raise** (progresi berbeban Tibialis Wall Raise). Rentang awal bisa dirakit dari plat yang ada |
| Varian lebih sulit (0.14.2) | Barbell Sumo Deadlift / Hip Thrust → **Single-Leg Hip Thrust**; DB RDL Wall-Tap Method → **Single-Leg DB RDL** (tangan bertumpu di dinding, wajib saat nyeri punggung bawah); Floor Press → **Single-Arm DB Floor Press** (satu dumbbell bisa jauh lebih berat dari sepasang); DB Plié Squat → Rear-Foot-Elevated Split Squat. Ketiga varian satu sisi masuk daftar ★ mulai blok yang dimulai sejak 2026-10-27 (`ANCHOR_SINCE`) |
| Peta otot per gerakan (0.14.2) | Detail gerakan menampilkan `MuscleMap` depan/belakang dari otot kurasi (`muscle-regions.ts`), sama dengan ringkasan sesi 0.14.1. Otot tanpa region (rotator cuff) ditulis sebagai teks dengan alasannya |

Gambar hanya dari free-exercise-db (Unlicense); tidak memakai gambar AI atau sumber lain. Gambar yang sedikit berbeda dari versi kita (🟡 yang disetujui) diberi catatan di detail gerakan. Sejak 0.14.2 urutan gambar boleh dibalik bila fase gerakan kita terbalik dari sumber (`reversed`, mis. Negative Pull-Up memakai `Pullups` dari atas ke bawah); Dead Hang memakai `Scapular_Pull-Up` (posisi tahan = gambar kedua).

Referensi tambahan:
- Ekstrom RA dkk. (2007). EMG of core trunk, hip, and thigh muscles during 9 rehabilitation exercises. *JOSPT* 37(12) ([doi](https://doi.org/10.2519/jospt.2007.2471)).
- Distefano LJ dkk. (2009). Gluteal muscle activation during common therapeutic exercises. *JOSPT* 39(7) ([doi](https://doi.org/10.2519/jospt.2009.2796)).
- Dorn TW dkk. (2012). Muscular strategy shift in human running. *J Exp Biol* 215(13) ([doi](https://doi.org/10.1242/jeb.075051)).
- Schoenfeld BJ dkk. (2017). Dose-response relationship between weekly resistance training volume and increases in muscle mass. *J Sports Sci* 35(11). Volume langsung untuk bisep & trisep.
- Moen MH dkk. (2009). Medial tibial stress syndrome: a critical review. *Sports Med* 39(7). Kekuatan betis & kontrol kaki untuk MTSS.
- Reinold MM dkk. (2004). EMG of the rotator cuff and deltoid during shoulder external rotation exercises. *JOSPT* 34(7) ([doi](https://doi.org/10.2519/jospt.2004.34.7.385)).

## 11. Strength tanpa alat (0.11.2)

Kode: [`lib/athlete-settings.ts`](../lib/athlete-settings.ts) (`resolveMovement`, `sessionCoverage`), [`components/generator/StrengthGenerator.tsx`](../components/generator/StrengthGenerator.tsx). Test: [`__tests__/neutral-profile.test.ts`](../__tests__/neutral-profile.test.ts), [`__tests__/settings.test.ts`](../__tests__/settings.test.ts).

Temuan (2026-10-22): dengan profil netral tanpa alat, generator tidak pernah error dan lolos aturan wajib, tetapi **Upper Push & Upper Pull tidak berisi gerakan dorong/tarik** (High-Incline Push-Up butuh kursi; semua gerakan tarik butuh pull-up bar, dumbbell, atau band + titik tambat), dan sesi 45'/60' jadi lebih pendek.

| Keputusan | Detail |
| --- | --- |
| Logika generator tidak diubah | Tidak ada aturan baru di `lib/generator`. Masalahnya kekurangan gerakan, bukan cara menyusun. |
| 5 gerakan cadangan tanpa alat | Upper Push: **Push-Up**, **Knee Push-Up**, **Wall Push-Up** (progresi Wall → Knee → Push-Up). Upper Pull: **Prone Y-T-W Raise**, **Prone Reverse Snow Angel**. Kebutuhan alat `[]`, `fallback: true`. |
| Hanya cadangan | Gerakan cadangan otomatis aktif **hanya bila** kategorinya tidak punya gerakan non-cadangan yang bisa dipakai. Profil yang punya alat tidak berubah (★ & rotasi tetap); pengguna boleh mencentangnya manual di Setting › Gerakan. |
| ★ | Push-Up multi-joint, `ANCHOR_SINCE` 2026-10-22: tidak menggeser ★ blok yang sedang berjalan. Empat lainnya bukan ★. |
| Tanpa Superman | Superman (ekstensi lumbal tengkurap) sengaja tidak dipakai: bertentangan dengan prinsip Spine-Friendly (APT/hiperlordosis). Y-T-W & snow angel dilakukan dengan dada rendah dan glute aktif; gerak dari tulang belikat. |
| Tidak ada gerakan tarik sejati tanpa alat | Dataset free-exercise-db tidak punya tarik vertikal/horizontal tanpa bar/meja. Y-T-W & snow angel melatih punggung atas & bahu belakang, bukan pengganti row/pull-up. Pesan di Strength menyarankan alat yang dibutuhkan. |
| Pesan alat | Bila jenis sesi tidak punya satu pun gerakan utama kategorinya (Upper Push → upperPush, Upper Pull → upperPull, Lower/Full → lower), misalnya karena cadangan dimatikan: "{Jenis} belum bisa disusun dengan gerakan aktif", kombinasi alat minimal yang dibutuhkan, dan gerakan yang bisa diaktifkan. |
| Sesi lebih pendek | Bila gerakan aktif tidak cukup untuk mengisi durasi: catatan "Sesi lebih pendek dari {durasi}' karena gerakan aktif terbatas." Sesi tidak diisi gerakan berulang. |
| Gambar | Push-Up dari free-exercise-db (`Pushups`); empat lainnya tanpa padanan → placeholder "Gambar belum tersedia". |

Jaminan test: semua jenis ST × 3 durasi × 3 kesulitan × 25 seed × (blok 1, deload, blok 2, bebas) dengan profil netral → tidak error, lolos `validateStrength`, durasi ≤ target + 2', dan Upper Push/Pull selalu berisi ≥ 1 gerakan kategorinya.

## 12. Kirim ke jam (0.17)

Workout lari dikirim ke kalender intervals.icu sebagai **workout terstruktur**, lalu intervals.icu meneruskannya ke jam yang terhubung ([RELEASE-1.0](RELEASE-1.0.md) #6). Ini aturan **ekspor**, bukan aturan saran: isi workout sama dengan yang tampil di generator atau kartu sesi. Kode: [`lib/intervals/workout-export.ts`](../lib/intervals/workout-export.ts), diuji `workout-export.test.ts` untuk ke-13 pola dan semua kartu program.

**Format.** Teks workout native intervals.icu di field `description` (dokumentasi API: endpoint event menerima "native Intervals.icu format"). Sintaks dari panduan Workout Builder dan "Specify workouts using absolute pace" (forum intervals.icu, 2025):

```
Warmup
- Jalan cepat dynamic drill ringan 5m 13:00-10:00/km Pace

Norwegian 4x
- Interval 4m 6:02-5:47/km Pace
- Recovery jog 3m 9:43-8:43/km Pace intensity=rest

Cooldown
- Jog jalan santai 8m 9:43-8:43/km Pace
```

| Aturan | Alasan |
| --- | --- |
| **Setiap langkah punya target pace absolut** (`lambat-cepat/km Pace`) | Huawei membuang langkah tanpa target (pengembang intervals.icu, forum Huawei, Mar 2026) |
| Langkah lari: pace zona (`runTargets`, dari Setting › Zona atau VDOT) | Sama dengan yang tampil di generator |
| **Jog pemulihan: batas lambat Easy sampai 60 dtk/km lebih lambat** | Jog "santai" tidak punya pace di generator; rentang lebar supaya jam tidak terus berbunyi |
| **Jalan: 10:00–13:00/km** | Jalan cepat sampai jalan santai |
| Jog/jalan di bagian inti diberi `intensity=rest` | Contoh resmi halaman Huawei (`2m Z1 Pace intensity=rest`) |
| Tanpa `ramp` | Tidak semua platform mendukung ramp |
| Ulangan memakai `Judul Nx` dengan ≥ 2 langkah; **ulangan satu langkah diurai** jadi N langkah | Huawei mengabaikan jumlah ulangan bila isinya satu langkah; intervals.icu tidak mendukung ulangan bersarang |
| 15/15 tiga set = tiga blok `20x` dipisah langkah jog | Tanpa nesting |
| Header `Warmup` / `Cooldown` | Penanda bagian. Belum terdokumentasi apakah jam membacanya sebagai tipe langkah |
| HR & RPE bukan target, hanya baris catatan `Acuan HR: …` | Satu satuan per workout; HR absolut (bpm) tidak terdokumentasi |
| Cue tanpa angka dan tanda baca, maks 40 karakter | Teks sebelum durasi menjadi cue; angka bisa terbaca sebagai durasi atau target |

**Syarat di intervals.icu.** Threshold pace lari harus diisi (Settings › Run › Pace settings). Tanpa itu unggah ke Huawei gagal dengan "Workout has no suitable steps" walau sintaksnya benar (forum intervals.icu, Juni 2026). Setelah kirim, server memeriksa `sportSettings[].threshold_pace` dan memberi tahu bila kosong; event tetap masuk kalender.

**Kartu sesi program.**
- **Long run:** jalan 5' + `Nkm` pace Easy + jalan 5'. Long run progresif: `N-3 km` Easy lalu `3km` race pace. Bila saran memendekkan long run, km yang dipendekkan yang dikirim.
- **Race pace n×km:** Easy 10', `n x` [jarak race pace + jog 3' istirahat], jog 10'.
- **Sharpener:** Easy 15', `4x` [1' race pace + jalan 1' istirahat], jalan 2'.
- **Lomba tidak dikirim** (intervals.icu punya kategori lomba sendiri). Kartu quality yang tidak dikenali tidak dipaksa.
- **"Kirim minggu ini"** mengirim versi rencana (level, durasi, pola) dengan seed dari id sesi. Penyesuaian saran hari itu berlaku bila sesi dibuka di generator lalu dikirim ulang.

**Tanggal & id.**
- Tanggal bawaan: hari ini di generator; hari disarankan di program, atau hari ini bila sudah lewat.
- Id luar event: `ha:s:<id sesi>` untuk sesi program, `ha:g:<tanggal>` untuk generator bebas.
- Kirim ulang dengan id yang sama memperbarui event itu, juga bila event sudah digeser di kalender (dicari ±14 hari).

**ST** tidak dikirim sebagai workout. Opsional (Setting › Tampilan & program, bawaan mati): catatan teks `NOTE` "ST Lower 45 menit" dengan id `ha:st:<tanggal>`.
