import type { APIGatewayProxyEventV2WithJWTAuthorizer, APIGatewayProxyResultV2 } from "aws-lambda";
import { identitasDariEvent } from "../lib/auth";
import { permintaanSalah } from "../lib/errors";
import { bacaBodyJson, responsJson, tanganiGalat } from "../lib/http";
import { catatSantunan } from "../lib/kas";
import { repoDariLingkungan } from "../lib/repoDynamo";

interface BodySantunan {
  wargaId?: string;
  namaMeninggal?: string;
  tanggalDiberikan?: string;
}

/**
 * POST /santunan { wargaId, namaMeninggal, tanggalDiberikan? } — catat
 * santunan kematian Rp1.000.000 dari kas kematian. Hanya petugas kematian
 * yang boleh mencatatnya (403 ditegakkan di layanan catatSantunan).
 */
export const handler = async (
  event: APIGatewayProxyEventV2WithJWTAuthorizer,
): Promise<APIGatewayProxyResultV2> => {
  try {
    const petugas = identitasDariEvent(event);
    const body = bacaBodyJson<BodySantunan>(event.body);
    if (!body.wargaId) {
      throw permintaanSalah("wargaId wajib diisi.");
    }
    const santunan = await catatSantunan(repoDariLingkungan(), petugas, {
      wargaId: body.wargaId,
      namaMeninggal: body.namaMeninggal ?? "",
      tanggalDiberikan: body.tanggalDiberikan,
    });
    return responsJson(201, {
      santunan,
      pesan: "Santunan tercatat. Saldo kas kematian sudah terhitung ulang.",
    });
  } catch (err) {
    return tanganiGalat(err);
  }
};
