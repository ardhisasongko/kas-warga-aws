import { describe, expect, it } from "vitest";
import type { APIGatewayProxyEventV2WithJWTAuthorizer } from "aws-lambda";
import { bacaKelompok, identitasDariEvent } from "../src/lib/auth";
import { siapkanKewajibanBulan } from "../src/lib/layanan";
import { catatPembayaran } from "../src/lib/pembayaran";
import { jenisUntukPeran, pastikanBolehJenis } from "../src/lib/peran";
import { RepoIngatan } from "../src/lib/repoIngatan";
import type { Warga } from "../src/lib/types";

const warga: Warga = {
  id: "w1",
  nama: "Bapak Contoh Satu",
  alamat: "Blok A No. 1",
  aktif: true,
  dibuatPada: "2026-01-01T00:00:00.000Z",
};

function eventDenganKlaim(klaim: Record<string, unknown>): APIGatewayProxyEventV2WithJWTAuthorizer {
  return {
    requestContext: { authorizer: { jwt: { claims: klaim } } },
  } as unknown as APIGatewayProxyEventV2WithJWTAuthorizer;
}

describe("penegakan peran petugas (403)", () => {
  it("memetakan peran ke jenis iurannya", () => {
    expect(jenisUntukPeran("petugas_sampah")).toBe("sampah");
    expect(jenisUntukPeran("petugas_kematian")).toBe("kematian");
  });

  it("mengizinkan jenis yang sesuai peran", () => {
    expect(() => pastikanBolehJenis("petugas_sampah", "sampah")).not.toThrow();
    expect(() => pastikanBolehJenis("petugas_kematian", "kematian")).not.toThrow();
  });

  it("menolak jenis milik petugas lain dengan 403", () => {
    expect(() => pastikanBolehJenis("petugas_sampah", "kematian")).toThrowError(
      expect.objectContaining({ statusCode: 403 }),
    );
    expect(() => pastikanBolehJenis("petugas_kematian", "sampah")).toThrowError(
      expect.objectContaining({ statusCode: 403 }),
    );
  });

  it("petugas sampah yang mencatat pembayaran uang kematian ditolak 403 dan tidak tersimpan", async () => {
    const repo = new RepoIngatan([warga]);
    await siapkanKewajibanBulan(repo, 2026, 1);
    await expect(
      catatPembayaran(
        repo,
        { id: "sub-dani", namaPengguna: "dani", peran: "petugas_sampah" },
        "w1#kematian#2026-01",
      ),
    ).rejects.toMatchObject({ statusCode: 403 });
    expect(repo.pembayaran).toHaveLength(0);
    expect((await repo.ambilKewajiban("w1#kematian#2026-01"))?.status).toBe("belum");
  });

  it("petugas kematian yang mencatat pembayaran iuran sampah ditolak 403", async () => {
    const repo = new RepoIngatan([warga]);
    await siapkanKewajibanBulan(repo, 2026, 1);
    await expect(
      catatPembayaran(
        repo,
        { id: "sub-eka", namaPengguna: "eka", peran: "petugas_kematian" },
        "w1#sampah#2026-01",
      ),
    ).rejects.toMatchObject({ statusCode: 403 });
  });
});

describe("identitas dari token Cognito (alur masuk)", () => {
  it("membaca kelompok dalam berbagai bentuk", () => {
    expect(bacaKelompok(["petugas_sampah"])).toEqual(["petugas_sampah"]);
    expect(bacaKelompok("[petugas_kematian]")).toEqual(["petugas_kematian"]);
    expect(bacaKelompok(undefined)).toEqual([]);
  });

  it("mengenali akun petugas sampah (Bapak Dani)", () => {
    const id = identitasDariEvent(
      eventDenganKlaim({ sub: "sub-dani", username: "dani", "cognito:groups": ["petugas_sampah"] }),
    );
    expect(id).toEqual({ id: "sub-dani", namaPengguna: "dani", peran: "petugas_sampah" });
  });

  it("mengenali akun petugas kematian (Ibu Eka)", () => {
    const id = identitasDariEvent(
      eventDenganKlaim({ sub: "sub-eka", username: "eka", "cognito:groups": "[petugas_kematian]" }),
    );
    expect(id.peran).toBe("petugas_kematian");
  });

  it("tanpa token yang sah ditolak 401 (halaman petugas tertutup)", () => {
    expect(() => identitasDariEvent({} as APIGatewayProxyEventV2WithJWTAuthorizer)).toThrowError(
      expect.objectContaining({ statusCode: 401 }),
    );
  });

  it("akun tanpa kelompok petugas ditolak 403", () => {
    expect(() =>
      identitasDariEvent(eventDenganKlaim({ sub: "sub-asing", username: "asing" })),
    ).toThrowError(expect.objectContaining({ statusCode: 403 }));
  });
});
