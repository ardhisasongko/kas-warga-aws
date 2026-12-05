import type { APIGatewayProxyEventV2WithJWTAuthorizer, APIGatewayProxyResultV2 } from "aws-lambda";
import { identitasDariEvent } from "../lib/auth";
import { permintaanSalah } from "../lib/errors";
import { responsJson, tanganiGalat } from "../lib/http";
import { rincianWarga } from "../lib/layanan";
import { repoDariLingkungan } from "../lib/repoDynamo";

/** GET /warga/{id}/kewajiban — rincian kewajiban per bulan milik satu warga. */
export const handler = async (
  event: APIGatewayProxyEventV2WithJWTAuthorizer,
): Promise<APIGatewayProxyResultV2> => {
  try {
    identitasDariEvent(event);
    const wargaId = event.pathParameters?.id;
    if (!wargaId) throw permintaanSalah("Id warga tidak ada pada alamat.");
    const rincian = await rincianWarga(repoDariLingkungan(), wargaId);
    return responsJson(200, rincian);
  } catch (err) {
    return tanganiGalat(err);
  }
};
