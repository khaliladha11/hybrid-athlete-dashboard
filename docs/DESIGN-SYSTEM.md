# Design System "Tag" untuk Hybrid Athlete Dashboard (rencana 0.10-ui)

> Sumber: kartu story lari (Easy 3K, Mini Interval, Fartlek, This Week) + token 0.9 di `app/globals.css`.
> Aturan tambahan dari skill `redesign-existing-projects` & `design-taste-frontend` (Leonxlnx/taste-skill) dan `emil-design-eng` & `mobile-native` (emilkowalski/skills).
> Simpan file ini di `docs/DESIGN-SYSTEM.md`. Kalau ada yang bertentangan dengan PRD §3, PRD yang menang.

## 1. Arah desain

Rasanya seperti **tag lari yang ditempel di layar**: permukaan charcoal, satu oranye Strava, judul italic condensed bertenaga, label mono kecil seperti struk/tag, dan angka yang besar dan rata kolom. Grafiknya menggambar **bentuk latihan**, bukan sekadar hiasan.

- **Dark-first.** Mode gelap adalah wajah utama (sama dengan kartu story). Mode terang tetap ada dengan token yang setara (PRD 4.7: tema Sistem/Terang/Gelap).
- **Satu aksen:** oranye `#FC4C02`. Hijau/kuning/merah tetap ada, tapi hanya sebagai **warna data** (intensitas & status, PRD 4.7). Warna data tidak pernah dipakai untuk chrome (tombol, nav, judul).
- **Warna olahraga (1.3.0, data):** lari = oranye `--brand`, sepeda = biru `--info`, strength = tinta (garis tepi berarsir), lainnya (jalan, hike, renang, yoga, …) = tinta redup 50% (`--track` di grafik Tren). Hanya untuk data latihan, tidak untuk chrome.
- **Bentuk data adalah tanda tangan.** Elemen yang paling diingat adalah *Segment Skyline* (bar segmen) dan *Week Ledger* (tabel minggu ini).

Dial taste-skill untuk app ini: `DESIGN_VARIANCE 4 · MOTION_INTENSITY 3 · VISUAL_DENSITY 6`. Dashboard sebenarnya di luar cakupan taste-skill. Karena itu yang dipakai terutama protokol `redesign-existing-projects` (Scan, Diagnose, Fix) plus aturan warna, tipografi, dan copy dari `design-taste-frontend`.

## 2. Token warna

Nama token **tetap sama dengan 0.9** supaya semua kelas Tailwind yang ada (`bg-surface`, `text-brand-ink`, dst.) langsung ikut berubah. Token baru: `--track`, `--on-brand` (nilai baru), `--surface-raised`.

| Token | Gelap (utama) | Terang | Dipakai untuk |
| --- | --- | --- | --- |
| `--bg` | `#0B0B0C` | `#F7F7F6` | latar halaman (bukan hitam/putih murni) |
| `--surface` | `#161616` | `#FFFFFF` | kartu |
| `--surface-raised` | `#1F1F20` | `#FFFFFF` | sheet, menu, kartu di atas kartu |
| `--subtle` | `#1F1F20` | `#F1F1EF` | baris, isian input |
| `--subtle-strong` | `#27272A` | `#E8E8E5` | chip netral |
| `--line` | `#2A2A2C` | `#ECEBE8` | garis rambut (hairline) |
| `--line-strong` | `#6B6B70` | `#8C8B87` | border kontrol (≥ 3:1 sejak 0.16) |
| `--ink` | `#F5F4F1` | `#141414` | teks utama |
| `--muted` | `#A8A7A3` | `#4A4946` | teks sekunder |
| `--faint` | `#8C8B88` | `#6B6A66` | label mono, satuan |
| `--brand` | `#FC4C02` | `#FC4C02` | isi tombol utama, bar kerja, indikator aktif |
| `--brand-hover` | `#FF5F1A` | `#E54400` | hover |
| `--brand-soft` | `#2A1408` | `#FFF0E8` | latar opsi aktif |
| `--brand-ink` | `#FF6A2B` | `#C23F00` | **teks** oranye |
| `--on-brand` | `#0B0B0C` | `#0B0B0C` | teks di atas oranye |
| `--track` | `#6E6E74` | `#8A8985` | bar segmen non-kerja (pemanasan, recovery) |
| `--success` / `-ink` / `-soft` | `#4ADE80` / `#6EE7A0` / `#10291A` | `#16A34A` / `#15803D` / `#E8F7EE` | intensitas Easy, status OK |
| `--warning` / `-ink` / `-soft` | `#FACC15` / `#FCD34D` / `#2E2608` | `#B98D06` / `#A16207` / `#FDF6D8` | Moderate |
| `--danger` / `-ink` / `-soft` | `#F87171` / `#FCA5A5` / `#331414` | `#DC2626` / `#B91C1C` / `#FDECEC` | High, status gagal |
| `--info` / `-soft` | `#5AA2FF` / `#0F2440` | `#0060D0` / `#EAF2FD` | catatan/cue; sejak 1.3.0 juga warna data **sepeda** |

