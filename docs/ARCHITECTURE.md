# Arsitektur

## Gambaran besar

```mermaid
flowchart LR
  subgraph Server["Server (Next.js, Vercel)"]
    ENV[".env: INTERVALS_API_KEY"]
    CLIENT["lib/intervals/client.ts<br/>(server-only, Basic Auth)"]
    DS["lib/intervals/data-source.ts<br/>live / Demo Mode"]
    NORM["normalize.ts<br/>field null → aman,<br/>cadence ×2"]
    CTX["Konteks latihan<br/>readiness · coach · blok · cadence"]
    ENV --> CLIENT --> DS --> NORM --> CTX
    MOCK["lib/mock-data.ts"] -. tanpa API key .-> DS
    PROXY["proxy.ts<br/>sandi aplikasi"]
    SYNCAPI["/api/sync<br/>lib/sync/store.ts (server-only)"]
    PROXY --> SYNCAPI
  end

  ICU[("intervals.icu API")] <--> CLIENT
  REDIS[("Upstash Redis<br/>milik pengguna (opsional)")] <--> SYNCAPI

  subgraph Browser["Browser / PWA di HP"]
    GEN["lib/generator/*<br/>(modul murni)"]
    VAL["validate.ts<br/>sanitizer + validator"]
    PROG["lib/progression.ts"]
    LOG[("localStorage<br/>log sesi · Setting")]
    SET["lib/athlete-settings.ts<br/>profil efektif"]
    SET --> GEN
    UI["Komponen React"]
    GEN --> VAL --> PROG --> UI
    LOG --> PROG
    UI -- Catat sesi --> LOG
    SYNCC["lib/sync/client.ts<br/>+ engine.ts (merge)"]
    LOG <--> SYNCC
  end
  SYNCC <-- sesi cookie --> PROXY

  PROFILE["config/athlete-profile.json<br/>(default)"] --> SET
  LOG --> SET
  PROFILE --> CTX
  CTX -- props, tanpa API key --> UI
```

## Prinsip desain

**1. API key tidak pernah sampai ke browser.** Semua panggilan intervals.icu ada di [`lib/intervals/client.ts`](../lib/intervals/client.ts), yang memakai `import "server-only"`, sehingga build akan gagal jika file ini diimpor dari komponen client. Halaman adalah Server Component yang mengambil data lalu mengirim hasil olahan (bukan key) sebagai props.

**2. Generator adalah fungsi murni.** `generateRunWorkout` dan `generateStrengthWorkout` menerima input + seed dan selalu mengembalikan hasil yang sama untuk input yang sama. Tidak ada I/O, tanggal, atau `Math.random()` di dalamnya. Semua konteks (blok periodisasi, cadence) masuk sebagai parameter. Karena itu generator bisa berjalan di browser (cepat, tanpa request) sekaligus diuji tuntas di Vitest.

**3. Pembuat pola ≠ penjaga aturan.** Pembuat pola (`run.ts`, `strength.ts`) bebas berkreasi. [`validate.ts`](../lib/generator/validate.ts) lalu:
- **menyanitasi**: membuang gerakan tidak terdaftar atau terlarang, meng-clamp RPE ≤ 7 dan beban ≤ batas library;
- **memvalidasi**: memeriksa prehab wajib, stabilitas panggul, urutan Upper Pull, dan toleransi durasi.

Pelanggaran akan melempar `WorkoutValidationError`. Hal yang sama berlaku untuk progresi beban: rekomendasi dari riwayat di-clamp lagi ke rentang library.

**4. Semua data eksternal dianggap bisa kosong.** Huawei Watch Fit 4 sering mengirim field null. [`normalize.ts`](../lib/intervals/normalize.ts) mengubah setiap field menjadi `number | undefined` yang aman, dan UI menampilkan `·`. Salinan Strava datang tanpa isi (intervals.icu tidak boleh meneruskannya lewat API) dan dibuang oleh [`dedupe.ts`](../lib/intervals/dedupe.ts) bila ada rekaman lain dari sesi yang sama. Aktivitas tanpa `id` dibuang.

**5. Zona waktu WIB.** Semua tanggal dihitung di UTC+7 ([`lib/date.ts`](../lib/date.ts)), dan minggu kalender dihitung Senin–Minggu.

**6. Sandi aplikasi berlapis (0.12.0).** `proxy.ts` mengunci halaman dan API, tetapi pengambilan data tidak bergantung padanya: `intervalsGet` memeriksa sesi lagi lewat `lib/auth/guard.ts`, sesuai anjuran Next.js agar proxy bukan satu-satunya pemeriksa. Sandi dan `SESSION_SECRET` hanya dibaca di server; browser hanya menerima status (`off` / `misconfigured` / `on`) untuk halaman `/unlock` dan boolean untuk kartu Keamanan.

## Modul

