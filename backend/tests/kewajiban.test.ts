import { describe, expect, it } from "vitest";
import {
  buatKewajibanUntukWarga,
  idKewajiban,
  kunciPeriode,
  rencanakanKewajibanBaru,
} from "../src/lib/kewajiban";
import { siapkanKewajibanBulan } from "../src/lib/layanan";
import { RepoIngatan } from "../src/lib/repoIngatan";
import type { Warga } from "../src/lib/types";

const wargaAktif: Warga = {
  id: "w1",
  nama: "Bapak Contoh Satu",
  alamat: "Blok A No. 1",
  aktif: true,
  dibuatPada: "2026-01-01T00:00:00.000Z",
};
const wargaAktifLain: Warga = { ...wargaAktif, id: "w2", nama: "Ibu Contoh Dua" };
const wargaNonaktif: Warga = { ...wargaAktif, id: "w3", nama: "Bapak Pindah", aktif: false };

describe("pembangkitan kewajiban bulanan", () => {
  it("membuat dua kewajiban per warga aktif: sampah dan kematian, masing-masing Rp10.000", () => {
    const hasil = buatKewajibanUntukWarga(wargaAktif, 2026, 1);
    expect(hasil).toHaveLength(2);
    expect(hasil.map((k) => k.jenis).sort()).toEqual(["kematian", "sampah"]);
    for (const k of hasil) {
      expect(k.jumlah).toBe(10000);
      expect(k.status).toBe("belum");
      expect(k.periode).toBe("2026-01");
      expect(k.wargaId).toBe("w1");
    }
  });

  it("id kewajiban pasti, sehingga periode yang sama tidak terduplikasi", () => {
    expect(idKewajiban("w1", "sampah", 2026, 1)).toBe("w1#sampah#2026-01");
    expect(kunciPeriode(2026, 12)).toBe("2026-12");
  });

  it("hanya warga aktif yang dibuatkan kewajiban", () => {
    const rencana = rencanakanKewajibanBaru(
      [wargaAktif, wargaAktifLain, wargaNonaktif],
      new Set(),
      2026,
      2,
    );
    expect(rencana).toHaveLength(4);
    expect(rencana.every((k) => k.wargaId !== "w3")).toBe(true);
  });

  it("rencana kedua untuk bulan yang sama kosong (tidak ada duplikat)", () => {
    const pertama = rencanakanKewajibanBaru([wargaAktif], new Set(), 2026, 3);
    const kedua = rencanakanKewajibanBaru(
      [wargaAktif],
      new Set(pertama.map((k) => k.id)),
      2026,
      3,
    );
    expect(kedua).toHaveLength(0);
  });

  it("layanan siapkanKewajibanBulan menyimpan sekali lalu nol pada panggilan ulang", async () => {
    const repo = new RepoIngatan([wargaAktif, wargaAktifLain, wargaNonaktif]);
    const pertama = await siapkanKewajibanBulan(repo, 2026, 4);
    expect(pertama.dibuat).toBe(4);
    expect(pertama.periode).toBe("2026-04");
    const kedua = await siapkanKewajibanBulan(repo, 2026, 4);
    expect(kedua.dibuat).toBe(0);
    expect(await repo.daftarSemuaKewajiban()).toHaveLength(4);
  });
});
