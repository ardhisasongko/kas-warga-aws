import type { APIGatewayProxyResultV2 } from "aws-lambda";
import { HttpError } from "./errors";

export function responsJson(statusCode: number, data: unknown): APIGatewayProxyResultV2 {
  return {
    statusCode,
    headers: { "content-type": "application/json; charset=utf-8" },
    body: JSON.stringify(data),
  };
}

/** Bungkus handler supaya HttpError menjadi respons JSON yang rapi. */
export function tanganiGalat(err: unknown): APIGatewayProxyResultV2 {
  if (err instanceof HttpError) {
    return responsJson(err.statusCode, { pesan: err.message });
  }
  console.error("Galat tak terduga:", err);
  return responsJson(500, { pesan: "Terjadi kesalahan di server. Coba lagi sebentar." });
}

export function bacaBodyJson<T>(body: string | null | undefined): T {
  if (!body) throw new HttpError(400, "Isi permintaan kosong.");
  try {
    return JSON.parse(body) as T;
  } catch {
    throw new HttpError(400, "Isi permintaan bukan JSON yang sah.");
  }
}
