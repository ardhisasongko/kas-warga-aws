import type { APIGatewayProxyEventV2WithJWTAuthorizer } from "aws-lambda";
import { belumMasuk, dilarang } from "./errors";
import type { IdentitasPetugas, PeranPetugas } from "./types";

const SEMUA_PERAN: PeranPetugas[] = ["petugas_sampah", "petugas_kematian"];

/** Kelompok Cognito bisa tiba sebagai array atau teks seperti "[petugas_sampah]". */
export function bacaKelompok(nilai: unknown): string[] {
  if (Array.isArray(nilai)) return nilai.map(String);
  if (typeof nilai === "string") {
    return nilai.replace(/[[\]]/g, "").split(",").map((s) => s.trim()).filter(Boolean);
  }
  return [];
}

/**
 * Baca identitas petugas dari klaim token Cognito yang sudah diperiksa
 * API Gateway (JWT authorizer). Tanpa token yang sah: 401.
 * Tanpa kelompok peran petugas: 403.
 */
export function identitasDariEvent(event: APIGatewayProxyEventV2WithJWTAuthorizer): IdentitasPetugas {
  const klaim = event.requestContext?.authorizer?.jwt?.claims;
  if (!klaim || typeof klaim.sub !== "string") {
    throw belumMasuk();
  }
  const kelompok = bacaKelompok(klaim["cognito:groups"]);
  const peran = SEMUA_PERAN.find((p) => kelompok.includes(p));
  if (!peran) {
    throw dilarang("Akun ini bukan akun petugas Kas Warga.");
  }
  return {
    id: klaim.sub,
    namaPengguna: typeof klaim.username === "string" ? klaim.username : "",
    peran,
  };
}
