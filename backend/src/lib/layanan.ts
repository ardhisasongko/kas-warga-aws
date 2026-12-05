import { tidakDitemukan } from "./errors";
import {
  rencanakanKewajibanBaru,
  ringkasanPerWarga,
  urutkanKewajiban,
  type RingkasanPerJenis,
} from "./kewajiban";
import type { KasRepo } from "./repo";
import { cariWarga } from "./warga";
import type { Kewajiban, Warga } from "./types";

/** Buat kewajiban satu bulan untuk semua warga aktif; aman dijalankan berulang. */
export async function siapkanKewajibanBulan(
  repo: KasRepo,
  tahun: number,
  bulan: number,
): Promise<{ dibuat: number; periode: string }> {
  const [daftarWarga, semuaKewajiban] = await Promise.all([
    repo.daftarWarga(),
    repo.daftarSemuaKewajiban(),
  ]);
  const idSudahAda = new Set(semuaKewajiban.map((k) => k.id));
  const baru = rencanakanKewajibanBaru(daftarWarga, idSudahAda, tahun, bulan);
  await repo.tambahKewajibanBaru(baru);
  return {
    dibuat: baru.length,
    periode: `${tahun}-${String(bulan).padStart(2, "0")}`,
  };
}

export interface WargaDenganRingkasan extends Warga {
  ringkasan: RingkasanPerJenis;
}

/** Daftar warga (bisa dicari) lengkap dengan ringkasan status iurannya. */
export async function daftarWargaDenganRingkasan(
  repo: KasRepo,
  kata: string,
): Promise<WargaDenganRingkasan[]> {
  const [daftarWarga, semuaKewajiban] = await Promise.all([
    repo.daftarWarga(),
    repo.daftarSemuaKewajiban(),
  ]);
  const perWarga = new Map<string, Kewajiban[]>();
  for (const k of semuaKewajiban) {
    const arr = perWarga.get(k.wargaId) ?? [];
    arr.push(k);
    perWarga.set(k.wargaId, arr);
  }
  return cariWarga(daftarWarga, kata).map((w) => ({
    ...w,
    ringkasan: ringkasanPerWarga(perWarga.get(w.id) ?? []),
  }));
}

export interface RincianWarga {
  warga: Warga;
  kewajiban: Kewajiban[];
  ringkasan: RingkasanPerJenis;
}

/** Rincian satu warga: daftar kewajiban per bulan terurut + ringkasannya. */
export async function rincianWarga(repo: KasRepo, wargaId: string): Promise<RincianWarga> {
  const warga = await repo.ambilWarga(wargaId);
  if (!warga) throw tidakDitemukan("Warga tidak ditemukan.");
  const kewajiban = urutkanKewajiban(await repo.daftarKewajibanWarga(wargaId));
  return { warga, kewajiban, ringkasan: ringkasanPerWarga(kewajiban) };
}
