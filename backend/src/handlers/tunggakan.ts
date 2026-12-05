import type { APIGatewayProxyEventV2WithJWTAuthorizer, APIGatewayProxyResultV2 } from "aws-lambda";
import { identitasDariEvent } from "../lib/auth";
import { responsJson, tanganiGalat } from "../lib/http";
import { daftarTunggakan } from "../lib/kas";
import { repoDariLingkungan } from "../lib/repoDynamo";

/**
 * GET /tunggakan?tahun=2026&bulan=4 — daftar tunggakan yang dihitung dari
 * kewajiban terbuka (belum dibayar) sampai bulan berjalan.
 * Tanpa tahun/bulan, dipakai bulan berjalan saat ini.
 */
export const handler = async (
  event: APIGatewayProxyEventV2WithJWTAuthorizer,
): Promise<APIGatewayProxyResultV2> => {
  try {
    identitasDariEvent(event); // halaman petugas: wajib masuk
    const kini = new Date();
    const tahun = Number(event.queryStringParameters?.tahun) || kini.getFullYear();
    const bulan = Number(event.queryStringParameters?.bulan) || kini.getMonth() + 1;
    const hasil = await daftarTunggakan(repoDariLingkungan(), tahun, bulan);
    return responsJson(200, hasil);
  } catch (err) {
    return tanganiGalat(err);
  }
};
