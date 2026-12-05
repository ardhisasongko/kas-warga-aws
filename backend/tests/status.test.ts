import { describe, expect, it } from "vitest";
import {
  buatKewajibanUntukWarga,
  hitungStatusKewajiban,
  ringkasanPerWarga,
} from "../src/lib/kewajiban";
import { daftarWargaDenganRingkasan, rincianWarga, siapkanKewajibanBulan } from "../src/lib/layanan";
import { RepoIngatan } from "../src/lib/repoIngatan";
import { cariWarga } from "../src/lib/warga";
import type { Warga } from "../src/lib/types";

const daftarWarga: Warga[] = [
  { id: "w1", nama: "Bapak Contoh Satu", alamat: "Blok A No. 1", aktif: true, dibuatPada: "2026-01-01T00:00:00.000Z" },
  { id: "w2", nama: "Ibu Contoh Dua", alamat: "Blok B No. 2", aktif: true, dibuatPada: "2026-01-01T00:00:00.000Z" },
  { id: "w3", nama: "Bapak Contoh Tiga", alamat: "Blok A No. 3", aktif: true, dibuatPada: "2026-01-01T00:00:00.000Z" },
];

describe("perhitungan status per warga", () => {
  it("menghitung jumlah lunas, belum, dimaafkan, dan rupiahnya", () => {
    const dasar = [
      ...buatKewajibanUntukWarga(daftarWarga[0], 2026, 1),
      ...buatKewajibanUntukWarga(daftarWarga[0], 2026, 2),
    ];
    const campuran = dasar.map((k, i) =>
      i === 0 ? { ...k, status: "lunas" as const } : i === 1 ? { ...k, status: "dimaafkan" as const } : k,
    );
    const r = hitungStatusKewajiban(campuran);
    expect(r.total).toBe(4);
    expect(r.lunas).toBe(1);
    expect(r.dimaafkan).toBe(1);
    expect(r.belum).toBe(2);
    expect(r.totalBelumRupiah).toBe(20000);
    expect(r.totalLunasRupiah).toBe(10000);
  });

  it("ringkasan per jenis memisahkan sampah dan kematian", () => {
    const dasar = buatKewajibanUntukWarga(daftarWarga[0], 2026, 1).map((k) =>
      k.jenis === "sampah" ? { ...k, status: "lunas" as const } : k,
    );
    const r = ringkasanPerWarga(dasar);
    expect(r.sampah.lunas).toBe(1);
    expect(r.kematian.belum).toBe(1);
    expect(r.semua.total).toBe(2);
  });

  it("daftar warga menyertakan ringkasan yang benar sesudah kewajiban disiapkan", async () => {
    const repo = new RepoIngatan(daftarWarga);
    await siapkanKewajibanBulan(repo, 2026, 1);
    const daftar = await daftarWargaDenganRingkasan(repo, "");
    expect(daftar).toHaveLength(3);
    expect(daftar[0].ringkasan.semua.total).toBe(2);
    expect(daftar[0].ringkasan.semua.belum).toBe(2);
  });

  it("rincian warga terurut per periode dan 404 untuk warga yang tidak ada", async () => {
    const repo = new RepoIngatan(daftarWarga);
    await siapkanKewajibanBulan(repo, 2026, 2);
    await siapkanKewajibanBulan(repo, 2026, 1);
    const rincian = await rincianWarga(repo, "w1");
    expect(rincian.kewajiban.map((k) => k.periode)).toEqual([
      "2026-01",
      "2026-01",
      "2026-02",
      "2026-02",
    ]);
    await expect(rincianWarga(repo, "tidak-ada")).rejects.toMatchObject({ statusCode: 404 });
  });
});

describe("pencarian nama warga", () => {
  it("menemukan berdasarkan sebagian nama, tidak peka huruf besar-kecil", () => {
    expect(cariWarga(daftarWarga, "contoh dua").map((w) => w.id)).toEqual(["w2"]);
    expect(cariWarga(daftarWarga, "CONTOH")).toHaveLength(3);
  });

  it("menemukan berdasarkan alamat blok", () => {
    expect(cariWarga(daftarWarga, "blok a").map((w) => w.id)).toEqual(["w1", "w3"]);
  });

  it("kata kosong mengembalikan semua warga terurut nama", () => {
    const hasil = cariWarga(daftarWarga, "  ");
    expect(hasil.map((w) => w.id)).toEqual(["w1", "w3", "w2"]);
  });

  it("nama yang tidak ada menghasilkan daftar kosong", () => {
    expect(cariWarga(daftarWarga, "tidak dikenal")).toEqual([]);
  });
});