**Kontras (sudah dihitung, WCAG):** ink di surface gelap 16.5:1 · muted 7.5:1 · faint 5.3:1 · brand-ink gelap 6.3:1 · brand-ink terang di putih 5.2:1 · faint terang di putih 5.4:1.

**Kontras non-teks (0.16, WCAG 1.4.11, dijaga `__tests__/contrast.test.ts`):** `line-strong` (border input, tombol sekunder, Segmented) gelap `#6b6b70` ≥ 3.1:1 dan terang `#8c8b87` ≥ 3.0:1 di bg, surface, dan subtle; `track` terang `#8a8985`; `warning` terang `#b98d06` 3.05:1. Fokus keyboard: outline `--brand` 2px (3.4:1 di putih, 5.3:1 di gelap). Hari di luar bulan di kalender memakai `faint` penuh (tanpa opasitas); pemilih Hari H mengosongkan hari di luar bulan.

**Temuan penting:** teks putih di atas `#FC4C02` hanya **3.4:1**, sehingga tombol oranye 0.9 (teks putih 15 sampai 16px) **tidak lolos AA**, padahal PRD §5 mencatat AA ✅. Di sistem ini `--on-brand` diganti `#0B0B0C` (5.8:1), seperti stiker kartu lari. Bar `--track` sudah dipilih ≥ 3:1 terhadap surface (objek grafis): 3.6:1 gelap, 3.3:1 terang.

**Aturan pemakaian warna**
- Oranye sebagai isi hanya untuk: tombol utama, bar segmen kerja, indikator nav aktif, titik penanda. Jangan pakai oranye untuk blok teks panjang.
- Teks oranye selalu `text-brand-ink`, tidak pernah `text-brand`.
- Bayangan kartu dihapus di mode gelap. Elevasi cukup dari beda tone `surface` → `surface-raised`. Mode terang memakai bayangan tipis bertint (`rgba(20,20,20,0.06)`).
- Garis aksen kiri pada kartu (`border-l-[3px] border-l-brand` di CoachCard/CoachStrip) **dihapus**. Pola ini termasuk tanda desain AI generik; diganti ikon + label mono + chip severity.

## 3. Tipografi

Dua keluarga saja, dimuat lewat `next/font/google` (bawaan Next, tanpa dependensi baru):

- **Archivo** (variable, sumbu `wdth` 62–125 + `wght`, plus italic). Satu keluarga untuk tiga peran: condensed italic untuk display, normal untuk body, expanded untuk ledger.
- **Geist Mono** untuk label, satuan, eyebrow, dan chip.

`"Boathouse"` di `--font-sans` sekarang tidak pernah termuat (tidak ada `@font-face`), jadi praktis app memakai Segoe UI. Ganti dengan variabel `next/font`.

| Peran | Kelas/utility | Spesifikasi |
| --- | --- | --- |
| Display XL | `.t-display` | Archivo *italic*, `wdth 75`, `wght 800`, 40/0.95, UPPERCASE, tracking −0.01em, `pb-1` (ruang untuk descender italic) |
| Display M | `.t-display-sm` | sama, 26/1 |
| Stat XL | `.t-stat-xl` | Archivo `wdth 100`, `wght 700`, 44/1, `tabular-nums` |
| Stat | `.t-stat` | 24/1.05, `wght 700`, `tabular-nums` |
| Ledger | `.t-ledger` | Archivo `wdth 125`, `wght 800`, 13/1.2, UPPERCASE, tracking 0.02em |
| Ledger angka | `.t-ledger-num` | `wdth 125`, `wght 800`, 20/1; total 28/1 |
| Body | `text-body` | Archivo `wdth 100`, `wght 400`, 15/1.4; tebal `600` |
| Caption | `text-[13px]` | 13/1.35, `text-muted` |
| Label mono | `.t-label` (ganti `.eyebrow`) | Geist Mono 11/1.2, UPPERCASE, tracking 0.12em, `text-faint` |

Aturan:
- Display hanya **satu per layar** (judul workout, nama aktivitas, judul halaman). Judul kartu tetap Archivo 16/600 biasa.
- Semua angka memakai `tabular-nums`.
- Format pace di tampilan: `5'50"` (seperti jam Huawei). Pakai helper UI baru `formatPaceTag()` di `components/ui/format.ts`. **Jangan** ubah `formatPace` di `lib/` karena dipakai test dan Copy Set.
- Input, select, dan textarea minimal **16px** (iOS tidak zoom otomatis).

## 4. Bentuk, ruang, elevasi

- Radius satu skala "lembut": kartu `20px` (`--radius-card: 1.25rem`), kontrol `12px`, elemen dalam `10px`, chip/pill `999px`, sheet `24px 24px 0 0`.
- Grid 4px. Padding kartu 20px, jarak antar kartu 12px, jarak antar kelompok dalam kartu 16px.
- Area sentuh ≥ 44px (sudah aturan PRD); CTA utama 48px.
- Pemisah dalam kartu memakai garis rambut 1px `--line`, bukan kartu bersarang.
- Skala z-index: nav 20, header status-bar 30, sheet 40, toast 50.

### 4a. Layout responsif (1.5.0, semua halaman 1.6.0)

