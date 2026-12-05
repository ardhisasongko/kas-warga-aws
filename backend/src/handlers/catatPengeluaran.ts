import type { APIGatewayProxyEventV2WithJWTAuthorizer, APIGatewayProxyResultV2 } from "aws-lambda";
import { identitasDariEvent } from "../lib/auth";
import { permintaanSalah } from "../lib/errors";
import { bacaBodyJson, responsJson, tanganiGalat } from "../lib/http";
import { catatPengeluaran } from "../lib/kas";
import { repoDariLingkungan } from "../lib/repoDynamo";
import type { JenisIuran } from "../lib/types";

interface BodyPengeluaran {
  jenisKas?: string;
  keperluan?: string;
  jumlah?: number;
  tanggal?: string;
}

/**
 * POST /pengeluaran { jenisKas, keperluan, jumlah, tanggal? } — catat
 * pengeluaran kas. Peran petugas ditegakkan di layanan catatPengeluaran
 * (403 bila jenis kas bukan tanggung jawabnya).
 */
export const handler = async (
  event: APIGatewayProxyEventV2WithJWTAuthorizer,
): Promise<APIGatewayProxyResultV2> => {
  try {
    const petugas = identitasDariEvent(event);
    const body = bacaBodyJson<BodyPengeluaran>(event.body);
    if (body.jenisKas !== "sampah" && body.jenisKas !== "kematian") {
      throw permintaanSalah("jenisKas harus diisi sampah atau kematian.");
    }
    const pengeluaran = await catatPengeluaran(repoDariLingkungan(), petugas, {
      jenisKas: body.jenisKas as JenisIuran,
      keperluan: body.keperluan ?? "",
      jumlah: Number(body.jumlah),
      tanggal: body.tanggal,
    });
    return responsJson(201, {
      pengeluaran,
      pesan: "Pengeluaran tercatat. Saldo kas sudah terhitung ulang.",
    });
  } catch (err) {
    return tanganiGalat(err);
  }
};
