import type { APIGatewayProxyEventV2WithJWTAuthorizer, APIGatewayProxyResultV2 } from "aws-lambda";
import { identitasDariEvent } from "../lib/auth";
import { permintaanSalah } from "../lib/errors";
import { bacaBodyJson, responsJson, tanganiGalat } from "../lib/http";
import { catatPembayaran } from "../lib/pembayaran";
import { repoDariLingkungan } from "../lib/repoDynamo";

interface BodyBayar {
  kewajibanId?: string;
  tanggalBayar?: string;
}

/**
 * POST /pembayaran { kewajibanId } — catat pembayaran dan ubah status
 * kewajiban menjadi lunas saat itu juga. Peran petugas ditegakkan di dalam
 * layanan catatPembayaran (403 bila jenis iuran bukan tanggung jawabnya).
 */
export const handler = async (
  event: APIGatewayProxyEventV2WithJWTAuthorizer,
): Promise<APIGatewayProxyResultV2> => {
  try {
    const petugas = identitasDariEvent(event);
    const body = bacaBodyJson<BodyBayar>(event.body);
    if (!body.kewajibanId) {
      throw permintaanSalah("kewajibanId wajib diisi.");
    }
    const hasil = await catatPembayaran(
      repoDariLingkungan(),
      petugas,
      body.kewajibanId,
      body.tanggalBayar,
    );
    return responsJson(201, {
      pembayaran: hasil.pembayaran,
      kewajiban: hasil.kewajiban,
      pesan: "Pembayaran tercatat. Kewajiban ini sekarang lunas.",
    });
  } catch (err) {
    return tanganiGalat(err);
  }
};
