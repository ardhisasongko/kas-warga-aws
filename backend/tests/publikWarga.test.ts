import { describe, expect, it } from "vitest";
import { hitungStatusPublikWarga, statusPublikWarga } from "../src/lib/kas";
import { siapkanKewajibanBulan } from "../src/lib/layanan";
import { catatPembayaran } from "../src/lib/pembayaran";
import { RepoIngatan } from "../src/lib/repoIngatan";
import type { IdentitasPetugas, Warga } from "../src/lib/types";

const daftarWarga: Warga[] = [
  { id: "w1", nama: "Bapak Contoh Satu", alamat: "Blok A No. 1", aktif: true, dibuatPada: "2026-01-01T00:00:00.000Z" },
  { id: "w2", nama: "Ibu Contoh Dua", alamat: "Blok B No. 2", aktif: true, dibuatPada: "2026-01-01T00:00:00.000Z" },
  { id: "w3", nama: "Bapak Contoh Tiga", alamat: "Blok C No. 3", aktif: true, dibuatPada: "2026-01-01T00:00:00.000Z" },
  { id: "w4", nama: "Ibu Contoh Empat", alamat: "Blok D No. 4", aktif: true, dibuatPada: "2026-01-01T00:00:00.000Z" },
  { id: "w5", nama: "Bapak Pindah Lima", alamat: "Blok E No. 5", aktif: false, dibuatPada: "2026-01-01T00:00:00.000Z" },
];

const petugasSampah: IdentitasPetugas = { id: "sub-dani", namaPengguna: "dani", peran: "petugas_sampah" };
const petugasKematian: IdentitasPetugas = { id: "sub-eka", namaPengguna: "eka", peran: "petugas_kematian" };

/**
 * Data contoh: kewajiban Nov dan Des 2026 disiapkan.
 * - w1: sampah Des lunas; kematian Nov lunas tetapi Des belum.
 * - w2: kematian Des lunas; sampah Des belum.
 * - w3: sampah Des dimaafkan; kematian Des belum.
 * - w4: tidak membayar apa pun.
 * - w5: warga tidak aktif (tidak dibuatkan kewajiban, tidak ditampilkan).
 */
async function repoSiap() {
  const repo = new RepoIngatan(daftarWarga);
  await siapkanKewajibanBulan(repo, 2026, 11);
  await siapkanKewajibanBulan(repo, 2026, 12);
  await catatPembayaran(repo, petugasSampah, "w1#sampah#2026-12");
  await catatPembayaran(repo, petugasKematian, "w1#kematian#2026-11");
  await catatPembayaran(repo, petugasKematian, "w2#kematian#2026-12");
  await repo.ubahStatusKewajiban("w3#sampah#2026-12", "dimaafkan");
  return repo;
}

function kumpulkanKunci(nilai: unknown, kunci: string[]): void {
  if (Array.isArray(nilai)) {
    for (const isi of nilai) kumpulkanKunci(isi, kunci);
  } else if (nilai !== null && typeof nilai === "object") {
    for (const [k, v] of Object.entries(nilai)) {
      kunci.push(k);
      kumpulkanKunci(v, kunci);
    }
  }
}

