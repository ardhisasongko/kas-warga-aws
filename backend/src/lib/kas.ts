import { randomUUID } from "node:crypto";
import { permintaanSalah, tidakDitemukan } from "./errors";
import { kunciPeriode } from "./kewajiban";
import { pastikanBolehJenis } from "./peran";
import type { KasRepo } from "./repo";
import {
  JUMLAH_SANTUNAN,
  type IdentitasPetugas,
  type JenisIuran,
  type Kewajiban,
  type Pengeluaran,
  type Santunan,
  type StatusKewajiban,
  type Warga,
} from "./types";

// ---------- Tunggakan ----------

export interface TunggakanPerJenis {
  /** Jumlah bulan kewajiban yang masih belum dibayar sampai periode berjalan. */
  jumlahBulan: number;
  /** Total rupiah kewajiban yang masih belum dibayar. */
  totalRupiah: number;
  /** Periode yang menunggak, terurut dari yang paling awal. */
  periode: string[];
}

export interface TunggakanWarga {
  warga: Warga;
  sampah: TunggakanPerJenis;
  kematian: TunggakanPerJenis;
  totalBulan: number;
  totalRupiah: number;
}

export interface HasilTunggakan {
  /** Periode berjalan yang menjadi batas hitung, format "2026-04". */
  periodeSampai: string;
  daftar: TunggakanWarga[];
  jumlahWarga: number;
  totalSampahRupiah: number;
  totalKematianRupiah: number;
  totalSemuaRupiah: number;
}

function tunggakanKosong(): TunggakanPerJenis {
  return { jumlahBulan: 0, totalRupiah: 0, periode: [] };
}

/**
 * Hitung tunggakan murni dari daftar kewajiban (aturan wajib PRD bagian 6):
 * tunggakan adalah kewajiban berstatus "belum" yang bulannya sudah lewat
 * atau sedang berjalan — kewajiban bulan yang akan datang tidak dihitung.
 */
export function hitungTunggakan(
  daftarKewajiban: Kewajiban[],
  daftarWarga: Warga[],
  tahun: number,
  bulan: number,
): HasilTunggakan {
  const batas = kunciPeriode(tahun, bulan);
  const wargaById = new Map(daftarWarga.map((w) => [w.id, w]));
  const perWarga = new Map<string, TunggakanWarga>();

  const terbuka = daftarKewajiban
    .filter((k) => k.status === "belum" && k.periode <= batas)
    .sort((a, b) => a.periode.localeCompare(b.periode));

  for (const k of terbuka) {
    const warga = wargaById.get(k.wargaId);
    if (!warga) continue;
    let baris = perWarga.get(k.wargaId);
    if (!baris) {
      baris = {
        warga,
        sampah: tunggakanKosong(),
        kematian: tunggakanKosong(),
        totalBulan: 0,
        totalRupiah: 0,
      };
      perWarga.set(k.wargaId, baris);
    }
    const sisi = baris[k.jenis];
    sisi.jumlahBulan += 1;
    sisi.totalRupiah += k.jumlah;
    sisi.periode.push(k.periode);
    baris.totalBulan += 1;
    baris.totalRupiah += k.jumlah;
  }

  const daftar = [...perWarga.values()].sort((a, b) =>
    a.warga.nama.localeCompare(b.warga.nama, "id"),
  );

  return {
    periodeSampai: batas,
    daftar,
    jumlahWarga: daftar.length,
    totalSampahRupiah: daftar.reduce((s, b) => s + b.sampah.totalRupiah, 0),
    totalKematianRupiah: daftar.reduce((s, b) => s + b.kematian.totalRupiah, 0),
    totalSemuaRupiah: daftar.reduce((s, b) => s + b.totalRupiah, 0),
  };
}

/** Daftar tunggakan untuk halaman petugas, dihitung dari kewajiban terbuka. */
export async function daftarTunggakan(
  repo: KasRepo,
  tahun: number,
  bulan: number,
): Promise<HasilTunggakan> {
  const [semuaKewajiban, semuaWarga] = await Promise.all([
    repo.daftarSemuaKewajiban(),
    repo.daftarWarga(),
  ]);
  return hitungTunggakan(semuaKewajiban, semuaWarga, tahun, bulan);
}

// ---------- Pengeluaran dan santunan ----------

export interface MasukanPengeluaran {
  jenisKas: JenisIuran;
  keperluan: string;
  jumlah: number;
  tanggal?: string;
}

/**
 * Catat pengeluaran kas. Peran ditegakkan di server (403):
 * petugas hanya boleh mencatat pengeluaran dari jenis kasnya sendiri.
 */
