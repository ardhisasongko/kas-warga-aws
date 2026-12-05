import { describe, expect, it } from "vitest";
import { HttpError } from "../src/lib/errors";
import { buatKewajibanUntukWarga } from "../src/lib/kewajiban";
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

const petugasSampah: IdentitasPetugas = {
  id: "sub-dani",
  namaPengguna: "dani",
  peran: "petugas_sampah",
};
const petugasKematian: IdentitasPetugas = {
  id: "sub-eka",
  namaPengguna: "eka",
  peran: "petugas_kematian",
};

async function repoSiap() {
  const repo = new RepoIngatan([warga]);
  await siapkanKewajibanBulan(repo, 2026, 1);
  return repo;
}

describe("catat pembayaran", () => {
  it("mencatat pembayaran dan mengubah status kewajiban menjadi lunas saat itu juga", async () => {
    const repo = await repoSiap();
    const idSampah = "w1#sampah#2026-01";
    const hasil = await catatPembayaran(repo, petugasSampah, idSampah, "2026-01-05");

    expect(hasil.kewajiban.status).toBe("lunas");
    expect(hasil.pembayaran.jumlahDiterima).toBe(10000);
    expect(hasil.pembayaran.jenis).toBe("sampah");
    expect(hasil.pembayaran.wargaId).toBe("w1");
    expect(hasil.pembayaran.dicatatOleh).toBe("sub-dani");
    expect(hasil.pembayaran.tanggalBayar).toBe("2026-01-05");

    const tersimpan = await repo.ambilKewajiban(idSampah);
    expect(tersimpan?.status).toBe("lunas");
    expect(repo.pembayaran).toHaveLength(1);
  });

  it("menolak pembayaran kedua untuk kewajiban yang sama (409)", async () => {
    const repo = await repoSiap();
    const idSampah = "w1#sampah#2026-01";
    await catatPembayaran(repo, petugasSampah, idSampah);
    await expect(catatPembayaran(repo, petugasSampah, idSampah)).rejects.toMatchObject({
      statusCode: 409,
    });
    expect(repo.pembayaran).toHaveLength(1);
  });

  it("menolak kewajiban yang tidak ada (404)", async () => {
    const repo = await repoSiap();
    await expect(
      catatPembayaran(repo, petugasSampah, "tidak-ada#sampah#2026-01"),
    ).rejects.toMatchObject({ statusCode: 404 });
  });

  it("kewajiban dimaafkan tidak bisa dibayar (409)", async () => {
    const repo = new RepoIngatan(
      [warga],
      buatKewajibanUntukWarga(warga, 2026, 1).map((k) =>
        k.jenis === "sampah" ? { ...k, status: "dimaafkan" as const } : k,
      ),
    );
    await expect(
      catatPembayaran(repo, petugasSampah, "w1#sampah#2026-01"),
    ).rejects.toBeInstanceOf(HttpError);
    await expect(
      catatPembayaran(repo, petugasSampah, "w1#sampah#2026-01"),
    ).rejects.toMatchObject({ statusCode: 409 });
  });

  it("petugas kematian bisa membayar kewajiban kematian", async () => {
    const repo = await repoSiap();
    const hasil = await catatPembayaran(repo, petugasKematian, "w1#kematian#2026-01");
    expect(hasil.kewajiban.status).toBe("lunas");
    expect(hasil.pembayaran.dicatatOleh).toBe("sub-eka");
  });
});
