import type { APIGatewayProxyEventV2WithJWTAuthorizer, APIGatewayProxyResultV2 } from "aws-lambda";
import { identitasDariEvent } from "../lib/auth";
import { permintaanSalah } from "../lib/errors";
import { bacaBodyJson, responsJson, tanganiGalat } from "../lib/http";
import { siapkanKewajibanBulan } from "../lib/layanan";
import { repoDariLingkungan } from "../lib/repoDynamo";

interface BodySiapkan {
  tahun?: number;
  bulan?: number;
}

/**
 * POST /kewajiban/siapkan { tahun, bulan } — buat kewajiban satu bulan untuk
 * semua warga aktif (kedua jenis iuran). Aman dijalankan berulang: bulan yang
 * sudah disiapkan tidak dibuat dua kali.
 */
export const handler = async (
  event: APIGatewayProxyEventV2WithJWTAuthorizer,
): Promise<APIGatewayProxyResultV2> => {
  try {
    identitasDariEvent(event);
    const body = bacaBodyJson<BodySiapkan>(event.body);
    const sekarang = new Date();
    const tahun = body.tahun ?? sekarang.getFullYear();
    const bulan = body.bulan ?? sekarang.getMonth() + 1;
    if (!Number.isInteger(tahun) || tahun < 2020 || tahun > 2100) {
      throw permintaanSalah("Tahun tidak sah.");
    }
    if (!Number.isInteger(bulan) || bulan < 1 || bulan > 12) {
      throw permintaanSalah("Bulan harus antara 1 sampai 12.");
    }
    const hasil = await siapkanKewajibanBulan(repoDariLingkungan(), tahun, bulan);
    return responsJson(201, {
      ...hasil,
      pesan:
        hasil.dibuat > 0
          ? `Kewajiban periode ${hasil.periode} dibuat untuk warga aktif.`
          : `Kewajiban periode ${hasil.periode} sudah lengkap, tidak ada yang dibuat lagi.`,
    });
  } catch (err) {
    return tanganiGalat(err);
  }
};
