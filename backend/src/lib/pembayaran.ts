import { randomUUID } from "node:crypto";
import { konflik, tidakDitemukan } from "./errors";
import { pastikanBolehJenis } from "./peran";
import type { KasRepo } from "./repo";
import type { IdentitasPetugas, Kewajiban, Pembayaran } from "./types";

export interface HasilCatatPembayaran {
  pembayaran: Pembayaran;
  kewajiban: Kewajiban;
}

/**
 * Catat pembayaran (aturan wajib PRD bagian 6):
 * status "lunas" hanya lahir dari catatan pembayaran ini — tidak ada jalan lain.
 *
 * Langkah penegakan:
 * 1. Kewajiban harus ada (404 bila tidak).
 * 2. Peran petugas harus sesuai jenis iuran kewajiban (403 bila melanggar).
 * 3. Kewajiban harus masih "belum" (409 bila sudah lunas atau dimaafkan).
 * 4. Simpan catatan pembayaran sebesar jumlah kewajiban, lalu ubah status
 *    kewajiban menjadi "lunas" pada saat itu juga.
 */
export async function catatPembayaran(
  repo: KasRepo,
  petugas: IdentitasPetugas,
  kewajibanId: string,
  tanggalBayar = new Date().toISOString().slice(0, 10),
): Promise<HasilCatatPembayaran> {
  const kewajiban = await repo.ambilKewajiban(kewajibanId);
  if (!kewajiban) {
    throw tidakDitemukan("Kewajiban iuran tidak ditemukan.");
  }

  pastikanBolehJenis(petugas.peran, kewajiban.jenis);

  if (kewajiban.status === "lunas") {
    throw konflik("Kewajiban ini sudah lunas. Pembayaran tidak dicatat dua kali.");
  }
  if (kewajiban.status === "dimaafkan") {
    throw konflik("Kewajiban ini sudah ditandai dimaafkan, jadi tidak perlu dibayar.");
  }

  const sekarang = new Date().toISOString();
  const pembayaran: Pembayaran = {
    id: randomUUID(),
    kewajibanId: kewajiban.id,
    wargaId: kewajiban.wargaId,
    jenis: kewajiban.jenis,
    jumlahDiterima: kewajiban.jumlah,
    tanggalBayar,
    dicatatOleh: petugas.id,
    dibuatPada: sekarang,
  };

  await repo.simpanPembayaran(pembayaran);
  await repo.ubahStatusKewajiban(kewajiban.id, "lunas");

  return { pembayaran, kewajiban: { ...kewajiban, status: "lunas" } };
}