Satu basis kode, markup sama di semua lebar; tata letak berganti hanya lewat media query dan container query (tanpa deteksi lebar di JS, supaya tidak ada beda hydration atau lompatan layout). JS (`matchMedia`) hanya untuk perilaku yang memang beda.

| Token | Nilai | Arti |
| --- | --- | --- |
| `--breakpoint-md` | `48rem` (768) | tablet: rail kiri ringkas, BottomNav hilang |
| `--breakpoint-lg` | `64rem` (1024) | desktop: sidebar penuh |
| `--breakpoint-wide` | `90rem` (1440) | lebar: gutter dan grid melonggar |
| `--sidebar-w` | `16rem` (256) | lebar sidebar desktop |
| `--rail-w` | `5.5rem` (88) | lebar rail tablet |
| `--content-max` | `70rem` (1120) | lebar konten maksimum, dipusatkan |
| `--gutter` | `clamp(1rem, 3vw, 2.5rem)` | padding samping area konten |

- Navigasi: ponsel BottomNav 5 tab; tablet rail (ikon + label); desktop sidebar (logo, 6 item termasuk Tren, bahasa, tema, status sinkron). Hanya satu `nav` yang terlihat; yang lain `display: none`.
- Kartu menyesuaikan lebarnya sendiri lewat container query (mis. baris angka 3 kolom menjadi 2 di kolom sempit).
- Hover hanya di bawah `@media (hover: hover) and (pointer: fine)` (varian `hover:`); area sentuh tetap ≥ 44px di semua lebar.
- Tanpa gulir horizontal dari 320 sampai 2560; saat jendela diubah ukurannya tidak ada muat ulang dan state tidak hilang.

**Lebar konten per rute** (`contentWidth` di `lib/nav.ts`, diterapkan `AppShell` lewat satu kelas): *wide* (konten maksimum 1120) untuk Profil, Lari, Strength, Program, Tren, Setting; *form* (40rem) untuk wizard program; *card* (35rem, tanpa sidebar) untuk onboarding dan /unlock; *reading* (45rem) untuk Bantuan, Offline, detail aktivitas; sisanya satu kolom sempit. Sesi mode latihan memakai kolom sempit sendiri.

**Aturan grid halaman**
- Urutan DOM sama di semua lebar (urutan Tab dan pembaca layar tidak berubah). Penempatan kolom memakai `grid-template-areas` (Profil), kolom kontrol + hasil (Lari, Strength), atau `order` dengan pembungkus `display: contents` (Program).
- Kolom grid selalu `minmax(0, 1fr)` supaya konten panjang tidak mendorong lebar.
- Kolom dibagi oleh lebar **kontainer**, bukan viewport: dua kolom mulai di `@[56rem]`, kontrol 340px + hasil di `@[61rem]`, kartu gerakan 2 kolom di `@[40rem]`. Di bawahnya satu kolom persis seperti ponsel.
- Grafik Tren: grid 2 kolom di desktop, 1 kolom di bawahnya; "Lihat tabel" yang terbuka mengambil lebar penuh grid.
- Setting: daftar bagian vertikal di kiri dan panel isi di kanan mulai 1024; di bawahnya halaman bertumpuk dengan navigasi bagian horizontal.

**Aturan overlay** (satu `<dialog>` native, hanya gayanya yang berganti lewat CSS; tanpa JS lebar): di bawah 1024 sheet bawah; mulai 1024 panel kanan (sheet gerakan, maks 28rem) atau dialog tengah (pratinjau bagikan). Fokus terkunci, Esc menutup, fokus kembali ke pemicu, dan mengubah lebar jendela saat terbuka tidak menutupnya. PNG bagikan dan ekspor tetap berukuran tetap.

**Pola container query**
```
<div class="@container">           <!-- penanda kontainer -->
  <div class="grid gap-3 @[56rem]:grid-cols-2">…</div>
</div>
```
Komponen yang dipakai di lebar berbeda (Segmented, StatRow, ChartCard) membaca lebar kontainernya sendiri, bukan viewport.

**Mode latihan**: kolom fokus terpusat maks 720px; gerakan sekarang dan "Berikutnya" berdampingan di desktop, timer besar; ponsel tetap layar penuh. Mengubah lebar saat latihan tidak mengubah timer atau set yang tercatat.

**Pengujian**: `e2e/responsive.spec.ts` dan `e2e/responsive-pages.spec.ts` (project `responsive`) memeriksa setiap halaman di 375, 768, 1024, 1440, 1920 px, gelap dan terang: tanpa gulir horizontal dan tanpa pelanggaran axe serius; plus uji ubah ukuran untuk sheet gerakan, mode latihan, wizard program, dan Lari.

## 5. Motion (dari `emil-design-eng` dan `mobile-native`)

```css
--ease-out: cubic-bezier(0.23, 1, 0.32, 1);      /* masuk/keluar, default */
--ease-in-out: cubic-bezier(0.77, 0, 0.175, 1);  /* bergerak di layar */
--ease-drawer: cubic-bezier(0.32, 0.72, 0, 1);   /* sheet, sudah dipakai 0.9 */
--dur-press: 140ms; --dur-pop: 180ms; --dur-sheet-in: 320ms; --dur-sheet-out: 220ms;
```

