export type ActivityCategory = "run" | "walk" | "strength" | "ride" | "other";

export interface Activity {
  id: string;
  name: string;
  type: string;
  category: ActivityCategory;
  date?: string; // YYYY-MM-DD (WIB/lokal)
  startLocal?: string;
  distanceKm?: number;
  movingTimeSec?: number;
  avgHr?: number;
  maxHr?: number;
  /** detik per km */
  avgPaceSecPerKm?: number;
  /** SPM total (sudah dikoreksi dari per-kaki) */
  cadenceSpm?: number;
  trainingLoad?: number;
  /** Sumber di intervals.icu (STRAVA, HUAWEI, GARMIN_CONNECT, …). Isi aktivitas STRAVA tidak tersedia lewat API. */
  source?: string;
  /** Ambang HR lari berat pribadi (0.15.2, 90% LTHR) yang ditandai server; tidak ada = ambang umum. */
  hardHrBpm?: number;
  /** Indoor (1.3.0): flag `trainer` intervals.icu, tipe Virtual*, atau treadmill/indoor. Kosong = outdoor/tidak diketahui. */
  indoor?: boolean;
  /** Kalori (kkal) dari intervals.icu `calories` (1.4.0, untuk laporan program). Kosong bila tidak tercatat. */
  calories?: number;
}

export interface ActivityInterval {
  label: string;
  type?: string;
  movingTimeSec?: number;
  distanceKm?: number;
  avgHr?: number;
  avgPaceSecPerKm?: number;
  cadenceSpm?: number;
}

/** Split per km dari stream (lihat `kmSplits`). Split terakhir bisa parsial (< 1 km). */
export interface ActivitySplit {
  /** Nomor split, mulai 1. */
  index: number;
  distanceKm: number;
  movingTimeSec: number;
  avgPaceSecPerKm?: number;
  avgHr?: number;
  cadenceSpm?: number;
}

export interface ActivityDetail extends Activity {
  intervals: ActivityInterval[];
  /** Hanya untuk lari & jalan yang punya stream jarak; kosong bila tidak ada. */
  splits: ActivitySplit[];
  /** Asal jarak split: stream distance, atau GPS bila distance hanya dibagi rata. */
  splitSource?: "distance" | "gps";
  /** Alasan split kosong untuk lari & jalan (lihat `SplitIssue`). */
  splitIssue?: "no-streams" | "no-gps" | "inconsistent";
}

export interface Wellness {
  date: string;
  hrv?: number;
  restingHr?: number;
  sleepSecs?: number;
  ctl?: number;
  atl?: number;
}

/** `LOCKED`: sandi aplikasi aktif dan request tanpa sesi valid; intervals.icu tidak dipanggil. */
export type IntervalsErrorCode = "UNAUTHORIZED" | "FORBIDDEN" | "NOT_FOUND" | "RATE_LIMITED" | "SERVER_ERROR" | "NETWORK" | "UNKNOWN" | "LOCKED";

export interface IntervalsError {
  code: IntervalsErrorCode;
  status?: number;
  title: string;
  message: string;
  /** 429 (0.17): detik sampai boleh mencoba lagi, dari header `Retry-After`. */
  retryAfterSec?: number;
  /** Varian teks untuk kode yang sama (1.2.0, terjemahan saat render lewat `errorText`). */
  detail?: "timeout" | "demoMissing" | "invalidId" | "format" | "offline";
}

export type DataSource = "live" | "demo";

export type FetchResult<T> =
  | { ok: true; data: T; source: DataSource }
  | { ok: false; error: IntervalsError };
