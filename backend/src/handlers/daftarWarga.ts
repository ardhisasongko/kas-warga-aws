import type { APIGatewayProxyEventV2WithJWTAuthorizer, APIGatewayProxyResultV2 } from "aws-lambda";
import { identitasDariEvent } from "../lib/auth";
import { responsJson, tanganiGalat } from "../lib/http";
import { daftarWargaDenganRingkasan } from "../lib/layanan";
import { repoDariLingkungan } from "../lib/repoDynamo";

/** GET /warga?q=kata — daftar warga + ringkasan status, dengan pencarian nama. */
export const handler = async (
  event: APIGatewayProxyEventV2WithJWTAuthorizer,
): Promise<APIGatewayProxyResultV2> => {
  try {
    identitasDariEvent(event); // halaman petugas: wajib masuk
    const kata = event.queryStringParameters?.q ?? "";
    const daftar = await daftarWargaDenganRingkasan(repoDariLingkungan(), kata);
    return responsJson(200, { warga: daftar, jumlah: daftar.length });
  } catch (err) {
    return tanganiGalat(err);
  }
};