- Tidak pernah `ease-in`. Keluar lebih cepat dari masuk.
- Tekan: `scale(0.97)` 140ms ease-out (sudah `.pressable`, ganti `ease` → `--ease-out`).
- Hover hanya di `@media (hover: hover) and (pointer: fine)` (sekarang baru `(hover: hover)`).
- Animasi hanya `transform` dan `opacity`. Jangan animasikan width/height/padding.
- Tidak dianimasikan karena sering dipakai: ganti tab, toggle tema, Segmented, scroll spy.
- Dianimasikan karena jarang: hasil generate (bar skyline tumbuh `scaleY` dari 0.6 + opacity, origin bawah, 240ms, stagger 30ms, total ≤ 300ms), buka sheet, saran baru.
- Tidak pernah mulai dari `scale(0)`. Popover mulai dari `scale(0.96)` + `opacity:0`, origin dari pemicu.
- Reduced motion: hapus gerak posisi/skala, **pertahankan** fade opacity yang membantu pemahaman.
- `overscroll-behavior: none` di `html, body`, dan `contain` di isi sheet.

## 6. Komponen

Setiap komponen dipetakan ke file yang ada. Tidak ada komponen yang dibuat ulang dari nol.

### Card (`components/ui/Card.tsx`)
- `surface`, border `--line`, radius 20, padding 20. Tanpa bayangan di gelap.
- Header: judul 16/600 kiri, aksi kanan. Varian baru `tone="tag"` untuk kartu ringkasan utama: label mono di kiri atas (`● EASY RUN`), judul Display M, lalu StatRow.

### StatRow (baru, menggantikan grid `Stat` 3 kolom)
- 3 sampai 4 kolom dibagi garis vertikal 1px `--line`. Urutan: label mono (`DISTANCE`) → angka `.t-stat` → satuan mono (`KM`).
- Di 375px: maksimal 3 kolom per baris; baris kedua dipisah garis horizontal.
- Nilai kosong: `·` warna `--faint`, bukan em dash.
- Dipakai di: WeeklySummary, WellnessCard, header `/activity/[id]`, header workout.

### Segment Skyline (baru, `components/charts/SegmentSkyline.tsx`)
Grafik bar SVG tanpa library. **Lebar bar ∝ durasi, tinggi bar ∝ kecepatan.**
- **Aktivitas selesai** (`/activity/[id]`, dari `ActivityInterval.movingTimeSec` + `avgPaceSecPerKm`): bar kerja oranye `--brand`, recovery/pemanasan/pendinginan `--track`. Kerja = `type` "WORK" dari intervals.icu; kalau tidak ada, pace lebih cepat dari median. Label pace (`5'00"`) di atas bar kerja bila lebar ≥ 44px. Footer mono: `BEST REP 6'25"/KM`.
- **Workout rencana** (Generator Lari): menggantikan bar hijau/merah 0.9. Lebar dari `durationMin`; tinggi dari tier intensitas langkah (walk 1 · jog/Z2 2 · tempo 3 · interval 4). **Warna tetap tone intensitas** (Easy hijau, Moderate kuning, High merah, jalan `--track`) supaya sistem warna intensitas PRD 4.7 utuh.
- Aturannya mudah diingat: **rencana = warna intensitas, yang sudah selesai = oranye.**
- Skala: tinggi minimum 10% supaya bar tetap terlihat; untuk lari steady (selisih pace < 60 detik) pakai kecepatan relatif dari 0, bukan min-max, supaya tidak melebih-lebihkan selisih kecil.
- Aksesibilitas: `<svg role="img" aria-label="…">` + daftar interval tetap ada di bawahnya sebagai sumber data teks.

### Week Ledger (baru, di `WeeklySummary`; sejak 1.1.0 di Tren `/insight#minggu-ini`)
- Tabel "MINGGU INI · KM · MENIT": baris per hari lari (`SELASA 3.3`) dan sejak 0.14.1 baris ST per sesi (`SENIN · ST LOWER` dengan `45'`), garis rambut antar baris, baris TOTAL LARI lebih besar (`.t-ledger-num` 28px). Komponen klien `components/profile/WeekLedger.tsx` karena sesi ST ada di perangkat.
- Data dari aktivitas minggu kalender (sudah dihitung di `summarizeLast7Days().calendarWeek`; tambah rincian per hari di komponen).
- Total adalah jumlah jarak mentah. Angka per hari dibulatkan 1 desimal, jadi jumlahnya bisa beda 0.01 dari total. Itu wajar; jangan "dibetulkan".

