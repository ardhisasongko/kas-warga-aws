import { describe, expect, it } from "vitest";
import { catatPengeluaran, catatSantunan, laporanPublik } from "../src/lib/kas";
import { siapkanKewajibanBulan } from "../src/lib/layanan";
import { catatPembayaran } from "../src/lib/pembayaran";
import { RepoIngatan } from "../src/lib/repoIngatan";
import type { IdentitasPetugas, Warga } from "../src/lib/types";

const daftarWarga: Warga[] = [
  { id: "w1", nama: "Bapak Contoh Satu", alamat: "Blok A No. 1", aktif: true, dibuatPada: "2026-01-01T00:00:00.000Z" },
  { id: "w2", nama: "Ibu Contoh Dua", alamat: "Blok B No. 2", aktif: true, dibuatPada: "2026-01-01T00:00:00.000Z" },
];

const petugasSampah: IdentitasPetugas = { id: "sub-dani", namaPengguna: "dani", peran: "petugas_sampah" };
const petugasKematian: IdentitasPetugas = { id: "sub-eka", namaPengguna: "eka", peran: "petugas_kematian" };

async function repoSiap() {
  const repo = new RepoIngatan(daftarWarga);
  await siapkanKewajibanBulan(repo, 2026, 1);
  await catatPembayaran(repo, petugasSampah, "w1#sampah#2026-01");
  await catatPembayaran(repo, petugasKematian, "w2#kematian#2026-01");
  await catatPengeluaran(repo, petugasSampah, {
    jenisKas: "sampah",
    keperluan: "Beli kantong sampah",
    jumlah: 3000,
  });
  await catatSantunan(repo, petugasKematian, {
    wargaId: "w2",
    namaMeninggal: "Almarhumah Ibu Contoh Dua",
  });
  return repo;
}

describe("laporan papan publik", () => {
  it("menampilkan angka gabungan kas yang benar untuk warga", async () => {
    const repo = await repoSiap();
    const laporan = await laporanPublik(repo);

    expect(laporan.jumlahWarga).toBe(2);
    expect(laporan.jumlahSantunan).toBe(1);
    expect(laporan.sampah).toMatchObject({
      masuk: 10000,
      keluarPengeluaran: 3000,
      keluarSantunan: 0,
      saldo: 7000,
      kewajibanLunas: 1,
      kewajibanBelum: 1,
    });
    expect(laporan.kematian).toMatchObject({
      masuk: 10000,
      keluarPengeluaran: 0,
      keluarSantunan: 1000000,
      saldo: -990000,
      kewajibanLunas: 1,
      kewajibanBelum: 1,
    });
    expect(laporan.totalSaldo).toBe(7000 + -990000);
  });

  it("tidak memuat nama warga atau nama yang meninggal (hanya angka gabungan)", async () => {
    const repo = await repoSiap();
    const laporan = await laporanPublik(repo);
    const teks = JSON.stringify(laporan);
    expect(teks).not.toContain("Contoh Satu");
    expect(teks).not.toContain("Contoh Dua");
    expect(teks).not.toContain("Almarhumah");
  });

  it("membaca laporan tidak mengubah data apa pun", async () => {
    const repo = await repoSiap();
    const potret = async () =>
      JSON.stringify({
        warga: await repo.daftarWarga(),
        kewajiban: await repo.daftarSemuaKewajiban(),
        pembayaran: await repo.daftarPembayaran(),
        pengeluaran: await repo.daftarPengeluaran(),
        santunan: await repo.daftarSantunan(),
      });

    const sebelum = await potret();
    const pertama = await laporanPublik(repo);
    const kedua = await laporanPublik(repo);
    const sesudah = await potret();

    expect(sesudah).toBe(sebelum);
    expect(kedua).toEqual(pertama);
    expect(repo.pembayaran).toHaveLength(2);
    expect(repo.pengeluaran).toHaveLength(1);
    expect(repo.santunan).toHaveLength(1);
  });
});
