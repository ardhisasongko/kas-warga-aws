import type { APIGatewayProxyEventV2WithJWTAuthorizer, APIGatewayProxyResultV2 } from "aws-lambda";
import { identitasDariEvent } from "../lib/auth";
import { responsJson, tanganiGalat } from "../lib/http";
import { ringkasanKas } from "../lib/kas";
import { repoDariLingkungan } from "../lib/repoDynamo";

/**
 * GET /kas/saldo — ringkasan kas: saldo per jenis iuran yang dihitung
 * langsung dari catatan pembayaran, pengeluaran, dan santunan,
 * beserta daftar catatan keluar terbaru untuk halaman kas petugas.
 */
export const handler = async (
  event: APIGatewayProxyEventV2WithJWTAuthorizer,
): Promise<APIGatewayProxyResultV2> => {
  try {
    identitasDariEvent(event); // halaman petugas: wajib masuk
    const ringkasan = await ringkasanKas(repoDariLingkungan());
    return responsJson(200, ringkasan);
  } catch (err) {
    return tanganiGalat(err);
  }
};
