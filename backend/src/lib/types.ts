// Tipe data inti Kas Warga RT 05/01 (PRD bagian 6 — Database Schema).

export type JenisIuran = "sampah" | "kematian";

export type StatusKewajiban = "belum" | "lunas" | "dimaafkan";

export type PeranPetugas = "petugas_sampah" | "petugas_kematian";

export interface Warga {
  id: string;
  nama: string;
  alamat: string;
  telepon?: string;
  aktif: boolean;
  dibuatPada: string;
}

export interface Kewajiban {
  id: string;
  wargaId: string;
  jenis: JenisIuran;
  tahun: number;
  bulan: number; // 1-12
  /** Kunci periode "2026-01" untuk urutan dan pengelompokan. */
  periode: string;
  jumlah: number;
  status: StatusKewajiban;
  dibuatPada: string;
}

export interface Pembayaran {
  id: string;
  kewajibanId: string;
  wargaId: string;
  jenis: JenisIuran;
  jumlahDiterima: number;
  tanggalBayar: string; // ISO date
  dicatatOleh: string; // id petugas (sub Cognito)
  dibuatPada: string;
}

/** Identitas petugas yang dibaca dari token Cognito. */
export interface IdentitasPetugas {
  id: string; // sub
  namaPengguna: string;
  peran: PeranPetugas;
}

export interface Pengeluaran {
  id: string;
  /** Jenis kas yang berkurang: sampah atau kematian. */
  jenisKas: JenisIuran;
  keperluan: string;
  jumlah: number;
  tanggal: string; // ISO date
  dicatatOleh: string; // id petugas (sub Cognito)
  dibuatPada: string;
}

export interface Santunan {
  id: string;
  wargaId: string;
  /** Nama warga yang meninggal dunia. */
  namaMeninggal: string;
  jumlah: number;
  tanggalDiberikan: string; // ISO date
  dicatatOleh: string; // id petugas (sub Cognito)
  dibuatPada: string;
}

/** Tarif terkunci sesuai PRD: Rp10.000 per bulan untuk kedua jenis iuran. */
export const TARIF_IURAN: Record<JenisIuran, number> = {
  sampah: 10000,
  kematian: 10000,
};

/** Santunan kematian terkunci sesuai PRD: Rp1.000.000 per orang. */
export const JUMLAH_SANTUNAN = 1000000;

export const SEMUA_JENIS: JenisIuran[] = ["sampah", "kematian"];