| Modul | Tanggung jawab | Berjalan di |
| --- | --- | --- |
| `lib/intervals/client.ts` | HTTP ke intervals.icu, Basic Auth, error terstruktur (401/403/404/429 dengan `retryAfterSec`/5xx/timeout). 0.17: `intervalsRequest` untuk GET/POST/PUT/DELETE, `intervalsGet` memakainya | Server |
| `lib/migrations/schema.ts`, `lib/migrations/device.ts` | Migrasi data berversi (1.0): `DATA_SCHEMA_VERSION`, daftar `MIGRATIONS` berurutan & idempoten atas bagian data (bentuk payload sinkron). Perangkat: dijalankan sekali per halaman sebelum penyimpanan membaca localStorage (`ensureDeviceMigrated` dari `readStored` & store log/PR/sesi/check-in), snapshot `hybrid-athlete.pre-migration` dulu, versi di `hybrid-athlete.schema`. Server: `migrateServer` di `lib/sync/server.ts` (snapshot `before-migrate-*`, tulis bersyarat `rev`, versi di `ha:sync:schema`; versi lebih baru → GET `blocked`, POST 409). Cadangan: `upgradeBackup` v1 → v7 lalu `migrate` (`lib/backup.ts`). Dijaga `migrations.test.ts` & `backup-fixtures.test.ts` | Murni (+ client) |
| `lib/app-info.ts`, `lib/app-release.ts`, `app/api/app/latest/route.ts`, `components/settings/AboutCard.tsx` | Setting › Tentang & versi (1.0): versi dari package.json (server, dikirim sebagai prop), tanggal rilis, tautan, semver; rilis terbaru dari GitHub Releases tanpa token (cache 6 jam, batas 3 detik, gagal = diam) | Murni / server / client |
| `.github/workflows/upstream-update.yml`, `scripts/upstream-update.mjs`, `.github/workflows/release.yml`, `scripts/release-notes.mjs` | Pembaruan untuk salinan & fork (1.0): PR dari rilis upstream (patch tag dasar → target, `git apply --3way`, konflik = PR draft, tanpa merge otomatis, CI lewat `workflow_dispatch`); GitHub Release dari CHANGELOG saat tag `v*` di upstream. Dijaga `upstream-update.test.ts` (termasuk repo git sementara) dan `actionlint` di CI | CI / skrip |
| `lib/help.ts`, `app/bantuan/page.tsx` | Halaman Bantuan (1.0.0-rc.2): teks murni per topik (saran Gita, program, mode latihan, kirim ke jam, cadangan), langkah per merek dari `WATCH_STEPS`, tautan ke docs/GUIDE.md, LIMITATIONS.md, REFERENCES.md lewat `DOCS`. Halaman statis, ikut disimpan service worker (`WARM_ROUTES`). Dijaga `help.test.ts` dan e2e `help.spec.ts` | Murni / server |
| `scripts/check-links.mjs` | Pemeriksa tautan semua Markdown (1.0.0-rc.2): tautan relatif, anchor, dan tautan ke repo ini di GitHub dicocokkan ke file lokal, tanpa jaringan; dijalankan `install-docs.test.ts` di CI, `--external` untuk laporan manual | Skrip |
| `lib/env-schema.ts`, `lib/docs-links.ts`, `scripts/session-secret.mjs` | Satu sumber kebenaran env (0.17): nama, wajib di tombol Deploy, rahasia/tidak, deskripsi, asal nilai; `deployButtonUrl()` merakit URL `vercel.com/new/clone` (env wajib saja, tanpa nilai & tanpa `envDefaults`); tautan dokumen untuk onboarding; `npm run secret` mencetak `SESSION_SECRET` acak. Dijaga `env-schema.test.ts` (setiap `process.env.X` di kode ada di skema, `.env.example`) dan `install-docs.test.ts` (URL di README, tautan & anchor dokumen) | Murni / skrip |
| `lib/intervals/watch.ts` | Merek jam, langkah sampai di jam per merek, sakelar unggah athlete (`huawei_upload_workouts`, `icu_garmin_upload_workouts`, `coros_upload_workouts`), `push_errors` event → teks. Hanya membaca; tidak ada API untuk mendorong event ke jam (0.17) | Murni |
| `lib/hr-zones.ts`, `components/settings/HrZonesSettings.tsx` | Zona HR lari (bawaan / LTHR Friel / HR maks Edwards / manual), validasi tanpa tumpang tindih, target per jenis langkah; RPE ST per level 4–7 (0.17). Tersimpan di `settings.hrZones` / `settings.strengthRpe` (sinkron & cadangan), masuk profil lewat `resolveProfile` (`hrTops`, `strengthRpe`) dan dipakai `runTargets`, `buildProgram`, `generateStrengthWorkout`. LTHR & HR maks awal dari `getRunHrRefs` (cache 1 jam). Tidak dibaca coach/ambang | Murni / client |
| `lib/intervals/workout-export.ts` | Workout lari & kartu sesi program → teks workout native intervals.icu (target pace tiap langkah, tanpa ramp, tanpa ulangan satu langkah), catatan ST `NOTE`, id luar `ha:s:`/`ha:g:`/`ha:st:`, hash isi (0.17) | Server & client (murni) |
| `lib/intervals/calendar.ts`, `app/api/intervals/workout/route.ts` | `POST /api/intervals/workout` (0.17): validasi body (≤ 16 KB), cari event per id luar ±14 hari → PUT (duplikat dihapus) atau POST; hapus = cari lalu DELETE. Respons hanya `{ status }` atau `{ status: "error", code, retryAfterSec? }`; tanpa key = `demo`, tanpa panggilan keluar | Server |
| `lib/intervals/send-status.ts`, `lib/intervals/send-store.ts` | Teks status, pesan error dengan langkah berikutnya, catatan perangkat; catatan "sudah dikirim" (`hybrid-athlete.sent-workouts.v1`) dan antrean offline (`hybrid-athlete.send-queue.v1`, aksi terakhir per id menang, dikirim saat online oleh `OfflineAgent`). Hanya perangkat ini, tidak disinkron | Murni / client |
| `components/intervals/SendToWatch.tsx`, `WeekSend.tsx` | "Kirim ke jam" (tanggal, status, Kirim ulang, Hapus dari kalender, catatan perangkat) di Generator Lari, kartu sesi program, dan catatan ST; "Kirim minggu ini" dan tawaran hapus event sesi yang tidak ada lagi di program | Client |
| `lib/intervals/data-source.ts` | Pilih data live atau Demo Mode, rakit `TrainingContext`; `getInsightData` (0.15.0): aktivitas 182 hari (12 minggu + jendela VDOT 90 hari + minggu pembanding) dan wellness 84 hari, 2 request paralel per buka `/insight`, tanpa cache data bersama | Server |
| `lib/intervals/normalize.ts` | Respons mentah → tipe aman | Server (dan mock) |
| `lib/intervals/dedupe.ts` | Buang rekaman ganda sesi yang sama (mis. Huawei + salinan Strava kosong), simpan yang paling lengkap | Server (dan mock) |
| `lib/intervals/splits.ts` | Split per km dari stream time/distance/HR/cadence. `buildTrack` membersihkan jarak (hanya naik, tolak lonjakan > 12 m/s & reset) dan meratakan jarak bertangga; status bergerak dari kecepatan antar titik-ubah (ambang lari 30:00/mil seperti Strava). Batas km diinterpolasi, sisa < 50 m digabung. Jarak yang hanya dibagi rata diganti GPS (`latlng`). Hasil divalidasi terhadap ringkasan aktivitas | Server (dan mock) |
| `lib/intervals/summary.ts` | Ringkasan 7 hari, rata-rata cadence | Server |
| `lib/readiness.ts` | Sinyal HRV / resting HR / sesi kemarin; sejak 0.14.3 hanya sinyal yang tersedia dan kalimat dasar (`basis`) | Server |
| `lib/checkin.ts`, `lib/checkin-store.ts` | Check-in harian (0.15.2): validasi, gabungan per tanggal dengan tombstone, saran yang hanya menurunkan (`checkinAdvice`, `withCheckin`); penyimpanan perangkat (`hybrid-athlete.checkins.v1`), bagian sinkron `checkins`, cadangan v6 | Murni / client |
| `lib/thresholds.ts` | Ambang pribadi (0.15.2): HR berat 90% LTHR, baseline HRV (ln rMSSD, SWC 0,5 SD) & resting HR 30 hari, status teks; `getRunThreshold` di `data-source.ts` mengambil LTHR lari (`GET /athlete/{id}`, cache memori 1 jam) dan menandai aktivitas (`hardHrBpm`) | Server & client (murni) |
| `lib/insight/monthly.ts`, `lib/insight/checkin-trend.ts` | Ringkasan bulan lalu (km, hari ST, PR baru, VDOT, otot terlewat; kartu tanggal 1–7) dan seri check-in harian (0.15.2) | Client (murni) |
| `lib/wellness-signals.ts` | Sinyal wellness yang tidak dikirim jam dalam 14 hari = tidak tersedia (0.14.3) | Server & client (murni) |
| `lib/coach.ts` | Saran 80/20, progresi km, concurrent, + `suggestFor()`; sejak 0.14.1 ST 7 hari (sesi, menit, beban AU), aturan hari yang sama (`sameDayAdvice`), `todayDone`, dan `withStSessions` (saran server + sesi perangkat) | Server & client |
| `lib/program.ts` | Program target murni: fase, long run, sesi per minggu (dengan `kind` & `minutes` sejak 0.13) | Server & client |
| `lib/program/settings.ts` | Pengaturan program di perangkat + `ProgramOverride`, `programIdOf`, `isProgramActive`, `baseLongRunKm` (30 hari sebelum mulai), `mergeOverrides` per sesi. Sejak 0.13.3: Hari H, migrasi program lama, `createProgram` (arsip + program baru), `ArchivedProgram`, `mergeArchived`, `routeOverrides` | Server & client (murni) |
| `lib/program/sessions.ts` | Sesi rencana ber-id `{programId}:{minggu}:{hari}:{jenis}` termasuk ST (dengan fase, 0.14.1), penerapan override move/skip | Server & client (murni) |
| `lib/program/st-phase.ts` | ST per fase (0.14.1): aturan level/durasi/batas set/beban ditahan, slot ST kaki ≥ 8 hari & Upper ≥ 3 hari sebelum Hari H, `applyPhaseRule` | Server & client (murni) |
| `lib/program/compliance.ts` | Kepatuhan mingguan (0.14.3): pencocokan di minggu kalender yang sama, jenis cocok lalu hari disarankan terdekat, status terpenuhi / sebagian / belum / dilewati dengan tanggal aktual, status & ringkasan minggu; ST dari sesi mode latihan tanpa hitung dobel | Server & client (murni) |
| `lib/program/week-plan.ts` | Sesi minggu ini, rekomendasi hari ini (tidak memblokir), lewati, catatan akhir minggu (0.14.3) | Server & client (murni) |
| `lib/calendar.ts` | Item kalender di tanggal asli (termasuk ST lokal) & penanda rencana (0.14.3) | Server & client (murni) |
| `lib/program/range.ts`, `app/api/activities/route.ts` | `GET /api/activities?oldest=` (maks 200 hari, `private, max-age=300`) memakai `getActivities`; sesi sandi tetap diperiksa `intervalsGet` | Server |
| `lib/program/to-generator.ts` | Pemetaan sesi rencana → isian generator lari/ST atau kartu sesi program (0.13.1), teks salin kartu, query prefill & parser-nya, `todaySession`, `planToday` | Server & client (murni) |
| `lib/program/prediction.ts` | Perkiraan waktu lomba (0.13.2): sumber VDOT (hasil lomba 90 hari, lalu lari utuh ≥ 3 km), invers VDOT per jarak, keyakinan, Riegel, `targetGap`, `zoneOffer` | Server & client (murni) |
| `lib/program/timeline.ts` | Hari H & saran lama program (0.13.3): tabel rekomendasi umum, `weeksBetween`, minimum data (`nextLongRun` dari `lib/program.ts`), band + alasan + tanggal paling awal, `programShape` (inti + pre-Base), ringkasan fase, kesiapan HM/FM, jarak antar maraton, selisih VDOT | Server & client (murni) |
| `lib/program/use-program-plan.ts` | Hook: pengaturan program + aktivitas dari server (+ satu ambilan tambahan bila program butuh data lebih lama) → program, sesi, kepatuhan di client (D3); `decide()` menyimpan keputusan geser/lewati sebagai override. Sejak 1.4.0 `active` hanya bila status `aktif`; `archived[].allSessions` dan `dataFrom` (tanggal awal data yang benar-benar diambil) untuk laporan | Client |
| `lib/program/status.ts` | Status program (1.4.0): `aktif`/`nonaktif`/`selesai`/`diarsipkan`, `activate` (tukar dengan program utama), `deactivate` (jeda), `archive`, `addProgram`, `ensureSingleActive`, `switchNotice` | Server & client (murni) |
| `lib/program/day-prefs.ts` | Hari disarankan (1.4.0): validasi, `placeSessions`, peringatan lunak, `applyDayPrefs` setelah `buildProgram` (bawaan identik dengan jadwal lama) | Server & client (murni) |
| `lib/program/wizard.ts`, `wizard-view.ts` | Wizard "Buat program" (1.4.0): langkah, validasi, draf berversi, jarak custom, kondisi dari data, pratinjau program, baris minggu & fase untuk grafik | Server & client (murni) |
| `lib/program/assessment.ts` | Penilaian wizard dari aturan 0.13.3 (daya tahan, volume, kualitas) dan sesi yang ditekankan | Server & client (murni) |
| `lib/program/consumer.ts`, `use-active-program.ts` | Program nonaktif = tanpa program untuk semua konsumen (1.4.0): `buildPlan`, `visibleSessions` (riwayat sampai jeda), `prefillLive`; hook `useActiveProgramId`, `useLivePrefill` untuk generator | Murni / client |
| `app/program/baru/page.tsx`, `components/program/wizard/`, `PlanOverviewChart.tsx`, `ProgramList.tsx` | Wizard layar penuh tanpa BottomNav, grafik ringkasan SVG dengan "Lihat tabel", daftar program dengan aksi | Server + client |
| `lib/program/recap.ts`, `lib/program/report.ts` | Laporan program (1.4.0): rumus kelengkapan (terpenuhi 1, sebagian 0,5; jeda dan minggu tanpa data di luar penyebut), total lari/ST/kalori, seri `x/y` per minggu, perubahan perkiraan sejak `baseline`, Catatan Gita dari templat (maks 4 kalimat), `reportEnd` (berhenti di jeda terakhir bila status tersimpan bukan aktif), rekap dibekukan `recap` v1 + `parseRecap` (`canFreeze`) | Server & client (murni) |
| `lib/program/recap-card.ts`, `programCardSvg` di `lib/share-card.ts` | Kartu PNG rekap program: layout 1080 lebar dengan elemen kartu mingguan, peran `brandDim` untuk sebagian, story/feed dipusatkan (`programOffsetY`), nama file `hybrid-athlete-program-{id}.png` | Server & client (murni) |
| `app/program/laporan/page.tsx`, `components/program/report/` | Rute `/program/laporan?id=` (id divalidasi): aktivitas 200 hari dari server; `ProgramReport` mencari program utama/lain/arsip, menghitung laporan di client, membekukan rekap sekali; `WeeklyCompletionChart` (SVG sendiri, bisa digeser, "Lihat tabel"); `ShareProgram` (sheet PNG) | Server + client |
| `lib/generator/block.ts` | Posisi blok & deload dari tanggal | Server |
| `lib/generator/run.ts`, `strength.ts` | Pembuat pola | Client |
| `lib/generator/validate.ts` | Sanitizer + validator | Client |
| `lib/generator/variation.ts` | Deteksi variasi & seed berikutnya yang pasti berbeda | Client |
| `lib/generator/format.ts` | Teks salin & format Set Huawei | Client |
| `lib/progression.ts` | Aturan 2-for-2 (aturan lama), penerapan ke workout; sejak 0.14.0 saat aturan batas beban aktif: syarat naik relatif (RPE ≤ target − 1), double progression saat mentok (rentang tetap, tempo/jeda, varian `harderVariant`), alasan berangka (saran Gita), titik awal dari PR | Client |
| `lib/st-session.ts`, `lib/st-session-store.ts` | Sesi ST mode latihan (0.14.1): validasi, gabungan per id dengan tombstone, session-RPE (RPE × menit), kelengkapan set, dedupe dengan aktivitas strength intervals.icu; sejak 0.15.1 rincian set opsional (`sets`: gerakan, kg/band, rep/detik, tempo); penyimpanan perangkat (`hybrid-athlete.st-sessions.v1`) | Murni / client |
| `lib/workout-state.ts` | Keadaan mode latihan (0.14.1): centang set, timer istirahat/tahan berbasis jam, lanjut setelah ditinggal, `finishWorkout` → sesi + log ★ | Murni |
| `lib/insight/weeks.ts` | Minggu Insight Senin sampai Minggu (WIB, string UTC bebas DST), minggu berjalan, label minggu (0.15.0) | Server & client (murni) |
| `lib/insight/fitness.ts` | Seri harian CTL/ATL/Form 6/12 minggu, hari kosong tetap kosong, sinyal `load` tidak tersedia, kalimat ringkasan (0.15.0) | Server & client (murni) |
| `lib/insight/run-trends.ts` | Km mingguan easy/berat (`isHardRun`), kenaikan > 30% (ambang coach), cutback/deload, median pace/HR/cadence easy run, target cadence, kalimat ringkasan (0.15.0) | Server & client (murni) |
| `lib/insight/vdot-trend.ts` | VDOT per minggu dari sumber `prediction.ts` dengan data sampai minggu itu, keyakinan, VDOT target & selisih detik/km (0.15.0) | Server & client (murni) |
| `lib/insight/strength-trends.ts` | Kerja ST (`stWork`: set rinci, atau perkiraan dari log ★ untuk data lama), volume per pola & minggu (set, kg × rep, detik, rep tanpa beban), AU mingguan, kalimat ringkasan (0.15.1) | Client (murni) |
| `lib/insight/muscle-load.ts` | Skor otot frekuensi/volume dengan bobot 1/0,5, tingkat peta & legenda, otot jarang dilatih 14 hari, gerakan tersedia per otot, region → otot (0.15.1) | Client (murni) |
| `lib/insight/pr-trend.ts` | Seri PR per gerakan dari PR + log ★, penanda rep/tempo/varian, batas alat & "mentok sejak" (0.15.1) | Client (murni) |
| `lib/insight/compliance-trend.ts`, `lib/insight/activity-heatmap.ts` | Kepatuhan per minggu (lari & ST terpisah, dilewati tidak dihitung); kelas hari lari / ST / keduanya / istirahat dari `calendarItems` (0.15.1) | Client (murni) |
| `components/charts/HeatGrid.tsx`, `MuscleMap` (`levels`, `dashed`, `onSelect`) | Grid kalender minggu × hari; mode heatmap peta otot (0.15.1) | Client |
| `components/insight/StrengthTrends.tsx`, `ProgramCalendarTrends.tsx` | Bagian Kekuatan dan Program & kalender di `/insight`; Demo Mode menambah data ST fiktif (`mockInsightStrength`) tanpa menulis ke perangkat | Client |
| `components/charts/chart-scale.ts`, `LineChart.tsx`, `BarChart.tsx`, `ChartCard.tsx` | Skala & tata letak murni; grafik garis & batang bertumpuk SVG; kerangka ringkasan + "Lihat tabel" (0.15.0) | Murni / client |
| `app/insight/page.tsx`, `components/insight/InsightView.tsx` | Rute `/insight` (tanpa tab baru): data intervals.icu dari server, hasil lomba/program/blok dari perangkat, rentang 6/12 minggu dipotong di client | Server + client |
| `lib/week-ledger.ts` | Baris Week Ledger per hari: km lari + ST per sesi setelah dedupe. Sejak 1.1.0 tampil di Tren (`/insight#minggu-ini`) | Murni |
| `lib/weekly/training-week.ts` | Minggu latihan multi-aktivitas (1.3.0): sesi per olahraga (run, ride, strength, other) setelah dedupe (`dedupeActivities` di server, `dedupeStSessions` untuk ST lokal vs WeightTraining), indoor dari `Activity.indoor`, segmen bertumpuk per hari, total, pilihan kolom ringkasan (maks 3, gabungan "other"), `trainingWeeks` untuk grafik Tren | Murni |
| `lib/weekly/training-card.ts`, `components/profile/WeekCard.tsx` | Kartu "Minggu ini · latihan" (1.3.0): teks kolom & aria (dict `TRAINING_CARD`), tabel per hari, layout 1080×1920 dengan arsir indoor; kartu Profil (client, karena sesi ST ada di perangkat) dengan pilihan Semua latihan / Lari | Murni + client |
| `lib/week-run-card.ts` | Kartu "Minggu ini · lari" (1.1.0, sejak 1.3.0 pilihan "Lari"): model minggu kalender WIB, teks EN/ID, dan layout elemen 1080×1920; tipe `CardElement` dipakai bersama kartu latihan | Murni |
| `lib/share-card.ts`, `lib/share-export.ts`, `components/share/ShareWeekSheet.tsx` | Ekspor kartu mingguan (1.1.0; 1.3.0 jenis kartu latihan/lari, pola arsir, biru sepeda per tinta): ukuran story/feed, opsi, nama file, string SVG transparan (murni); font next/font disematkan sebagai data URL lalu SVG digambar ke canvas → PNG (browser); sheet dengan Web Share API / Unduh PNG | Murni + client |
| `lib/coach-collapse.ts`, `lib/carousel.ts`, `components/ui/InfoCarousel.tsx` | Kartu Saran Gita yang bisa dilipat (aturan per hari & buka otomatis) dan carousel info scroll-snap untuk Wellness (1.1.0) | Murni + client |
| `lib/movements/muscle-regions.ts` | Nama otot kurasi → region SVG depan/belakang, otot tanpa region & gerakan teks saja (dengan alasan), ringkasan otot sesi | Murni |
| `lib/buy-reminder.ts` | Pengingat beli plat per area (lower, upper push, upper pull): syarat 80% mentok di batas alat selama 2 sesi, plat yang membuka progresi terbanyak, tanda tangan untuk tutup/muncul lagi | Server & client (murni) |
| `lib/training-log.ts` | Penyimpanan log (localStorage) + ekspor/impor | Client |
| `lib/conditions.ts` | Katalog kondisi berbasis riset → aturan generator | Server & client |
| `lib/run-zones.ts` | Rumus VDOT Daniels, invers (`timeForVdot`) & VDOT zona tersimpan (`zoneVdot`, 0.13.2), parser & format pace | Server & client |
| `lib/equipment.ts` | Kebutuhan alat per gerakan, beban yang bisa dirakit dari plat dan item berbobot tetap (dumbbell fixed, kettlebell; 0.14.0), `buildableLoads`, `equipmentCap` | Server & client |
| `lib/load-bounds.ts` | Batas beban 0.14.0: persetujuan & toggle (`loadRule`), batas keamanan per kondisi, `loadBounds` = min(alat, keamanan), `aboveLibrary` | Server & client (murni) |
| `lib/prs.ts`, `lib/pr-store.ts` | PR kemampuan: validasi, gabungan per id dengan tombstone, PR terbaik/terbaru, deteksi dari log; penyimpanan perangkat (`hybrid-athlete.prs.v1`) | Murni / client |
| `lib/athlete-settings.ts` | Pengaturan Setting (termasuk profil dasar sejak 0.11) + `resolveProfile()` → profil efektif (JSON netral + pengaturan perangkat), format target lomba, gerakan cadangan (`fallback`) aktif otomatis bila kategorinya kosong, `sessionCoverage()` untuk pesan alat di Strength | Server & client |
| `lib/settings-store.ts` | Hook `useAthleteSettings` / `useResolvedProfile`, `useBlockMode` / `useBlockContext` (blok dihitung dari profil perangkat), `useIsClient` | Client |
| `lib/onboarding.ts` | State machine onboarding murni: langkah, syarat lanjut, lewati, lanjut dari langkah tersimpan, pengguna lama (`migrated`), versi disclaimer, `gateDecision`, langkah pasang otomatis selesai saat standalone, `confirmProtection`, `pendingReminders`, `completeTour` | Server & client |
| `lib/tour.ts` | Langkah tur in-app (rute + target `data-tour`), `placePopover` (bawah → atas → sisi lebih lega, dijepit ke viewport & safe area), `holeRect` | Server & client (murni) |
| `lib/onboarding-store.ts` | Hook status onboarding + deteksi data sebelum 0.11 | Client |
| `lib/backup.ts` | Format cadangan v7 murni (`buildBackup`, `parseBackup`, `upgradeBackup`, `applyBackup`) dengan PR, sesi ST, check-in, dan versi skema; v1–v6 tetap diterima | Server & client |
| `lib/backup-store.ts` | `BackupStore` di atas localStorage, ekspor/impor file | Client |
| `components/onboarding/*` | `OnboardingGate` (di layout), `OnboardingWizard` (`/onboarding`, memakai ulang komponen Setting), `TermsStep`, `ConnectionStep`, `ProtectStep`, `InstallStep` (juga dipakai `components/settings/PendingCard.tsx`), `Tour` (`TourProvider` di layout: spotlight, pindah tab, `useTour().start` dari ringkasan onboarding & Setting) | Client |
| `lib/intervals/connection.ts` | Pemetaan hasil `GET /athlete/{id}` → status koneksi (`ok`, `missing`, `unauthorized`, `forbidden`, `not_found`, `network`) + nama atlet saja | Server & client (murni) |
| `proxy.ts` | Kunci sandi aplikasi dan CSP dengan nonce per request (0.16; nonce lewat header `x-nonce` ke layout) (Next.js 16: middleware = proxy, runtime Node.js; sejak 0.16 `sw.js`, `sw-rules.js`, `/offline` publik). Tanpa `APP_PASSCODE` meneruskan semua; selain itu halaman → `/unlock?next`, API → 401. Matcher mengecualikan `_next/static`, manifest, ikon | Server (proxy) |
| `lib/auth/config.ts` | `passcodeConfig(env)`: `off` / `misconfigured` (sandi < 8 karakter atau secret < 32 byte, gagal tertutup) / `on` | Server (murni) |
| `lib/auth/session.ts` | Cookie `ha_session` = `v1.<exp>.<HMAC>`; tanda tangan menyertakan sidik jari sandi; `checkPasscode` & verifikasi memakai `timingSafeEqual` | Server |
| `lib/auth/access.ts` | Keputusan proxy murni (`decide`), daftar path publik, `sanitizeNext` (hanya path di situs ini) | Server (murni) |
| `lib/auth/rate-limit.ts` | 5 gagal / 15 menit per IP (hash). Upstash REST lewat `fetch` bila `KV_REST_API_*` / `UPSTASH_REDIS_REST_*` ada, jatuh ke memori bila gagal | Server |
| `lib/auth/unlock.ts`, `app/api/unlock/route.ts`, `app/api/lock/route.ts` | POST unlock (204 + cookie, 401 sisa percobaan, 429 Retry-After, 503 konfigurasi tidak lengkap) dan lock (hapus cookie) | Server |
| `lib/auth/guard.ts` | `isRequestUnlocked()` dipanggil di awal `intervalsGet`: request tanpa sesi tidak pernah memicu panggilan intervals.icu (error `LOCKED`) | Server |
| `lib/redis.ts` | Upstash REST lewat `fetch` (`/pipeline`), env `UPSTASH_REDIS_REST_*` lalu `KV_REST_API_*`; dipakai batas percobaan & sinkron | Server |
| `lib/log-entries.ts` | Entri log untuk sinkron: id deterministik untuk entri lama, `updatedAt`, tombstone, `mergeLogs` per id (komutatif & idempoten), pemadatan tombstone 90 hari | Server & client (murni) |
| `lib/sync/parts.ts` | Bagian profile, settings, program, preferences, onboarding, log, prs (0.14.0), sessions (0.14.1) ↔ key localStorage; validasi memakai parser impor | Server & client (murni) |
| `lib/sync/merge.ts` | Merge per bagian berdasarkan kunci yang diubah lokal (bukan jam), gabungan onboarding simetris, aturan aktivasi pertama; bagian `program`: pengaturan utuh, override digabung per `sessionId` (0.13); `others` per id dan akar yang kalah jadi nonaktif (1.4.0, SYNC.md) | Server & client (murni) |
| `lib/sync/store.ts` | Satu hash Redis per bagian (`rev`, `epoch`, `data`); baca semua (+ cek snapshot harian) = 1 pipeline; tulis EVAL Lua atomik dengan `baseRev`; pulihkan = satu EVAL untuk semua bagian (`rev` & `epoch` naik); snapshot di `ha:sync:snap:<id>` + ringkasan di hash `ha:sync:snapmeta` | Server |
| `lib/sync/snapshots.ts` | Snapshot harian (`daily-YYYY-MM-DD`, WIB) & "sebelum pulihkan", ringkasan tanpa data mentah, retensi 7 | Server & client (murni) |
| `lib/sync/gate.ts`, `app/api/sync/snapshots/route.ts`, `app/api/sync/restore/route.ts` | Gerbang bersama semua route sinkron (sandi `on` + database + sesi); daftar snapshot; pulihkan (snapshot keadaan sekarang dulu, onboarding tidak mundur) | Server |
| `lib/sync/server.ts`, `app/api/sync/route.ts`, `app/api/status/route.ts` | `/api/sync` (sandi `on` + sesi + database; body ≤ 1 MB; validasi tiap bagian) dan `/api/status` (boolean saja) | Server |
| `lib/sync/engine.ts` | Satu putaran sinkron murni: ambil → gabung → terapkan → kirim dengan `baseRev` → ulang konflik maks 3 kali; `epoch` server lebih baru (pulihkan) → ganti bagian lokal tanpa merge; gagal tidak membuang data | Client (murni) |
| `lib/sync/client.ts`, `lib/local-change.ts`, `components/sync/*` | Pemicu (buka, visible, online, debounce 2 detik, manual), meta `hybrid-athlete.sync.v1`, `useSyncStatus`, `SyncAgent` di layout, titik status AppBar | Client |
| `app/api/connection/route.ts` | `GET /api/connection` untuk onboarding langkah 3 & pengingat: `{ status, athleteName? }`, `force-dynamic`, `Cache-Control: no-store` | Server |
| `lib/install-prompt.ts` | Tangkap `beforeinstallprompt` / `appinstalled` sejak awal, deteksi standalone & platform (`useInstallState`) | Client |
| `scripts/make-owner-settings.mjs` | Sekali jalan: profil di JSON lama → `owner-settings.local.json` (cadangan v3 `kind: "defaults"`, tanpa log) | Node |
| `lib/movements/media.ts` | Gambar (path lokal), sumber & lisensi, cue, otot, catatan kondisi per gerakan | Server & client (juga dibaca script Node) |
| `scripts/audit-movement-media.mjs` | Audit pencocokan library ↔ free-exercise-db; gagal bila ada gerakan belum diaudit | Dev |
| `scripts/fetch-movement-media.mjs` | Unduh gambar yang dipakai → WebP ≤ 600 px di `public/movements/` | Dev |
| `public/sw.js`, `public/sw-rules.js` | Service worker tulisan sendiri (0.16, tanpa library) dan aturan murninya (diuji Vitest lewat `require`); lihat "Offline" di bawah | Browser |
| `lib/security/headers.ts` | CSP (nonce, `strict-dynamic`, `frame-ancestors 'none'`) dan header statis (nosniff, Referrer-Policy, X-Frame-Options, Permissions-Policy) untuk `proxy.ts` & `next.config.ts` (0.16) | Server (murni) |
| `scripts/check-client-bundle.mjs`, `scripts/lighthouse-budget.mjs` | Pemeriksa rahasia di bundle klien (nilai sentinel) dan anggaran Lighthouse mobile (Lighthouse lewat `npx`, tidak masuk lockfile) (0.16) | Dev / CI |
| `lib/offline.ts` | Murni (0.16): teks "Data terakhir {waktu}", keputusan prompt versi baru (tidak selama latihan), masukan generator yang dipulihkan saat offline | Murni |
| `components/offline/*` | `OfflineAgent` di layout (daftar SW di produksi, banner "Sedang offline", prompt "Versi baru tersedia · Muat ulang"), `SnapshotTime`, `useOnline`, `clearOfflineData` | Client |
| `app/offline/page.tsx` | Cadangan statis publik untuk halaman yang belum tersimpan | Server (statis) |