export async function catatPengeluaran(
  repo: KasRepo,
  petugas: IdentitasPetugas,
  masukan: MasukanPengeluaran,
): Promise<Pengeluaran> {
  pastikanBolehJenis(petugas.peran, masukan.jenisKas);

  const keperluan = (masukan.keperluan ?? "").trim();
  if (!keperluan) {
    throw permintaanSalah("Keperluan pengeluaran wajib diisi.");
  }
  if (!Number.isFinite(masukan.jumlah) || masukan.jumlah <= 0) {
    throw permintaanSalah("Jumlah pengeluaran harus lebih besar dari nol.");
  }

  const pengeluaran: Pengeluaran = {
    id: randomUUID(),
    jenisKas: masukan.jenisKas,
    keperluan,
    jumlah: Math.round(masukan.jumlah),
    tanggal: masukan.tanggal || new Date().toISOString().slice(0, 10),
    dicatatOleh: petugas.id,
    dibuatPada: new Date().toISOString(),
  };
  await repo.simpanPengeluaran(pengeluaran);
  return pengeluaran;
}

export interface MasukanSantunan {
  wargaId: string;
  namaMeninggal: string;
  tanggalDiberikan?: string;
}

/**
 * Catat santunan kematian Rp1.000.000 (terkunci di PRD).
 * Santunan hanya keluar dari kas kematian, jadi hanya petugas kematian
 * yang boleh mencatatnya (403 untuk petugas sampah).
 */
export async function catatSantunan(
  repo: KasRepo,
  petugas: IdentitasPetugas,
  masukan: MasukanSantunan,
): Promise<Santunan> {
  pastikanBolehJenis(petugas.peran, "kematian");

  const namaMeninggal = (masukan.namaMeninggal ?? "").trim();
  if (!namaMeninggal) {
    throw permintaanSalah("Nama warga yang meninggal wajib diisi.");
  }
  const warga = await repo.ambilWarga(masukan.wargaId);
  if (!warga) {
    throw tidakDitemukan("Warga tidak ditemukan.");
  }

  const santunan: Santunan = {
    id: randomUUID(),
    wargaId: warga.id,
    namaMeninggal,
    jumlah: JUMLAH_SANTUNAN,
    tanggalDiberikan: masukan.tanggalDiberikan || new Date().toISOString().slice(0, 10),
    dicatatOleh: petugas.id,
    dibuatPada: new Date().toISOString(),
  };
  await repo.simpanSantunan(santunan);
  return santunan;
}

// ---------- Saldo kas ----------

export interface SaldoPerJenis {
  /** Total pembayaran iuran yang masuk. */
  masuk: number;
  /** Total pengeluaran kas (di luar santunan). */
  keluarPengeluaran: number;
  /** Total santunan yang diberikan (hanya kas kematian). */
  keluarSantunan: number;
  /** masuk − keluarPengeluaran − keluarSantunan, dihitung setiap kali. */
  saldo: number;
}

export interface RingkasanKas {
  sampah: SaldoPerJenis;
  kematian: SaldoPerJenis;
  total: SaldoPerJenis;
  /** Catatan pengeluaran terbaru dulu, untuk ditampilkan di halaman kas. */
  pengeluaran: Pengeluaran[];
  /** Catatan santunan terbaru dulu. */
  santunan: Santunan[];
}

function jumlahkan(angka: number[]): number {
  return angka.reduce((s, n) => s + n, 0);
}

function saldoPerJenis(
  masuk: number,
  keluarPengeluaran: number,
  keluarSantunan: number,
): SaldoPerJenis {
  return {
    masuk,
    keluarPengeluaran,
    keluarSantunan,
    saldo: masuk - keluarPengeluaran - keluarSantunan,
  };
}

/**
 * Ringkasan kas untuk halaman petugas (aturan wajib PRD bagian 6):
 * saldo selalu dihitung dari catatan pembayaran, pengeluaran, dan santunan
 * pada saat ditampilkan — tidak pernah disimpan sebagai angka ketikan.
 */
export async function ringkasanKas(repo: KasRepo): Promise<RingkasanKas> {
  const [pembayaran, pengeluaran, santunan] = await Promise.all([
    repo.daftarPembayaran(),
    repo.daftarPengeluaran(),
    repo.daftarSantunan(),
  ]);

  const sampah = saldoPerJenis(
    jumlahkan(pembayaran.filter((p) => p.jenis === "sampah").map((p) => p.jumlahDiterima)),
    jumlahkan(pengeluaran.filter((p) => p.jenisKas === "sampah").map((p) => p.jumlah)),
    0,
  );
  const kematian = saldoPerJenis(
    jumlahkan(pembayaran.filter((p) => p.jenis === "kematian").map((p) => p.jumlahDiterima)),
    jumlahkan(pengeluaran.filter((p) => p.jenisKas === "kematian").map((p) => p.jumlah)),
    jumlahkan(santunan.map((s) => s.jumlah)),
  );
  const total = saldoPerJenis(
    sampah.masuk + kematian.masuk,
    sampah.keluarPengeluaran + kematian.keluarPengeluaran,
    sampah.keluarSantunan + kematian.keluarSantunan,
  );

  const terbaruDulu = <T extends { dibuatPada: string }>(daftar: T[]): T[] =>
    [...daftar].sort((a, b) => b.dibuatPada.localeCompare(a.dibuatPada));

  return {
    sampah,
    kematian,
    total,
    pengeluaran: terbaruDulu(pengeluaran),
    santunan: terbaruDulu(santunan),
  };
}

