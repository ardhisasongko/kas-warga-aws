import { describe, expect, it } from "vitest";
import { daftarTunggakan, hitungTunggakan } from "../src/lib/kas";
import { siapkanKewajibanBulan } from "../src/lib/layanan";
import { catatPembayaran } from "../src/lib/pembayaran";
import { RepoIngatan } from "../src/lib/repoIngatan";
import type { IdentitasPetugas, Warga } from "../src/lib/types";

const daftarWarga: Warga[] = [
  { id: "w1", nama: "Bapak Contoh Satu", alamat: "Blok A No. 1", aktif: true, dibuatPada: "2026-01-01T00:00:00.000Z" },
  { id: "w2", nama: "Ibu Contoh Dua", alamat: "Blok B No. 2", aktif: true, dibuatPada: "2026-01-01T00:00:00.000Z" },
  { id: "w3", nama: "Bapak Contoh Tiga", alamat: "Blok A No. 3", aktif: true, dibuatPada: "2026-01-01T00:00:00.000Z" },
];

const petugasSampah: IdentitasPetugas = { id: "sub-dani", namaPengguna: "dani", peran: "petugas_sampah" };

async function repoSiap() {
  const repo = new RepoIngatan(daftarWarga);
  for (const bulan of [1, 2, 3, 4]) {
    await siapkanKewajibanBulan(repo, 2026, bulan);
  }
  // w1 melunasi sampah Januari.
  await catatPembayaran(repo, petugasSampah, "w1#sampah#2026-01");
  // Kematian w2 bulan Februari dimaafkan.
  await repo.ubahStatusKewajiban("w2#kematian#2026-02", "dimaafkan");
  return repo;
}

describe("daftar tunggakan", () => {
  it("menghitung tunggakan per warga beserta jumlah bulannya sampai bulan berjalan", async () => {
    const repo = await repoSiap();
    const hasil = await daftarTunggakan(repo, 2026, 3);

    expect(hasil.periodeSampai).toBe("2026-03");
    expect(hasil.jumlahWarga).toBe(3);

    const w1 = hasil.daftar.find((b) => b.warga.id === "w1")!;
    expect(w1.sampah.jumlahBulan).toBe(2); // Feb + Mar; Jan sudah lunas
    expect(w1.sampah.periode).toEqual(["2026-02", "2026-03"]);
    expect(w1.kematian.jumlahBulan).toBe(3);
    expect(w1.totalBulan).toBe(5);
    expect(w1.totalRupiah).toBe(50000);

    const w2 = hasil.daftar.find((b) => b.warga.id === "w2")!;
    expect(w2.kematian.jumlahBulan).toBe(2); // Feb dimaafkan, tidak menunggak
    expect(w2.kematian.periode).toEqual(["2026-01", "2026-03"]);

    const w3 = hasil.daftar.find((b) => b.warga.id === "w3")!;
    expect(w3.totalBulan).toBe(6);
    expect(w3.totalRupiah).toBe(60000);

    expect(hasil.totalSampahRupiah).toBe(80000);
    expect(hasil.totalKematianRupiah).toBe(80000);
    expect(hasil.totalSemuaRupiah).toBe(160000);
  });

  it("tidak menghitung kewajiban bulan yang akan datang", async () => {
    const repo = await repoSiap();
    const hasil = await daftarTunggakan(repo, 2026, 3);
    for (const baris of hasil.daftar) {
      expect(baris.sampah.periode).not.toContain("2026-04");
      expect(baris.kematian.periode).not.toContain("2026-04");
    }
    // Dihitung sampai April, kewajiban April ikut menunggak.
    const april = await daftarTunggakan(repo, 2026, 4);
    expect(april.totalSemuaRupiah).toBe(160000 + 3 * 2 * 10000);
  });

  it("total tunggakan persis sama dengan jumlah kewajiban belum yang sudah jatuh tempo", async () => {
    const repo = await repoSiap();
    const semua = await repo.daftarSemuaKewajiban();
    const manual = semua
      .filter((k) => k.status === "belum" && k.periode <= "2026-03")
      .reduce((s, k) => s + k.jumlah, 0);
    const hasil = hitungTunggakan(semua, daftarWarga, 2026, 3);
    expect(hasil.totalSemuaRupiah).toBe(manual);
    expect(hasil.totalSemuaRupiah).toBeGreaterThan(0);
  });

  it("kewajiban lunas dan dimaafkan tidak pernah muncul sebagai tunggakan", async () => {
    const repo = await repoSiap();
    const hasil = await daftarTunggakan(repo, 2026, 3);
    const w1 = hasil.daftar.find((b) => b.warga.id === "w1")!;
    expect(w1.sampah.periode).not.toContain("2026-01"); // sudah lunas
    const w2 = hasil.daftar.find((b) => b.warga.id === "w2")!;
    expect(w2.kematian.periode).not.toContain("2026-02"); // dimaafkan
  });

  it("warga yang sudah membayar semua tidak muncul di daftar tunggakan", async () => {
    const repo = new RepoIngatan([daftarWarga[0]]);
    await siapkanKewajibanBulan(repo, 2026, 1);
    await catatPembayaran(repo, petugasSampah, "w1#sampah#2026-01");
    const petugasKematian: IdentitasPetugas = { id: "sub-eka", namaPengguna: "eka", peran: "petugas_kematian" };
    await catatPembayaran(repo, petugasKematian, "w1#kematian#2026-01");
    const hasil = await daftarTunggakan(repo, 2026, 1);
    expect(hasil.daftar).toEqual([]);
    expect(hasil.jumlahWarga).toBe(0);
    expect(hasil.totalSemuaRupiah).toBe(0);
  });
});