## Offline (0.16)

Service worker ditulis sendiri karena kebutuhannya kecil dan aturan privasinya khusus; Serwist tidak dipakai (plugin build berbasis webpack, dependensi runtime baru). Aturan ada di `public/sw-rules.js` dan diuji.

| Jenis permintaan | Strategi | Cache |
| --- | --- | --- |
| `/_next/static/*`, manifest, ikon | Cache-first | `ha-static-{versi}` |
| Gambar gerakan `/movements/*` | Cache-first (redirect tidak disimpan) | `ha-images-v1` |
| Halaman (navigasi dokumen) | Network-first; bila sudah ada salinan, tunggu jaringan maksimal 4 detik. Offline: salinan terakhir, lalu `/offline` | `ha-pages-{versi}`, kunci tanpa query |
| `/api/*` (sinkron, unlock, lock, status, connection, activities), `/unlock`, permintaan RSC, beda origin, bukan GET | Tidak pernah lewat cache | · |

- **Halaman berisi data.** Halaman server (`force-dynamic`) memuat data intervals.icu di HTML-nya. Salinan hanya tersimpan bila respons 200, HTML, dan tidak berakhir di `/unlock`. Halaman yang tampil dari salinan menulis "Data terakhir {waktu}" (`SnapshotTime`, waktu render server).
- **Kunci tetap berlaku.** Redirect halaman ke `/unlock` (navigasi memakai redirect manual, jadi terlihat sebagai `opaqueredirect`; `/log` dikecualikan) atau 401 menghapus semua salinan halaman. "Kunci perangkat ini" juga menghapusnya (`clearOfflineData` + pesan `CLEAR_DATA`). Offline, sesi tidak bisa diperiksa; begitu online, request pertama kembali ke server dan kunci berlaku.
- **Menghangatkan cache.** Setelah SW aktif dan saat online, halaman mengirim `WARM`; SW mengambil rute utama yang belum tersimpan (`/`, `/run`, `/program`, `/strength`, `/strength/sesi`, `/setting`, `/insight`) beserta chunk JS/CSS yang dirujuk HTML-nya, berhenti bila sesi terkunci. Sekali per perangkat dan per versi (±14 request intervals.icu).
- **Versi.** SW didaftarkan sebagai `/sw.js?v={NEXT_PUBLIC_BUILD_ID}` (commit Vercel atau waktu build, `next.config.ts`). Versi baru menunggu; prompt "Versi baru tersedia · Muat ulang" disembunyikan selama sesi latihan berjalan atau di `/strength/sesi`, dan reload hanya terjadi setelah pengguna mengetuk. Saat versi baru aktif, cache aset dan halaman versi lama dihapus lalu rute utama dihangatkan ulang.
- **Data perangkat.** Generator, mode latihan, log, PR, check-in, dan program sudah murni di client (localStorage); perubahan offline dikirim lewat antrean sinkron 0.12 saat online. Masukan generator terakhir dipulihkan hanya saat halaman dibuka offline.
- `sw.js`, `sw-rules.js`, dan `/offline` publik di `proxy.ts`/`PUBLIC_PATHS` supaya pendaftaran tidak terkunci; `sw.js` dikirim dengan `Cache-Control: no-cache`.