### Kartu Minggu ini · latihan (1.3.0, `components/profile/WeekCard.tsx`)
- Bawaan di Profil; Segmented **Semua latihan / Lari** di atas kartu dan di sheet bagikan (pilihan disimpan bersama opsi bagikan). Kartu lari 1.1.0 tetap sama.
- Label mono `MINGGU INI · LATIHAN`, total jam Display italic condensed `5:52` + `JAM`/`HRS` mono oranye. Tiga kolom ringkasan dipisah hairline vertikal: kotak warna kecil + label mono, nilai sans besar (`14.6` + `KM` mono kecil, atau `1:55` + `J`/`H`), sub-baris mono redup (`3x · 2:22`, `+ 45' INDOOR`, `3x · INDOOR`).
- Bar per hari: segmen bertumpuk (dari bawah lari, sepeda, lainnya, strength; outdoor di bawah indoor), radius 14, celah 8, tinggi minimum 22, skala ke hari terpanjang (maksimal 330) sehingga label menit (`45'`, `150'`) tidak menabrak kolom. Hari kosong = titik faint.
- **Arsir = indoor:** garis diagonal 45° terang di atas warna olahraga (trainer, Virtual*, treadmill); strength selalu garis tepi tinta berarsir. Arsir tidak pernah satu-satunya penanda: kata "indoor" ada di `aria-label` dan di "Lihat tabel" (Hari, Olahraga, Menit, Tempat).
- Layout di `lib/weekly/training-card.ts` (koordinat 1080×1920, blok y 400 sampai 1580) dipakai kartu Profil (token tema, pola arsir per kartu) dan ekspor PNG. Feed memusatkan blok ini di 1080×1350.

### Kartu Minggu ini · lari (1.1.0, pilihan "Lari" sejak 1.3.0)
- Gaya kartu story: label mono `MINGGU INI · LARI` (`·` redup), total km Display italic condensed 2 desimal + satuan `KM` mono oranye sejajar baseline, 7 bar oranye Senin sampai Minggu (lebar 74, radius 16, tinggi ∝ km sampai 300, minimum 32) dengan angka 1 desimal di atasnya, hari kosong = titik kecil faint di baseline, huruf hari mono, garis rambut, footer mono `3 LARI · 9 SAMPAI 15 NOV`.
- Satu layout di `lib/week-run-card.ts` (koordinat 1080×1920, blok y 560 sampai 1480, margin kiri 120, tepi kanan grafik 960) dipakai kartu Profil (peran warna → token tema) dan ekspor PNG (warna tetap). Angka total adalah satu-satunya Display di Profil.
- Aturan angka sama dengan Week Ledger. Selesai = oranye, jadi bar memakai `--brand`.
- Seluruh kartu adalah tautan ke Tren; tombol Bagikan di luar tautan.

### Ekspor bagikan (1.1.0, `components/share/ShareWeekSheet.tsx`)
- Bottom sheet `<dialog>` (gaya `.movement-sheet`): pratinjau di atas papan catur (`.checkerboard`) supaya transparansi terlihat, Segmented Jenis kartu (Semua latihan / Lari, 1.3.0), Format (Story 9:16 / Feed 4:5), Warna teks (Teks terang / Teks gelap), Bahasa kartu (EN / ID), Switch watermark, tombol **Bagikan** (hanya bila Web Share API menerima file) dan **Unduh PNG**.
- PNG tanpa latar. Teks terang `#F5F4F1` dengan bayangan lembut `0 4px 16px rgba(0,0,0,.35)` pada teks dan bar; teks gelap `#141414` dengan bayangan terang. Oranye selalu `#FC4C02`; biru sepeda `#5AA2FF` untuk teks terang dan `#0060D0` untuk teks gelap. Feed memakai blok yang sama di tengah 1080×1350.
- Font Archivo & Geist Mono disematkan ke SVG sebagai data URL supaya PNG sama dengan layar. Tanpa nama orang dan tanpa alamat deploy.

### Wizard "Buat program" (1.4.0, `components/program/wizard/`)
- Layar penuh `/program/baru` tanpa BottomNav. Atas: label mono `LANGKAH 2 DARI 6` + tombol tutup 44px, judul langkah sebagai satu-satunya Display (fokus pindah ke judul tiap langkah, `aria-live` membacakan langkah), intro muted satu baris.
- Bawah: bar sticky (`bg-bg/95`, hairline atas, safe-area) dengan **Kembali** ghost dan **Lanjut / Buat program** primary. Kesalahan ditulis di bawah field (`text-danger-ink`) dan diringkas di bar; tombol tidak pernah menyembunyikan alasan.
- Nilai yang diisi dari data memakai label mono `DARI DATA`; setelah diubah berganti `DIUBAH` (`text-brand-ink`). Pilihan hari = 7 tombol 44px dalam grid (nama hari lengkap di `sr-only`).
- Ringkasan memakai `PlanOverviewChart`: batang km rencana per minggu berwarna fase, garis long run, penanda "Kamu di sini", garis Hari H, "Lihat tabel". Tanpa kurva pembanding (P3).

### Daftar program (1.4.0, `components/program/ProgramList.tsx`)
- Kelompok **Aktif** (maks 1), **Nonaktif**, **Selesai & arsip** dengan label mono. Baris: nama acara, jarak, Hari H, status pill (aktif = hijau data, lainnya netral).
- Aksi di panel yang dibuka per baris (tombol "Aksi untuk {nama}"): Laporan program, Aktifkan, Nonaktifkan, Susun ulang, Duplikat dengan tanggal baru, Arsipkan. Aksi yang mengubah status meminta konfirmasi di tempat, menyebut program yang akan dinonaktifkan.