// ---------- Laporan publik (hanya baca) ----------

export interface LaporanPublikPerJenis {
  masuk: number;
  keluarPengeluaran: number;
  keluarSantunan: number;
  saldo: number;
  kewajibanLunas: number;
  kewajibanBelum: number;
  kewajibanDimaafkan: number;
}

export interface LaporanPublik {
  sampah: LaporanPublikPerJenis;
  kematian: LaporanPublikPerJenis;
  totalSaldo: number;
  jumlahWarga: number;
  jumlahSantunan: number;
}

/**
 * Laporan kas untuk papan publik warga. Hanya berisi angka gabungan —
 * tanpa nama warga dan tanpa rincian per orang — dan fungsi ini murni
 * membaca: tidak ada satu pun catatan yang dibuat, diubah, atau dihapus.
 */
export async function laporanPublik(repo: KasRepo): Promise<LaporanPublik> {
  const [ringkasan, semuaKewajiban, semuaWarga, semuaSantunan] = await Promise.all([
    ringkasanKas(repo),
    repo.daftarSemuaKewajiban(),
    repo.daftarWarga(),
    repo.daftarSantunan(),
  ]);

  const perJenis = (jenis: JenisIuran, saldo: SaldoPerJenis): LaporanPublikPerJenis => {
    const milik = semuaKewajiban.filter((k) => k.jenis === jenis);
    return {
      masuk: saldo.masuk,
      keluarPengeluaran: saldo.keluarPengeluaran,
      keluarSantunan: saldo.keluarSantunan,
      saldo: saldo.saldo,
      kewajibanLunas: milik.filter((k) => k.status === "lunas").length,
      kewajibanBelum: milik.filter((k) => k.status === "belum").length,
      kewajibanDimaafkan: milik.filter((k) => k.status === "dimaafkan").length,
    };
  };

  return {
    sampah: perJenis("sampah", ringkasan.sampah),
    kematian: perJenis("kematian", ringkasan.kematian),
    totalSaldo: ringkasan.total.saldo,
    jumlahWarga: semuaWarga.length,
    jumlahSantunan: semuaSantunan.length,
  };
}

// ---------- Status warga bulan berjalan untuk papan publik ----------

export interface StatusPublikWarga {
  nama: string;
  sampah: StatusKewajiban;
  kematian: StatusKewajiban;
}

export interface StatusPublikBulanBerjalan {
  /** Periode yang ditampilkan, format "2026-12". */
  periode: string;
  tahun: number;
  bulan: number;
  daftar: StatusPublikWarga[];
}

/**
 * Status iuran bulan berjalan per warga untuk papan publik (keputusan
 * pemilik 5 Des 2026, menggantikan batasan agregat-saja): hanya nama warga
 * dan status bulan berjalan per jenis iuran — TANPA nominal per orang
 * dalam bentuk apa pun (tidak ada jumlah rupiah, tidak ada daftar bulan).
 * Warga aktif yang belum punya catatan kewajiban bulan ini berstatus
 * "belum". Hanya warga aktif yang ditampilkan, terurut menurut nama.
 * Fungsi ini murni menghitung dari daftar kewajiban dan warga.
 */
export function hitungStatusPublikWarga(
  daftarKewajiban: Kewajiban[],
  daftarWarga: Warga[],
  tahun: number,
  bulan: number,
): StatusPublikBulanBerjalan {
  const periode = kunciPeriode(tahun, bulan);
  const perWarga = new Map<string, { sampah: StatusKewajiban; kematian: StatusKewajiban }>();
  for (const k of daftarKewajiban) {
    if (k.periode !== periode) continue;
    const sisi = perWarga.get(k.wargaId) ?? { sampah: "belum", kematian: "belum" };
    sisi[k.jenis] = k.status;
    perWarga.set(k.wargaId, sisi);
  }
  const daftar = daftarWarga
    .filter((w) => w.aktif)
    .map((w) => {
      const sisi = perWarga.get(w.id) ?? { sampah: "belum" as const, kematian: "belum" as const };
      return { nama: w.nama, sampah: sisi.sampah, kematian: sisi.kematian };
    })
    .sort((a, b) => a.nama.localeCompare(b.nama, "id"));
  return { periode, tahun, bulan, daftar };
}

/** Status warga bulan berjalan untuk papan publik; murni membaca. */
export async function statusPublikWarga(
  repo: KasRepo,
  tahun: number,
  bulan: number,
): Promise<StatusPublikBulanBerjalan> {
  const [semuaKewajiban, semuaWarga] = await Promise.all([
    repo.daftarSemuaKewajiban(),
    repo.daftarWarga(),
  ]);
  return hitungStatusPublikWarga(semuaKewajiban, semuaWarga, tahun, bulan);
}