## Penyimpanan

> **Keputusan privasi (2026-10-23, berlaku sejak 0.12.1).** Prinsip lama "data kesehatan tidak keluar dari HP" kini menjadi: data tetap di perangkat **kecuali** pengguna sendiri memasang database (Upstash Redis di akun Vercel-nya) dan sandi aplikasi. Bila keduanya ada, log, PR kemampuan (bagian `prs` sejak 0.14.0, digabung per entri dengan tombstone seperti log), Setting, program, profil, preferensi, dan status onboarding disinkronkan ke database itu. Database hanya diakses server (`lib/sync/store.ts`) setelah sesi sandi diperiksa; browser tidak pernah menerima URL atau token database. Tidak ada database bersama, pemilik repo tidak menerima data siapa pun, dan enkripsi sisi klien belum termasuk 0.12 (backlog). Spesifikasi: [SYNC.md](SYNC.md).

| Data | Tempat | Alasan |
| --- | --- | --- |
| Profil default | `config/athlete-profile.json` di repo, **netral** sejak 0.11 (tanpa nama, kondisi, alat; zona dari VDOT 30) | Fork baru tidak mewarisi data siapa pun. Movement library tetap di sini |
| Data latihan & wellness | intervals.icu (dibaca, tidak disimpan) | Satu sumber kebenaran |
| Log sesi ST | `localStorage` perangkat; bila sinkron aktif juga Upstash Redis milik pengguna | Tanpa setup/biaya bila tanpa database. Entri punya `id` & `updatedAt`; hapus = tombstone. Cadangan lewat ekspor JSON |
| Setting (profil dasar, kondisi, zona, alat, gerakan), program target, tema, mode blok, status onboarding | `localStorage` perangkat; bila sinkron aktif juga Upstash Redis | JSON netral jadi default; pengaturan perangkat menimpa. Ikut ekspor/impor JSON (format v3) |
| Data sinkron | Upstash Redis milik pengguna (opsional): hash `ha:sync:<bagian>` dengan `rev`, `epoch`, `data`; 7 snapshot terakhir | Satu deploy satu database; hanya diakses route `/api/sync*` |