### Laporan program (1.4.0, `components/program/report/`)
- `/program/laporan?id=`: tautan Kembali, label `Laporan program`, h1 nama acara, status pill, jarak dan rentang tanggal. Masuk dari kartu program aktif dan dari aksi setiap baris daftar.
- Urutan: **Catatan Gita** (kartu coach), **Kelengkapan program** (angka % satu-satunya Display, bar bertumpuk terpenuhi oranye / sebagian oranye redup, rincian terpenuhi · sebagian · belum · dilewati · saat jeda, kalimat rumus), **Total** (StatRow 2 kolom, kalori hanya bila ada), **Sesi per minggu**, **Perkiraan waktu** (target, sekarang/akhir program, awal program, perubahan dengan satuan "lebih cepat/lebih lambat" atau "relatif sama"; sumber dan ConfidenceChip), lalu tombol **Bagikan rekap**.
- `WeeklyCompletionChart`: SVG sendiri di ChartCard, area yang bisa digeser dan difokus. Tiap minggu: trek rencana `fill-subtle-strong`, sebagian `fill-brand` 45%, terpenuhi `fill-brand`, label `x/y` di atas. Minggu jeda / tanpa data = label mono tegak. Minggu berjalan = garis putus-putus + segitiga kecil. Tanpa merah dan tanpa streak. "Lihat tabel": Minggu, Terpenuhi, Sebagian, Rencana, Keadaan.
- Nilai kosong `·` faint (kelengkapan tanpa penyebut, perubahan tanpa baseline).

### Kartu rekap program (1.4.0, `lib/program/recap-card.ts`, `ShareProgram.tsx`)
- Pipeline dan sheet sama dengan Ekspor bagikan (format, warna teks, bahasa, watermark). Switch tambahan **Tampilkan nama acara**, bawaan mati.
- Layout 1080 lebar, blok y 540 sampai 1600, dipusatkan di story 1080×1920 dan feed 1080×1350: label mono `PROGRAM HM · 14 MINGGU`, kelengkapan Display 220 + `%` mono oranye, label `KELENGKAPAN`, batang per minggu (trek faint, sebagian oranye 45% lewat peran `brandDim`, terpenuhi oranye, minggu jeda = titik faint), hairline, tiga angka `KM LARI` · `SESI ST` · `PERKIRAAN` (`−3:20`, `+0:45`, `SAMA`, atau `·`).
- Tanpa tanggal, nama atlet, atau alamat deploy. Nama file `hybrid-athlete-program-{id}.png`.

### InfoCarousel (1.1.0, `components/ui/InfoCarousel.tsx`)
- Untuk teks info pendek di bawah StatRow (Wellness). CSS scroll-snap tanpa library, kartu `bg-subtle` 85% lebar sehingga kartu berikutnya mengintip, titik indikator (aktif oranye), tombol ‹ › 44px yang nonaktif di ujung.
- `aria-roledescription="carousel"` pada section, tiap slide `role="group"` + `aria-roledescription="slide"` + label "1 dari 4". Track bisa difokus (panah keyboard). Reduced motion: tombol melompat tanpa scroll halus. Satu item = satu kartu biasa tanpa kontrol.

### Mode latihan (0.14.1, `components/workout/`)
- Layar penuh di atas AppBar & BottomNav (lapisan `fixed`, mulai di bawah strip status bar), satu gerakan per layar. Kembali ke Strength tidak menghentikan sesi; halaman Strength menampilkan kartu "Sesi berjalan" dengan garis oranye.
- Atas: waktu sesi (mono tabular) dan progres set (bar `--track` diisi `--brand`, karena set selesai = oranye).
- Timer istirahat/tahan memakai **`.t-display` satu-satunya di layar**, tanpa cincin animasi; tombol `+15 detik` dan `Lewati`/`Hentikan`. Habis: getar (bila didukung dan diaktifkan) dan satu baris status.
- Set ditampilkan sebagai titik: selesai = oranye penuh dengan rep, set berikutnya = garis oranye, sisanya `subtle`. Input beban/rep 16px, area sentuh ≥ 44px, pilihan RPE seperti Segmented (hanya gerakan inti).
- Layar tetap menyala lewat Wake Lock API; bila tidak didukung, satu kalimat jujur ("Layar bisa mati di perangkat ini").
- Akhir sesi: pilihan RPE sesi 0–10 (label CR-10 di bawahnya), durasi dari timer, beban terlihat langsung, lalu ringkasan otot.

### MuscleMap (0.14.1, `components/charts/MuscleMap.tsx`)
- Tubuh depan & belakang berdampingan dalam satu `<svg role="img" aria-label="Otot utama: …; sekunder: …">`, label "Depan"/"Belakang" di bawah, **daftar teks otot selalu ada** (`MuscleSummary`), termasuk otot tanpa region (rotator cuff) dengan alasannya.
- **Warna (D7):** otot utama `--brand`, sekunder `--brand-soft` **dengan garis `--brand`** (tanpa garis, `brand-soft` hampir sama dengan `subtle-strong` di kedua tema), otot lain `--subtle-strong`, garis antar otot `--surface`. Peta otot bukan rencana maupun status selesai; oranye di sini berarti "dilatih sesi ini".
- Tanpa animasi. Path dari MuscleMapJS (MIT, NOTICE.md), model pria saja untuk menjaga ukuran (±42 KB, ±20 KB gzip).

