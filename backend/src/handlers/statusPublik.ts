import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from "aws-lambda";
import { responsJson, tanganiGalat } from "../lib/http";
import { statusPublikWarga } from "../lib/kas";
import { repoDariLingkungan } from "../lib/repoDynamo";

/**
 * GET /publik/warga?tahun=2026&bulan=12 — status iuran bulan berjalan per
 * warga untuk papan publik (keputusan pemilik 5 Des 2026): nama warga dan
 * status lunas/belum/dimaafkan bulan ini untuk iuran sampah dan uang
 * kematian, TANPA nominal per orang. Rute ini SENGAJA tanpa penegak JWT
 * (diatur di template.yaml) dan hanya menyediakan GET: tidak ada jalan
 * apa pun untuk mengubah data dari sini.
 * Tanpa tahun/bulan, dipakai bulan berjalan saat ini.
 */
export const handler = async (
  event: APIGatewayProxyEventV2,
): Promise<APIGatewayProxyResultV2> => {
  try {
    const kini = new Date();
    const tahun = Number(event.queryStringParameters?.tahun) || kini.getFullYear();
    const bulan = Number(event.queryStringParameters?.bulan) || kini.getMonth() + 1;
    const hasil = await statusPublikWarga(repoDariLingkungan(), tahun, bulan);
    return responsJson(200, hasil);
  } catch (err) {
    return tanganiGalat(err);
  }
};
