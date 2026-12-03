import type { Phase } from "@/lib/program";

/**
 * Warna fase (warna data intensitas, bukan chrome): Base hijau (ringan), Build kuning, Peak merah (paling berat),
 * Taper biru, pre-Base netral. `svg` = kelas isi untuk grafik SVG.
 */
export const PHASE_STYLE: Record<Phase, { fill: string; text: string; svg: string }> = {
  prebase: { fill: "bg-line-strong", text: "text-muted", svg: "fill-line-strong" },
  base: { fill: "bg-success", text: "text-success-ink", svg: "fill-success" },
  build: { fill: "bg-warning", text: "text-warning-ink", svg: "fill-warning" },
  peak: { fill: "bg-danger", text: "text-danger-ink", svg: "fill-danger" },
  taper: { fill: "bg-info", text: "text-info", svg: "fill-info" },
};