### Grafik Insight (0.15.0, `components/charts/LineChart.tsx`, `BarChart.tsx`, `ChartCard.tsx`)
- **Logika murni terpisah** di `components/charts/chart-scale.ts` (domain & tick rapi ≤ 6, skala linear, tata letak batang, label sumbu-x yang ditipiskan dan tidak bertabrakan, path garis/area yang putus di nilai kosong), diuji seperti Segment Skyline. Komponen SVG hanya menggambar.
- **Kerangka `ChartCard`:** judul pendek, **satu kalimat ringkasan** di atas grafik (dari `lib/insight/*`), grafik, legenda mono 11px, lalu tombol **"Lihat tabel"** (≥ 44px, `aria-expanded`) yang membuka tabel teks berisi data yang sama (`tabular-nums`, nilai kosong `·` faint atau "tidak ada data"). Data tidak cukup → hanya kalimatnya, **tidak pernah grafik kosong**.
- **Aksesibilitas:** `<svg role="img" aria-label="Grafik …. {ringkasan}">`; tabel adalah sumber data teksnya.
- **375px:** lebar dari `ResizeObserver` (tanpa scroll horizontal), ≤ 6 label sumbu-x, label tepi digeser masuk; tanpa tooltip hover, detail lewat tabel.
- **Warna:** garis data aktivitas `--brand` (CTL, median easy run, VDOT), garis pembanding `--muted` (ATL), area Form & pita konteks `--track`/`--subtle` (netral, tanpa label "bahaya"), target putus-putus `--ink`. Batang km: easy `--success`, berat `--danger` (tone intensitas); minggu berjalan redup. Penanda teks mono di atas batang (`+35%`, `CB`, `DL`).
- **Keyakinan VDOT** sebagai gaya titik: penuh (tinggi), cincin tebal (sedang), cincin tipis (rendah).
- **Tanpa animasi** (reduced motion aman dengan sendirinya).
- **Hitungan** (set, sesi) memakai tick bilangan bulat; angka sumbu gaya Indonesia (`0,5`, `1.200`, `−10`).

### Heatmap (0.15.1)
- **Heatmap otot** (`MuscleMap` dengan `levels`): 4 tingkat opasitas `--brand` (0,3 · 0,55 · 0,8 · 1) relatif terhadap skor tertinggi rentang itu, legenda angka per tingkat. Otot tanpa data `--subtle-strong` seperti biasa. **Jarang dilatih** = garis putus-putus `--ink` (bukan merah) plus daftar teks. Region bisa diketuk, tetapi daftar tombol otot (≥ 44px) adalah jalur utama; pilihan menampilkan gerakan tersedia yang melatih otot itu.
- **Kalender heatmap** (`HeatGrid`): kolom = minggu, baris = Senin sampai Minggu. Lari `--brand`, ST `--brand-soft` bergaris `--brand`, lari + ST `--brand` dengan titik `--surface`, istirahat `--subtle`, hari mendatang hanya garis `--line`. Aktivitas = oranye karena sudah selesai; tidak ada warna intensitas di sini.
- **Kepatuhan**: terpenuhi `--brand`, sebagian `--brand-soft` bergaris `--brand`, belum `--track`. Tanpa merah, tanpa streak.
- **Tren PR**: garis `--brand`, batas alat putus-putus `--ink`, penanda tahap huruf mono (R rep naik, T tempo/jeda, V varian).

### Button (`BUTTON` di Card.tsx)
- Primary: `bg-brand text-on-brand` (teks gelap), 600, tinggi 44/48, radius 12.
- Secondary: border `--line-strong`, latar `surface`.
- Ghost: teks `--ink`, tanpa border, untuk aksi tersier.
- Disabled: `subtle-strong` + `faint`, tanpa animasi tekan.

### Segmented (`components/ui/Segmented.tsx`)
- Tetap: opsi aktif = border + soft + ink (oranye atau tone intensitas). Label legend memakai `.t-label`.
- Tanpa animasi pindah indikator (dipakai puluhan kali per hari).

### Chip / Pill (`Chip`, `pillClasses`)
- Geist Mono 11px UPPERCASE, radius pill, tinggi 22px. Pill intensitas tetap memakai titik warna + teks ink.

### Coach (`CoachStrip`, `CoachCard`)
- Hapus garis aksen kiri. Struktur: label mono `SARAN HARI INI` + chip severity (`EASY` / `ISTIRAHAT`), satu kalimat utama, lalu dropdown alasan.
- Tombol terapkan saran tetap primary kecil (min-h 32 dengan area sentuh diperluas, seperti sekarang).
- **Dilipat di Profil** (1.1.0): bila ada lebih dari satu saran atau alasan > 140 karakter, kartu menampilkan label + chip severity (pill tone), saran terberat sebagai kalimat utama, dan tombol "Lihat detail · n" / "Tutup detail" (`aria-expanded`, 44px). Rencana hari ini tetap terlihat. Tanpa animasi tinggi: detail muncul dengan fade opacity 150ms (`.gita-detail`). Status per hari di perangkat; saran baru yang lebih berat membukanya otomatis.

