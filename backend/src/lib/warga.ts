import type { Warga } from "./types";

/**
 * Pencarian warga berdasarkan nama (dan alamat), tidak peka huruf besar-kecil.
 * Kata kosong mengembalikan semua warga. Hasil diurutkan menurut nama.
 */
export function cariWarga(daftar: Warga[], kata: string): Warga[] {
  const dicari = kata.trim().toLowerCase();
  const hasil = dicari
    ? daftar.filter(
        (w) =>
          w.nama.toLowerCase().includes(dicari) ||
          w.alamat.toLowerCase().includes(dicari),
      )
    : [...daftar];
  return hasil.sort((a, b) => a.nama.localeCompare(b.nama, "id"));
}
