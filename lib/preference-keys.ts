/** Kunci localStorage preferensi (dipakai client & server-rendered boot script). */
export const PREF_KEYS = {
  theme: "hybrid-athlete.theme",
  /** Bahasa tampilan "id" | "en" (1.2.0). Ikut sinkron & cadangan; dicerminkan ke cookie `ha-lang` untuk server. */
  lang: "hybrid-athlete.lang",
  blockEnabled: "hybrid-athlete.block-enabled",
  program: "hybrid-athlete.program",
  /** Pengaturan atlet (profil dasar, kondisi, zona, alat, movement library). */
  settings: "hybrid-athlete.settings.v1",
  /** Log sesi ST (dibaca/ditulis lewat `lib/training-log.ts`). */
  log: "hybrid-athlete.log.v1",
  /** Status onboarding (`lib/onboarding.ts`). */
  onboarding: "hybrid-athlete.onboarding.v1",
  /** PR kemampuan (0.14.0, `lib/pr-store.ts`). */
  prs: "hybrid-athlete.prs.v1",
  /** Sesi ST dari mode latihan (0.14.1, `lib/st-session-store.ts`). */
  sessions: "hybrid-athlete.st-sessions.v1",
  /** Check-in harian (0.15.2, `lib/checkin-store.ts`). */
  checkins: "hybrid-athlete.checkins.v1",
  /** Masukan generator terakhir (0.16; hanya perangkat ini), dipulihkan saat dibuka offline. */
  lastRunInputs: "hybrid-athlete.last-run",
  lastStrengthInputs: "hybrid-athlete.last-strength",
  /** Bulan ringkasan bulanan yang sudah ditutup (YYYY-MM, 0.15.2; hanya perangkat ini). */
  monthlyDismissed: "hybrid-athlete.monthly-dismissed",
  /** Sesi latihan yang sedang berjalan (0.14.1, tidak disinkron). */
  activeWorkout: "hybrid-athlete.st-active.v1",
  /** Getar saat timer mode latihan habis (per perangkat, tidak disinkron). */
  workoutVibrate: "hybrid-athlete.workout-vibrate",
  /** Workout yang sudah dikirim ke kalender intervals.icu dari perangkat ini (0.17, tidak disinkron). */
  sentWorkouts: "hybrid-athlete.sent-workouts.v1",
  /** Kiriman kalender yang menunggu online (0.17, tidak disinkron). */
  sendQueue: "hybrid-athlete.send-queue.v1",
  /** Catatan ST di kalender intervals.icu (0.17, bawaan mati; per perangkat). */
  stCalendarNote: "hybrid-athlete.st-calendar-note",
  /** Kartu Saran Gita Profil dibuka/ditutup hari ini (1.1.0, per perangkat, tidak disinkron). */
  coachCollapse: "hybrid-athlete.coach-collapse",
  /** Pilihan ekspor kartu mingguan: format, tinta, bahasa, watermark (1.1.0, per perangkat). */
  shareCard: "hybrid-athlete.share-card",
  /** Draf wizard program (1.4.0, per perangkat, tidak disinkron). */
  programDraft: "hybrid-athlete.program-draft",
  /** Notice: program di perangkat ini dinonaktifkan karena perangkat lain mengaktifkan program lain (1.4.0, per perangkat). */
  programSwitchNotice: "hybrid-athlete.program-switch-notice",
  /** Notice di Profil: data dipulihkan dari perangkat lain (1.4.1, per perangkat, tidak disinkron). */
  restoredNotice: "hybrid-athlete.restored-notice",
} as const;

/**
 * Script kecil yang dijalankan di <head> sebelum render, supaya tema pilihan
 * langsung terpasang tanpa kedipan (flash) tema yang salah.
 */
export const THEME_BOOT_SCRIPT = `(function(){try{var t=localStorage.getItem("${PREF_KEYS.theme}");if(t==="light"||t==="dark"){document.documentElement.dataset.theme=t;}}catch(e){}})();`;