describe("status publik warga bulan berjalan", () => {
  it("mengembalikan status lunas/belum/dimaafkan per warga yang benar untuk bulan berjalan", async () => {
    const repo = await repoSiap();
    const hasil = await statusPublikWarga(repo, 2026, 12);

    expect(hasil.periode).toBe("2026-12");
    expect(hasil.tahun).toBe(2026);
    expect(hasil.bulan).toBe(12);
    expect(hasil.daftar).toEqual([
      { nama: "Bapak Contoh Satu", sampah: "lunas", kematian: "belum" },
      { nama: "Bapak Contoh Tiga", sampah: "dimaafkan", kematian: "belum" },
      { nama: "Ibu Contoh Dua", sampah: "belum", kematian: "lunas" },
      { nama: "Ibu Contoh Empat", sampah: "belum", kematian: "belum" },
    ]);
  });

  it("memakai bulan yang diminta, bukan bulan lain (kematian w1 lunas di Nov, belum di Des)", async () => {
    const repo = await repoSiap();
    const november = await statusPublikWarga(repo, 2026, 11);
    const w1Nov = november.daftar.find((b) => b.nama === "Bapak Contoh Satu");
    expect(w1Nov).toEqual({ nama: "Bapak Contoh Satu", sampah: "belum", kematian: "lunas" });

    const desember = await statusPublikWarga(repo, 2026, 12);
    const w1Des = desember.daftar.find((b) => b.nama === "Bapak Contoh Satu");
    expect(w1Des?.kematian).toBe("belum");
  });

  it("tidak memuat nominal per orang dalam bentuk apa pun", async () => {
    const repo = await repoSiap();
    const hasil = await statusPublikWarga(repo, 2026, 12);

    // Tidak ada angka tarif/jumlah yang bocor ke teks respons.
    const teks = JSON.stringify(hasil);
    expect(teks).not.toContain("10000");
    expect(teks).not.toContain("1000000");

    // Tidak ada kunci bernama uang di bagian mana pun dari respons.
    const kunci: string[] = [];
    kumpulkanKunci(hasil, kunci);
    for (const k of kunci) {
      expect(k.toLowerCase()).not.toMatch(/jumlah|rupiah|nominal|tarif|harga|saldo|masuk|keluar/);
    }

    // Baris per warga HANYA berisi nama dan dua status, semuanya teks.
    for (const baris of hasil.daftar) {
      expect(Object.keys(baris).sort()).toEqual(["kematian", "nama", "sampah"]);
      expect(Object.values(baris).every((v) => typeof v === "string")).toBe(true);
      expect(["lunas", "belum", "dimaafkan"]).toContain(baris.sampah);
      expect(["lunas", "belum", "dimaafkan"]).toContain(baris.kematian);
    }
  });

  it("tidak memuat data petugas: tidak ada alamat, telepon, atau id warga", async () => {
    const repo = await repoSiap();
    const hasil = await statusPublikWarga(repo, 2026, 12);
    const teks = JSON.stringify(hasil);
    expect(teks).not.toContain("Blok");
    expect(teks).not.toContain("w1");
    const kunci: string[] = [];
    kumpulkanKunci(hasil, kunci);
    for (const k of kunci) {
      expect(k.toLowerCase()).not.toMatch(/alamat|telepon|id|dibuatpada/);
    }
  });

  it("warga tidak aktif tidak ditampilkan dan daftar terurut menurut nama", async () => {
    const repo = await repoSiap();
    const hasil = await statusPublikWarga(repo, 2026, 12);
    const nama = hasil.daftar.map((b) => b.nama);
    expect(nama).not.toContain("Bapak Pindah Lima");
    expect(nama).toEqual([...nama].sort((a, b) => a.localeCompare(b, "id")));
  });

  it("warga tanpa catatan kewajiban bulan itu berstatus belum (fungsi murni)", () => {
    const hasil = hitungStatusPublikWarga([], daftarWarga, 2027, 1);
    expect(hasil.periode).toBe("2027-01");
    expect(hasil.daftar).toHaveLength(4);
    for (const baris of hasil.daftar) {
      expect(baris.sampah).toBe("belum");
      expect(baris.kematian).toBe("belum");
    }
  });

  it("membaca status publik tidak mengubah data apa pun", async () => {
    const repo = await repoSiap();
    const potret = async () =>
      JSON.stringify({
        warga: await repo.daftarWarga(),
        kewajiban: await repo.daftarSemuaKewajiban(),
        pembayaran: await repo.daftarPembayaran(),
      });

    const sebelum = await potret();
    const pertama = await statusPublikWarga(repo, 2026, 12);
    const kedua = await statusPublikWarga(repo, 2026, 12);
    const sesudah = await potret();

    expect(sesudah).toBe(sebelum);
    expect(kedua).toEqual(pertama);
  });
});