Key `localStorage` (pola `hybrid-athlete.<nama>[.vN]`, di `lib/preference-keys.ts`):

| Key | Isi |
| --- | --- |
| `hybrid-athlete.settings.v1` | `AthleteSettings`: `profile` (override per field), `conditions` & `equipment` (nilai penuh begitu disimpan), `runZones` & `movements` (override), `raceResults` (hasil lomba, maks 20) & `zoneOfferDismissedVdot` sejak 0.13.2. Semua kunci selain `profile` disinkron per kunci |
| `hybrid-athlete.log.v1` | Log sesi ST |
| `hybrid-athlete.prs.v1` | PR kemampuan (0.14.0), termasuk tombstone untuk sinkron |
| `hybrid-athlete.program` | Program target: `race`, `goal`, `startDate`, `raceDate` (0.13.3), `runsPerWeek`, `id`, `activeFrom`, `riskAckAt`, `completedBefore`, `overrides`, `archived`. Bagian sinkron `program`: pengaturan utuh (dirty menang), override per sesi, arsip per id |
| `hybrid-athlete.theme` | `light` / `dark` (kosong = sistem) |
| `hybrid-athlete.block-enabled` | `1` / `0`; kosong = aktif hanya bila profil punya tanggal mulai blok |
| `hybrid-athlete.onboarding.v1` | `OnboardingState` |
| `hybrid-athlete.sync.v1` | Meta sinkron per perangkat (`rev`, kunci dirty, `gen` per bagian; status). Tidak ikut sinkron atau ekspor |

