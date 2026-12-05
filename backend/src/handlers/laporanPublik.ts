import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from "aws-lambda";
import { responsJson, tanganiGalat } from "../lib/http";
import { laporanPublik } from "../lib/kas";
import { repoDariLingkungan } from "../lib/repoDynamo";

/**
 * GET /publik/laporan — laporan kas gabungan untuk papan publik warga.
 * Rute ini SENGAJA tanpa penegak JWT (diatur di template.yaml) dan hanya
 * menyediakan GET: tidak ada jalan apa pun untuk mengubah data dari sini.
 */
export const handler = async (
  _event: APIGatewayProxyEventV2,
): Promise<APIGatewayProxyResultV2> => {
  try {
    const laporan = await laporanPublik(repoDariLingkungan());
    return responsJson(200, laporan);
  } catch (err) {
    return tanganiGalat(err);
  }
};
