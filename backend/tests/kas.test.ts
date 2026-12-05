import { describe, expect, it } from "vitest";
import { catatPengeluaran, catatSantunan, ringkasanKas } from "../src/lib/kas";
import { siapkanKewajibanBulan } from "../src/lib/layanan";
import { catatPembayaran } from "../src/lib/pembayaran";
import { RepoIngatan } from "../src/lib/repoIngatan";
import type { IdentitasPetugas, Warga } from "../src/lib/types";

const warga: Warga = {
  id: "w1",
  nama: "Bapak Contoh Satu",
  alamat: "Blok A No. 1",
  aktif: true,
  dibuatPada: "2026-01-01T00:00:00.000Z",
};

const petugasSampah: IdentitasPetugas = { id: "sub-dani", namaPengguna: "dani", peran: "petugas_sampah" };
const petugasKematian: IdentitasPetugas = { id: "sub-eka", namaPengguna: "eka", peran: "petugas_kematian" };

async function repoSiap() {
  const repo = new RepoIngatan([warga]);
  await siapkanKewajibanBulan(repo, 2026, 1);
  return repo;
}

describe("catat pengeluaran", () => {
  it("petugas mencatat pengeluaran dari kasnya sendiri", async () => {
    const repo = await repoSiap();
    const hasil = await catatPengeluaran(repo, petugasSampah, {
      jenisKas: "sampah",
      keperluan: "Beli kantong sampah",
      jumlah: 50000,
      tanggal: "2026-01-10",
    });
    expect(hasil.jenisKas).toBe("sampah");
    expect(hasil.jumlah).toBe(50000);
    expect(hasil.dicatatOleh).toBe("sub-dani");
    expect(repo.pengeluaran).toHaveLength(1);
  });

  it("petugas kematian tidak boleh mencatat pengeluaran kas sampah (403)", async () => {
    const repo = await repoSiap();
    await expect(
      catatPengeluaran(repo, petugasKematian, {
        jenisKas: "sampah",
        keperluan: "Beli kantong sampah",
        jumlah: 50000,
      }),
    ).rejects.toMatchObject({ statusCode: 403 });
    expect(repo.pengeluaran).toHaveLength(0);
  });

  it("petugas sampah tidak boleh mencatat pengeluaran kas kematian (403)", async () => {
    const repo = await repoSiap();
    await expect(
      catatPengeluaran(repo, petugasSampah, {
        jenisKas: "kematian",
        keperluan: "Beli kain kafan",
        jumlah: 200000,
      }),
    ).rejects.toMatchObject({ statusCode: 403 });
    expect(repo.pengeluaran).toHaveLength(0);
  });

  it("keperluan kosong dan jumlah tidak positif ditolak (400)", async () => {
    const repo = await repoSiap();
    await expect(
      catatPengeluaran(repo, petugasSampah, { jenisKas: "sampah", keperluan: "  ", jumlah: 50000 }),
    ).rejects.toMatchObject({ statusCode: 400 });
    await expect(
      catatPengeluaran(repo, petugasSampah, { jenisKas: "sampah", keperluan: "Sesuatu", jumlah: 0 }),
    ).rejects.toMatchObject({ statusCode: 400 });
    await expect(
      catatPengeluaran(repo, petugasSampah, { jenisKas: "sampah", keperluan: "Sesuatu", jumlah: -1000 }),
    ).rejects.toMatchObject({ statusCode: 400 });
    expect(repo.pengeluaran).toHaveLength(0);
  });
});

describe("catat santunan", () => {
  it("petugas kematian mencatat santunan tepat Rp1.000.000", async () => {
    const repo = await repoSiap();
    const hasil = await catatSantunan(repo, petugasKematian, {
      wargaId: "w1",
      namaMeninggal: "Almarhum Bapak Contoh Satu",
      tanggalDiberikan: "2026-01-12",
    });
    expect(hasil.jumlah).toBe(1000000);
    expect(hasil.wargaId).toBe("w1");
    expect(hasil.dicatatOleh).toBe("sub-eka");
    expect(repo.santunan).toHaveLength(1);
  });

  it("petugas sampah tidak boleh mencatat santunan (403)", async () => {
    const repo = await repoSiap();
    await expect(
      catatSantunan(repo, petugasSampah, { wargaId: "w1", namaMeninggal: "Almarhum" }),
    ).rejects.toMatchObject({ statusCode: 403 });
    expect(repo.santunan).toHaveLength(0);
  });

  it("warga yang tidak ada ditolak (404) dan nama kosong ditolak (400)", async () => {
    const repo = await repoSiap();
    await expect(
      catatSantunan(repo, petugasKematian, { wargaId: "tidak-ada", namaMeninggal: "Almarhum" }),
    ).rejects.toMatchObject({ statusCode: 404 });
    await expect(
      catatSantunan(repo, petugasKematian, { wargaId: "w1", namaMeninggal: " " }),
    ).rejects.toMatchObject({ statusCode: 400 });
    expect(repo.santunan).toHaveLength(0);
  });
});

describe("saldo kas terhitung otomatis", () => {
  it("saldo adalah pembayaran masuk dikurangi pengeluaran dan santunan", async () => {
    const repo = await repoSiap();
    await catatPembayaran(repo, petugasSampah, "w1#sampah#2026-01");
    await catatPembayaran(repo, petugasKematian, "w1#kematian#2026-01");
    await catatPengeluaran(repo, petugasSampah, {
      jenisKas: "sampah",
      keperluan: "Beli kantong sampah",
      jumlah: 4000,
    });

    const sebelum = await ringkasanKas(repo);
    expect(sebelum.sampah).toMatchObject({ masuk: 10000, keluarPengeluaran: 4000, saldo: 6000 });
    expect(sebelum.kematian).toMatchObject({ masuk: 10000, keluarSantunan: 0, saldo: 10000 });

    await catatSantunan(repo, petugasKematian, {
      wargaId: "w1",
      namaMeninggal: "Almarhum Bapak Contoh Satu",
    });

    const sesudah = await ringkasanKas(repo);
    // Santunan Rp1.000.000 mengurangi saldo kematian tepat sebesar itu,
    // dan tidak menyentuh saldo sampah sama sekali.
    expect(sesudah.kematian.keluarSantunan).toBe(1000000);
    expect(sesudah.kematian.saldo).toBe(sebelum.kematian.saldo - 1000000);
    expect(sesudah.sampah.saldo).toBe(sebelum.sampah.saldo);
    expect(sesudah.total.saldo).toBe(sesudah.sampah.saldo + sesudah.kematian.saldo);
  });

  it("saldo berubah mengikuti catatan baru tanpa angka yang disimpan", async () => {
    const repo = await repoSiap();
    const awal = await ringkasanKas(repo);
    expect(awal.total).toMatchObject({ masuk: 0, saldo: 0 });
    await catatPembayaran(repo, petugasSampah, "w1#sampah#2026-01");
    const berikut = await ringkasanKas(repo);
    expect(berikut.sampah.masuk).toBe(10000);
    expect(berikut.sampah.saldo).toBe(10000);
  });
});