**Format cadangan v7** (`lib/backup.ts`, 1.0.0-rc.1): `{ app, version: 7, schema, kind, exportedAt, log, settings, program, preferences, onboarding, prs, sessions, checkins }`. File v1–v6 dinaikkan berurutan (`upgradeBackup`) lalu dimigrasi; file dengan `schema` lebih tinggi ditolak. `kind: "backup"` menimpa bagian yang ada di file; `kind: "defaults"` (file migrasi) hanya mengisi yang masih kosong di perangkat. Log selalu digabung tanpa duplikat; file tanpa log tidak menyentuh log.

**Gate onboarding** (`components/onboarding/OnboardingGate.tsx`, di dalam `<main>` layout): status hanya ada di perangkat, jadi diperiksa di client. Sebelum localStorage terbaca tampil kerangka. Pengguna baru → `/onboarding` (tanpa BottomNav); pengguna lama (punya Setting/log/program) → `migrated` + disclaimer saja sekali; `termsVersion` < `TERMS_VERSION` → disclaimer saja. Header Profil, target, dan posisi blok kini dibaca di client dari profil perangkat, bukan dari JSON di server.

Tanpa database, log dan Setting hanya ada di satu perangkat. Dengan Upstash Redis + sandi aplikasi, data disinkron antar perangkat (0.12.1) dan dicadangkan otomatis tiap hari dengan Riwayat cadangan & Pulihkan (0.12.2). Spesifikasi: [SYNC.md](SYNC.md).

## Layout shell (1.5.0, 1.6.0)

Satu basis kode, tata letak berganti lewat CSS (media dan container query); tanpa deteksi lebar di JS. `app/layout.tsx` memasang `AppShell` (grid: rail 5.5rem di ≥768, sidebar 16rem di ≥1024) yang membungkus `SideNav` (satu `nav`, sticky), `SkipLink`, dan `MainFrame` (`<main id="konten">`). `BottomNav` dan `AppBar` hanya terlihat di bawah 768. Daftar item dan aturan aktif ada di `lib/nav.ts` (`NAV_ITEMS`, `isNavActive`, `hidesBottomNav`, `hidesSideNav`, `contentWidth`); lebar konten dipilih per rute lewat `contentWidth(pathname)`. Token layout ada di `app/globals.css` (diuji `__tests__/layout-tokens.test.ts`). Overlay (`<dialog>`) berganti bentuk lewat CSS: sheet bawah di bawah 1024, panel kanan atau dialog tengah mulai 1024. Aturan lengkap: [DESIGN-SYSTEM §4a](DESIGN-SYSTEM.md).

## Bahasa (1.2.0)

Dua bahasa, `id` (sumber) dan `en`, tanpa library dan tanpa rute per bahasa.

- **Kamus bertipe** (`lib/i18n/dict.ts`): `dict(id, en)` per namespace di `lib/i18n/messages/<ns>.ts`. Bentuk `en` diketik dari `id`, jadi kunci yang hilang atau parameter yang berbeda gagal di `tsc`. Teks berparameter dan jamak Inggris ditulis sebagai fungsi (`(n: number) => string`).
- **Memilih bahasa** (`lib/i18n/locale.ts`): pilihan tersimpan → bahasa browser (`Accept-Language`) bila id/en → `id`. Pilihan disimpan di `localStorage` `hybrid-athlete.lang` dan dicerminkan ke cookie `ha-lang` (1 tahun, `SameSite=Lax`, bukan rahasia dan bukan data pribadi) supaya server merender bahasa yang benar tanpa kedipan. Ikut sinkron (bagian `preferences`) dan cadangan.
- **Server**: `await getLocale()` / `await getT(M)` (`lib/i18n/server.ts`); `app/layout.tsx` memasang `<html lang>` dan `LocaleProvider`. **Client**: `useLocale()`, `useT(M)`, `useSetLocale()` (`lib/i18n/client.tsx`).
- **`lib/` tetap murni**: fungsi yang mengembalikan teks menerima `locale: Locale = "id"` sebagai parameter terakhir (atau `locale?` di objek opsi). Pemanggil dan test lama tetap berbahasa Indonesia. Alasan yang dirangkai di UI disimpan terstruktur (`MovementStatus.why`, `warningItems`, `IntervalsError.detail`) dan diterjemahkan saat render.
- **Konten keselamatan**: teks Indonesia tetap di sumbernya (`conditions.ts`, `movements/media.ts`, `generator/meta.ts`, `muscle-regions.ts`). Teks Inggris ada di overlay `messages/media-en.ts` dan `messages/safety-en.ts` (kunci = nama gerakan / id kondisi); `lib/i18n/safety-text.ts` memilih bahasa dan kembali ke Indonesia bila entri Inggris tidak ada.
- **Format** (`lib/i18n/format.ts`): tanggal lewat `Intl` `id-ID`/`en-GB` di zona UTC untuk tanggal kalender WIB; angka EN lewat `formatNumber` (en-GB), tampilan angka ID tidak berubah. Pace tetap `formatPaceTag`.
- **Test**: `i18n-keys` (setiap kunci terisi di kedua bahasa, aturan copy Inggris), `i18n-parity` (generator, program, saran, dan rute dijalankan id vs en: struktur dan angka identik), `i18n-safety` (setiap kondisi, cue, catatan, dan disclaimer punya teks Inggris dengan angka dan penanda ≤ ≥ ± ° × % yang sama), `e2e/i18n.spec.ts` (setiap tab dan axe di kedua bahasa).

## Design system

Sumber kebenaran desain: **[DESIGN-SYSTEM.md](DESIGN-SYSTEM.md)** (design system "Tag", 0.10.0-ui). Ringkasnya:

- Semua warna lewat **token semantik** di [`app/globals.css`](../app/globals.css) (`bg-surface`, `text-muted`, `bg-brand`, `fill-track`, …). Tema gelap (wajah utama) dipasang lewat `<html data-theme="dark">` atau mengikuti sistem; script di `<head>` memasangnya sebelum render. Komponen tidak memakai class `dark:`, cukup nilai token yang berganti.
- Satu aksen oranye `#FC4C02` untuk chrome; hijau/kuning/merah hanya warna data (`components/ui/tones.ts`). Teks oranye selalu `brand-ink`. **Rencana = warna intensitas, selesai = oranye.**
- Tipografi: Archivo (variable, sumbu `wdth`) + Geist Mono lewat `next/font/google`; utility `.t-display`, `.t-stat`, `.t-ledger`, `.t-label`.
- Komponen dasar di `components/ui/`: `Card` (`tone="tag"`, `kicker`), `StatRow`, `BUTTON` (primary/secondary/ghost/inverse), `Chip`, `Segmented`, `Switch`, `TimePicker` (pemilih jam/menit/detik tanpa mengetik). Grafik: `components/charts/SegmentSkyline.tsx` (logika murni di `skyline-scale.ts`, diuji) dan `components/charts/MuscleMap.tsx` (0.14.1, path SVG MIT di `muscle-paths.ts`). Mode latihan: `components/workout/` (`WorkoutMode`, `FinishSession`, `device.ts` untuk Wake Lock, jam, dan getar) di rute `/strength/sesi`.
- Motion: `--ease-out` / `--ease-in-out` / `--ease-drawer`, tekan 140ms, hover hanya `(hover: hover) and (pointer: fine)` (varian Tailwind `hover` didefinisikan ulang), reduced motion dihormati.

## Testing

```bash
npm test                 # unit (Vitest)
npm run build && npm run e2e         # e2e Playwright (Demo Mode; lokal memakai Microsoft Edge)
npm run check:bundle     # rahasia tidak ada di bundle klien (jalankan setelah build dengan nilai sentinel)
npm run lighthouse -- http://localhost:3400   # anggaran Lighthouse mobile (server produksi berjalan)
```

**E2E (0.16, `e2e/*`, `playwright.config.ts`):** server produksi Demo Mode di :3300 dan server dengan sandi aplikasi fiktif khusus test di :3301 (tanpa Redis). Proyek `mobile-dark` (375×812, gelap, semua alur), `desktop-light` (1280×800, terang, alur bertanda `@smoke`), `locked` (sandi). Axe (WCAG 2.1 AA) di halaman utama & mode latihan; header keamanan & CSP diperiksa per halaman. CI: typecheck → unit → `npm audit --audit-level=high` → build dengan nilai sentinel rahasia → `check:bundle` → e2e → Lighthouse. 0.17: `send-to-watch.spec.ts` (kirim di Demo Mode, catatan perangkat, antrean offline lalu online, catatan ST bawaan mati, rute menolak body tidak valid).

Test aturan (generator, periodization, media, settings) memakai profil contoh anonim `__tests__/fixtures/example-athlete.json` lewat `vi.mock` pada JSON profil, karena JSON di repo netral.

