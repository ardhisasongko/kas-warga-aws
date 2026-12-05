import { dilarang } from "./errors";
import type { JenisIuran, PeranPetugas } from "./types";

/** Jenis iuran yang menjadi tanggung jawab satu peran petugas. */
export function jenisUntukPeran(peran: PeranPetugas): JenisIuran {
  return peran === "petugas_sampah" ? "sampah" : "kematian";
}

export function namaJenis(jenis: JenisIuran): string {
  return jenis === "sampah" ? "iuran sampah" : "uang kematian";
}

/**
 * Penegakan peran di server (PRD bagian 2 dan 5):
 * petugas hanya boleh menyentuh jenis iurannya sendiri.
 * Pelanggaran menghasilkan galat 403.
 */
export function pastikanBolehJenis(peran: PeranPetugas, jenis: JenisIuran): void {
  if (jenisUntukPeran(peran) !== jenis) {
    throw dilarang(
      `Akun ini hanya dapat mengelola ${namaJenis(jenisUntukPeran(peran))}, ` +
        `tidak dapat mencatat atau mengubah ${namaJenis(jenis)}.`,
    );
  }
}
