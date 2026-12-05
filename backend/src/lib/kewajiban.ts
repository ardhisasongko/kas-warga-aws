import {
  SEMUA_JENIS,
  TARIF_IURAN,
  type JenisIuran,
  type Kewajiban,
  type Warga,
} from "./types";

/** "2026-01" dari tahun dan bulan (bulan 1-12). */
export function kunciPeriode(tahun: number, bulan: number): string {
  return `${tahun}-${String(bulan).padStart(2, "0")}`;
}

/**
 * Id kewajiban bersifat pasti (deterministik) dari warga, jenis, dan periode.
 * Karena itu pembangkitan ulang untuk bulan yang sama tidak membuat duplikat.
 */
export function idKewajiban(wargaId: string, jenis: JenisIuran, tahun: number, bulan: number): string {
  return `${wargaId}#${jenis}#${kunciPeriode(tahun, bulan)}`;
}

/** Dua kewajiban baru (sampah dan kematian) untuk satu warga pada satu bulan. */
export function buatKewajibanUntukWarga(
  warga: Warga,
  tahun: number,
  bulan: number,
  sekarang = new Date().toISOString(),
): Kewajiban[] {
  return SEMUA_JENIS.map((jenis) => ({
    id: idKewajiban(warga.id, jenis, tahun, bulan),
    wargaId: warga.id,
    jenis,
    tahun,
    bulan,
    periode: kunciPeriode(tahun, bulan),
    jumlah: TARIF_IURAN[jenis],
    status: "belum" as const,
    dibuatPada: sekarang,
  }));
}

/**
 * Pembangkitan kewajiban bulanan (aturan wajib PRD bagian 6):
 * untuk semua warga AKTIF, kedua jenis iuran, dan hanya yang belum ada.
 * Mengembalikan daftar kewajiban yang benar-benar baru.
 */
export function rencanakanKewajibanBaru(
  daftarWarga: Warga[],
  idSudahAda: ReadonlySet<string>,
  tahun: number,
  bulan: number,
  sekarang = new Date().toISOString(),
): Kewajiban[] {
  const baru: Kewajiban[] = [];
  for (const warga of daftarWarga) {
    if (!warga.aktif) continue;
    for (const kewajiban of buatKewajibanUntukWarga(warga, tahun, bulan, sekarang)) {
      if (!idSudahAda.has(kewajiban.id)) baru.push(kewajiban);
    }
  }
  return baru;
}

export interface RingkasanStatus {
  total: number;
  lunas: number;
  belum: number;
  dimaafkan: number;
  /** Total rupiah kewajiban yang masih berstatus belum. */
  totalBelumRupiah: number;
  /** Total rupiah kewajiban yang sudah lunas. */
  totalLunasRupiah: number;
}

/** Perhitungan status murni dari daftar kewajiban — tidak ada angka ketikan. */
export function hitungStatusKewajiban(daftar: Kewajiban[]): RingkasanStatus {
  const ringkasan: RingkasanStatus = {
    total: daftar.length,
    lunas: 0,
    belum: 0,
    dimaafkan: 0,
    totalBelumRupiah: 0,
    totalLunasRupiah: 0,
  };
  for (const k of daftar) {
    ringkasan[k.status] += 1;
    if (k.status === "belum") ringkasan.totalBelumRupiah += k.jumlah;
    if (k.status === "lunas") ringkasan.totalLunasRupiah += k.jumlah;
  }
  return ringkasan;
}

export interface RingkasanPerJenis {
  sampah: RingkasanStatus;
  kematian: RingkasanStatus;
  semua: RingkasanStatus;
}

/** Ringkasan status satu warga, dipecah per jenis iuran. */
export function ringkasanPerWarga(daftar: Kewajiban[]): RingkasanPerJenis {
  return {
    sampah: hitungStatusKewajiban(daftar.filter((k) => k.jenis === "sampah")),
    kematian: hitungStatusKewajiban(daftar.filter((k) => k.jenis === "kematian")),
    semua: hitungStatusKewajiban(daftar),
  };
}

/** Urutkan kewajiban dari periode paling awal, sampah sebelum kematian. */
export function urutkanKewajiban(daftar: Kewajiban[]): Kewajiban[] {
  return [...daftar].sort((a, b) =>
    a.periode === b.periode
      ? a.jenis.localeCompare(b.jenis)
      : a.periode.localeCompare(b.periode),
  );
}