### AppBar & BottomNav
- AppBar: `LogoMark` 22px (`text-ink`, palang oranye) + wordmark `HYBRID ATHLETE` (Display, 15px), jarak `gap-2`. Tombol tema tetap.
- Logo "Forward H": makna, konstruksi, warna, ukuran minimum, dan larangan ada di [`docs/brand/LOGO.md`](brand/LOGO.md). Di UI selalu lewat `components/ui/LogoMark.tsx` (ikut token tema); ≤ 24px otomatis memakai versi kecil.
- BottomNav: latar `bg/90` + blur, indikator aktif garis 3px oranye di atas (tetap), label Geist Mono 10px UPPERCASE, ikon stroke 1.8 seragam (aktif 2.2).
- `theme-color` gelap → `#0B0B0C`, terang → `#F7F7F6`.

### Movement Sheet
- `surface-raised`, radius 24 atas, buka 320ms `--ease-drawer`, tutup 220ms. Mulai 1024: panel kanan, tinggi penuh, maks 28rem. Isi `overscroll-behavior: contain`, padding bawah `calc(1rem + env(safe-area-inset-bottom))`.

### State
- Loading: skeleton blok `subtle` (tanpa shimmer bergerak). Kosong: kalimat yang menyebut langkah berikutnya. Error: `ErrorState` yang ada, judul + saran tindakan, tanpa stack trace (PRD §3).

## 7. Copy

- **Tanpa em dash (—) dan en dash (–) di teks UI.** Ganti dengan `·`, titik dua, atau dua kalimat. Rentang angka ditulis `8:00 sampai 8:50/km` atau `8'00"–8'50"` hanya di dalam angka. Catatan: 23 tempat di `components/`/`app/` dan banyak string di `lib/` (coach, readiness, generator). String di `lib/` hanya diubah bersama test-nya, di commit terpisah.
- Kalimat aktif, sentence case untuk kalimat; UPPERCASE hanya untuk label mono dan Display.
- Tanpa tanda seru di pesan sukses. Tombol menyebut hasilnya: "Generate lari", "Salin set", "Terapkan Easy".
- **Nama coach: Gita** (0.14.0, D1). Dipakai konsisten di teks UI: label `Saran Gita` di kartu gerakan dan detail gerakan, kartu saran harian `Saran Gita · hari ini`, dan pengingat alat `Saran Gita · alat`. Nama di kode (`coach`, `CoachCard`) tidak diganti. Gita menjelaskan alasan dengan angka dan tidak pernah memblokir.

### Bahasa Inggris (1.2.0)

Teks Inggris mengikuti aturan yang sama, dijaga `i18n-keys.test.ts`, `i18n-parity.test.ts`, dan `i18n-safety.test.ts`:

- Tanpa em dash dan en dash, kecuali en dash di dalam rentang angka. Tanpa "!".
- Sentence case: "Start session", bukan "Start Session". UPPERCASE hanya untuk label mono dan Display.
- Tombol menyebut hasilnya: "Start session", "Apply Easy", "Agree and continue". Nama fitur tetap: "Copy Set".
- Nama gerakan tidak diterjemahkan (nama library). "Gita" tetap "Gita".
- Konten keselamatan (kondisi, cue gerakan, disclaimer) diterjemahkan harfiah: arti, angka, dan batas sama persis. Kalimat yang terjemahannya belum pasti diberi penanda `// REVIEW:` di kode.
- Pace tetap `5'50"`; satuan km, bpm, SPM, ms, kg sama; "mnt" → "min", "dtk" → "sec", "j" → "h".

Daftar istilah:

| Indonesia | English |
| --- | --- |
| Saran Gita | Gita's advice |
| Check-in | Check-in |
| Week Ledger | Week Ledger |
| Hari H | Race day |
| Lewati | Skip |
| Minggu ini | This week |
| Mode latihan | Workout mode |
| Kirim ke jam | Send to watch |
| Pemanasan · Inti · Pendinginan | Warm-up · Main · Cool-down |
| Profil · Lari · Program · Strength · Setting | Profile · Run · Program · Strength · Settings |
| Tren | Trends |

## 8. Yang tidak boleh berubah

- Semua logika di `lib/` dan 136 unit test. Redesign ini **tidak** menyentuh generator, aturan cedera, atau RPE.
- Struktur 5 tab, rute, `localStorage` key, Demo Mode, API key hanya di server.
- Gambar gerakan hanya dari free-exercise-db yang ada (tidak ada gambar AI baru).
- Tanpa library UI/animasi baru. Tailwind v4 `@theme` yang sudah ada dipakai apa adanya.

## 9. Kemungkinan lanjutan (bukan bagian rilis ini)

- **MuscleMap** (0.14.2, [STRENGTH-HIDUP.md](STRENGTH-HIDUP.md) §3 & §6): diagram tubuh depan/belakang sebagai komponen SVG sendiri (`components/charts/MuscleMap.tsx`), warna dari token tema sehingga ikut mode gelap/terang. Keputusan terbuka: warna otot utama/sekunder (usulan `--brand` / `--brand-soft`, otot lain `--subtle-strong`) perlu dicatat di sini karena oranye selama ini berarti "selesai".