| File | Cakupan |
| --- | --- |
| `generator.test.ts` | Seluruh kombinasi input (9 lari + 36 ST) × 25 seed × 3 kondisi blok. Durasi ±2 menit, RPE ≤ 7, beban ≤ library, prehab wajib, whitelist gerakan, Spine-Friendly, dan sanitizer. |
| `periodization.test.ts` | Posisi blok & deload, gerakan ★ tetap per blok dan selalu multi-joint, rotasi skema rep, jumlah pola lari, target cadence. |
| `coach.test.ts` | Klasifikasi lari berat / ST kaki, 80/20, progresi km, concurrent, dan penggabungan saran tanpa penurunan berantai. |
| `progression.test.ts` | Aturan 2-for-2, tahan/turun, batas library, deload, gerakan tahan & band, validasi data impor. |
| `data.test.ts` | Tanggal WIB, normalisasi field null & cadence, ringkasan 7 hari, readiness. |
| `activity-data.test.ts` | Dedupe Huawei + salinan Strava (urutan apa pun, tanpa pasangan, beda jenis, dua rekaman berisi), split per km (konstan, berhenti, HR berbobot, data rusak, cadence per-kaki), sumber jarak (dibagi rata, GPS, tanpa GPS), kasus tepi data jam (jarak bertangga, berhenti, lonjakan, reset, GPS hilang, validasi ringkasan, ambang lari/jalan), detail demo. |
| `chart-scale.test.ts`, `insight-weeks.test.ts` | Domain & tick ≤ 6, satu titik, nilai sama, label tipis & tidak bertabrakan, garis putus di nilai kosong; minggu WIB Senin sampai Minggu, minggu berjalan, 6 vs 12. |
| `insight-fitness.test.ts`, `insight-run-trends.test.ts`, `insight-vdot.test.ts` | Form = CTL − ATL, hari kosong, CTL/ATL tidak tersedia; 80/20 sama dengan `isHardRun`, > 30% sama dengan coach, cutback/deload, median dengan data hilang, target cadence; VDOT hanya dari data sampai minggu itu, keyakinan, selisih ke target; kalimat ringkasan & kondisi kosong. |
| `insight-strength.test.ts`, `insight-muscles.test.ts`, `insight-pr.test.ts`, `insight-program-calendar.test.ts`, `insight-demo-strength.test.ts` | Volume kg × rep / detik / rep tanpa beban / set per pola, perkiraan data lama, AU terpisah; bobot otot, frekuensi maks 1 per sesi, tingkat & legenda, jarang dilatih, gerakan per otot; seri PR & penanda tahap, batas alat; kepatuhan lari & ST, sebagian, dilewati; kelas hari kalender; data demo ST. |
| `checkin.test.ts`, `thresholds.test.ts`, `insight-body.test.ts` | Batas setiap aturan check-in, hanya menurunkan & tidak berantai, shin 5 di hari quality; gabungan per tanggal; 90% LTHR, transisi 29/30 hari, jalur HRV tidak tersedia, dasar kesiapan dengan check-in; ringkasan bulanan & jendela kartu; tren check-in. Sinkron & cadangan v6 di `sync-merge.test.ts` / `backup.test.ts`. |
| `insight-demo.test.ts` | Riwayat demo Insight deterministik: 12+ minggu, minggu tanpa lari, lonjakan > 30%, HR/cadence kadang kosong, wellness 84 hari menyambung dengan Profil. |
| `program.test.ts` | Program target: fase, long run ≤ 10%/2 km, cutback, taper, peringatan, `kind` & `minutes` per sesi, hitung mundur, checklist H-1, tawaran catat hasil H+1 sampai H+14. 0.13.3: panjang standar + Hari H Minggu identik, urutan pemangkasan (Base lalu Build, Peak & taper utuh), aturan kenaikan di semua panjang, peringatan puncak dibatasi, pre-Base, Hari H selain Minggu. |
| `program-baseline.test.ts` | 112 hash `buildProgram` + `planSessions` panjang tetap (dibuat dari kode sebelum 0.13.3): 4 jarak × 3/4 lari × long run awal × target. |
| `timeline.test.ts` | Minggu berbasis Senin, batas teknis & tanggal paling awal, band per jarak, toggle FM 16 → 12, panjang standar tetap hijau, minimum data (0 / 8 km / dekat puncak), alasan tanpa dash, ringkasan fase, kesiapan HM/FM, pernah menyelesaikan jarak, jarak antar maraton, selisih VDOT. |
| `run-baseline.test.ts` | 108 hash keluaran generator lari tanpa `pattern` (dibuat dari kode sebelum 0.13.1) untuk menjamin parameter opsional tidak mengubah keluaran lama. |
| `run-pattern.test.ts` | Pola lari yang diminta benar-benar terpilih bila cocok dengan level/durasi, pola tidak cocok diabaikan, 15/15 tidak pernah muncul dengan Achilles. |
| `to-generator.test.ts` | Pemetaan semua jenis sesi × fase × jarak × 3/4 lari, durasi 30/45/60, kartu tanpa em/en dash, query prefill bolak-balik & rusak, `todaySession`, `planToday`. |
| `prediction.test.ts` | Prioritas sumber & jendela 90 hari, filter lari latihan, waktu = invers VDOT, keyakinan FM, Riegel, `targetGap`, saran update zona (satu hasil, < 14 hari, ≥ 14 hari, ditolak lalu naik lagi). |
| `program-sessions.test.ts` | Id sesi stabil (antar render & perubahan target), id baru saat program berganti, ST Senin/Rabu & taper 1×, override move/skip, parse/serialize override, gabungan override, program aktif, long run awal stabil. 0.13.3: migrasi tanpa Hari H identik, arsip saat Hari H diganti (riwayat sama, id baru, sesi mulai hari ini), tanpa arsip bila belum mulai, akhiran id, konfirmasi risiko, gabungan arsip per id. |
| `compliance.test.ts` | Model mingguan (0.14.3): hari apa pun di minggu yang sama, minggu lain tidak dihitung, satu aktivitas satu sesi, jenis cocok lalu hari disarankan terdekat, long run Kamis, < 80% → sebagian, easy berat → catatan, ST dari sesi lokal/log/intervals.icu, status minggu, data kosong aman. |
| `week-plan.test.ts` | Sisa sesi, lewati, aturan rekomendasi hari ini (setelah long run, sebelum long run, setelah ST kaki, ST Upper dulu), coach tetap hanya menurunkan, catatan akhir minggu & sekali tampil. |
| `calendar.test.ts` | Lari & ST (intervals.icu, mode latihan, log) di tanggal asli, satu item untuk sesi lokal + aktivitas yang sama, penanda rencana. |
| `wellness-signals.test.ts` | Fixture bentuk respons wellness intervals.icu (HRV null), aturan 14 hari per sinyal, readiness dengan sebagian sinyal & kalimat dasar. |
| `program-activities.test.ts` | Validasi rentang `/api/activities` dan route di Demo Mode tanpa key. |
| `media.test.ts` | Setiap gerakan punya entri media, setiap path gambar ada, sumber/lisensi konsisten, gerakan baru 0.9 & 0.14.2 bisa dijangkau & lolos semua aturan, titik tambat band, ★ baru mulai blok berikutnya; 0.14.2: gambar dibalik (Negative Pull-Up), varian lebih sulit, syarat alat & kondisi (band Heavy, nyeri bahu), cadangan tanpa alat. |
| `skyline-scale.test.ts` | Skala tinggi Segment Skyline (min 10%, steady dari nol), deteksi segmen kerja (WORK / median, lap otomatis), tata letak bar, aturan label, stagger, ringkasan struktur & best rep. |
| `auth.test.ts` | Konfigurasi sandi (off/misconfigured/on), sesi (90 hari, kedaluwarsa, dipalsukan, ganti sandi/secret membatalkan, cookie tanpa sandi), `timingSafeEqual` dipakai, batas percobaan (memori dengan jam tiruan, Redis REST palsu, fallback), logika unlock (6 salah → 429, respons tanpa sandi), keputusan proxy & `sanitizeNext`. |
| `sync-log.test.ts` | Migrasi entri log (id deterministik sama di dua perangkat, `updatedAt`), tombstone lewat `remove`/`clear`, ekspor & entri hidup tanpa tombstone, impor v1/v2/v3 tetap jalan, impor tidak menghidupkan entri terhapus, gabungan idempoten/komutatif/50 urutan acak, pemadatan 90 hari. |
| `sync-merge.test.ts` | Bagian ↔ localStorage bolak-balik, validasi payload, `changedKeys`, merge tiap bagian (dirty vs tidak, reset), hapus vs ubah Setting di dua perangkat, onboarding gabungan komutatif, aktivasi pertama, override program per sesi. |
| `sync-store.test.ts` | Store memori & Redis tiruan (rev/baseRev, konflik dengan data terbaru, 1 pipeline per baca), logika `/api/sync` (validasi, 413, pemadatan), route tanpa sandi/database → tidak aktif, tanpa sesi → 401, `/api/status` hanya boolean. |
| `sync-snapshots.test.ts` | Snapshot harian sekali per hari WIB (pergantian hari), tidak dibuat untuk server kosong, retensi 7, ringkasan tanpa data mentah, pulihkan membuat snapshot dulu & menaikkan `rev`/`epoch`, batalkan, onboarding tidak mundur, id tidak valid/tidak ada; `epoch` membuat entri terhapus hidup lagi di kedua perangkat; route tanpa sesi/database. Memori & Redis tiruan. |
| `sync-client.test.ts` | Mesin sinkron dengan dua "perangkat": aktivasi pertama, catat di HP → laptop, hapus di laptop sementara HP offline mengubah Setting, perubahan per kunci lewat konflik, gagal kirim (dirty tetap, data utuh), konflik terus → maks 3 ulang, perubahan selama request. |
| `auth-routes.test.ts` | Route `/api/unlock` & `/api/lock` end-to-end (atribut cookie, Retry-After, IP lain tidak terblokir), `proxy` dengan `NextRequest` (tanpa sandi identik 0.11, 307/401, aset PWA terbuka, matcher), dan `intervalsGet` tidak memanggil intervals.icu tanpa sesi. |
| `connection.test.ts` | Pemetaan status koneksi (missing tanpa panggilan, 401/403/404/5xx/timeout/jaringan/lainnya), hanya nama atlet yang diteruskan, dan route `GET /api/connection` end-to-end dengan `fetch` palsu: respons tanpa key, athlete ID, atau email; header `no-store`; key hanya di header Authorization. |
| `onboarding.test.ts` | Urutan & langkah otomatis 0.11.0, maju/mundur, langkah wajib memblokir, opsional dilewati, lanjut dari langkah tersimpan, state rusak, "Tidak ada kondisi" eksklusif, gate (baru/lama/versi disclaimer). |
| `equipment.test.ts` | Migrasi alat lama, dumbbell fixed (sepasang butuh 2), kettlebell hanya dicatat, batas alat & sepasang plat 2,5 kg, beban yang bisa dirakit sampai batas baru. |
| `load-bounds.test.ts` | Persetujuan & toggle, `loadRule` tersimpan & sinkron, batas keamanan hanya saat kondisi aktif, aturan min(), profil efektif, progresi dari log terakhir tanpa lompatan, alasan batas, generator semua kombinasi ≤ batas & bisa dirakit, label di atas rentang awal. |
| `double-progression.test.ts` | Jalur lama identik, syarat naik relatif & alasan berangka, rentang tetap per level, urutan rep → tempo → varian, varian blok berikutnya vs mode bebas, tanpa varian, batas keamanan, alat bertambah, penerapan ke workout (rentang, tempo, varian, tanpa dobel, satuan per kaki), field log baru. |
| `buy-reminder.test.ts` | Syarat mentok (2 sesi, RPE relatif, ujung atas rep, batas keamanan tidak dihitung), ambang 80% per area, urutan plat, aturan lama tanpa pengingat, tutup & muncul lagi. |
| `prs.test.ts` | Validasi & gabungan PR dengan tombstone, PR terbaik/terbaru/riwayat, deteksi dari log, PR sebagai titik awal (hanya aturan baru, dibulatkan ke bawah), sinkron bagian `prs`. |
| `st-session.test.ts` | Session-RPE, kelengkapan set, validasi, tombstone & gabungan, dedupe dengan intervals.icu (tanggal sama, ≤ 2 jam, tanpa jam, satu-ke-satu, sesi terhapus). |
| `workout-state.test.ts` | Isian set, istirahat & pindah gerakan, timer dari jam setelah dibuka lagi, +15 detik & lewati, hitung mundur tahan, batalkan set, selesai → sesi + log ★, data rusak. |
| `week-run-card.test.ts` | Minggu kalender WIB mulai Senin, hari kosong, dua lari sehari, huruf hari & rentang tanggal EN/ID (lintas bulan), tunggal/jamak, pembulatan, tinggi bar (0 dan 1 lari, minimum), layout kolom & blok. |
| `share-card.test.ts` | Ukuran story/feed, geser blok untuk feed, opsi bawaan & nilai rusak, nama file, SVG tanpa latar, tinta terang/gelap dengan oranye tetap, teks EN/ID, watermark, tanpa alamat. |
| `coach-collapse.test.ts`, `carousel.test.ts` | Kapan Saran Gita dilipat, saran terberat, status per hari & buka otomatis saat lebih berat; mode carousel 0/1/n, label "1 dari n", indeks aktif. |
| `week-ledger.test.ts` | Baris ST per hari dari sesi lokal, satu baris untuk sesi + aktivitas yang sama, aktivitas tanpa pasangan, di luar minggu. |
| `st-phase.test.ts` | Kunci fase, aturan per fase, slot ST kaki ≥ 8 hari & Upper ≥ 3 hari, jadwal ST semua jarak, ST Lower ringan taper HM, Hari H Jumat, fase ke tautan generator, batas set Peak/Taper, beban ditahan vs turun beban. |
| `copy-dashes.test.ts` | Tanpa em dash di saran coach, alasan progresi, catatan & cue generator ST/lari (semua kondisi), cue & catatan kondisi gerakan, dan teks program (DESIGN-SYSTEM §7). |
| `muscle-regions.test.ts` | Setiap gerakan library punya otot utama terpetakan atau teks saja dengan alasan, setiap nama otot terpetakan, region menunjuk path yang ada, celah sumber (tibialis, soleus, lats), ringkasan sesi, label aksesibilitas. |
| `backup.test.ts` | Ekspor v5 (dengan PR & sesi ST), impor v1/v2/v3/v4/v5, impor tanpa log tidak menghapus log, log tanpa duplikat, `kind: "defaults"` tidak menimpa kustomisasi perangkat dan menggabungkan hasil lomba. |
| `neutral-profile.test.ts` | JSON netral tanpa data pribadi, zona = `zonesFromVdot(30)`, semua kombinasi lari valid dengan profil netral, ST bodyweight-only: semua jenis × durasi × kesulitan × 25 seed × blok/deload/bebas tidak error, lolos aturan wajib, dan Upper Push/Pull berisi gerakan kategorinya. |
| `tour.test.ts` | Urutan & rute langkah tur, teks tanpa dash/seru, `placePopover` (bawah, atas, elemen setinggi layar, tanpa elemen, layar lebar), `holeRect`, `tourCompletedAt` tersimpan. |
| `tour-targets.test.ts` | Setiap target `data-tour` benar-benar dipasang di komponen. |
| `hr-zones.test.ts` | Zona bawaan = angka generator lama, LTHR/HR maks, manual, validasi tumpang tindih, tabel tanpa celah, parser tahan rusak, profil efektif; RPE ST 4–7, deload, tidak pernah > 7 (0.17). |
| `zones-effective.test.ts` | Zona efektif dipakai generator (langkah, catatan, 15/15), Program, dan ekspor ke jam; tanpa pengaturan = angka lama; ambang lari berat & coach tidak membaca zona; RPE ST dari Setting dan tetap ≤ 7 (0.17). |
| `copy-lib-strings.test.ts` | Semua string `lib/` lewat parser TypeScript: tanpa em dash, en dash hanya di rentang angka (satu pengecualian tercatat); teks UI memakai "Gita", bukan "coach" (0.17). |
| `workout-export.test.ts` | Ke-13 pola generator dan kartu program (long run biasa & progresif, race pace, sharpener) → teks intervals.icu: setiap langkah bertarget pace, tanpa ramp, ulangan ≥ 2 langkah dengan baris kosong, cue tanpa angka, durasi teks = `moving_time` = durasi rencana; lomba & kartu tak dikenal tidak dikirim; id luar stabil (0.17). |
| `calendar-route.test.ts` | Rute `/api/intervals/workout` dengan intervals.icu palsu: buat lalu kirim ulang = satu event, event yang digeser tetap diperbarui dan duplikat dirapikan, hapus/absent, NOTE tanpa type, 401/403/404/429/5xx/jaringan → kode, Demo Mode & terkunci tanpa panggilan keluar, body tidak valid/terlalu besar; respons dan log tidak pernah memuat key, ID atlet, atau id event (0.17). |
| `send-status.test.ts` | Teks status & error dengan langkah berikutnya (tanpa dash/seru), catatan terkirim, antrean offline (aksi terakhir menang), sesi yang tidak ada lagi di program, "Kirim minggu ini" untuk semua sesi lari program (0.17). |
| `settings.test.ts` | Setiap kondisi mengubah generator sesuai aturannya, kombinasi semua kondisi tetap valid, beban selalu bisa dirakit dari alat, gerakan tidak dipilih tidak pernah muncul, rumus VDOT & inversnya vs tabel Daniels, VDOT zona, parser pengaturan tahan data rusak, hasil lomba (validasi, unik per jarak + tanggal, maks 20). |

Generator diuji secara menyeluruh (setiap kombinasi × banyak seed), bukan hanya dengan beberapa contoh. Bug yang ditemukan saat pengembangan, seperti deload yang gagal memenuhi durasi atau beban yang terbulatkan salah, selalu disertai test baru.
