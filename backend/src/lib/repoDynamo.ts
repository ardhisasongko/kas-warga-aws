import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
  BatchWriteCommand,
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  QueryCommand,
  ScanCommand,
  UpdateCommand,
} from "@aws-sdk/lib-dynamodb";
import type { KasRepo } from "./repo";
import type {
  Kewajiban,
  Pembayaran,
  Pengeluaran,
  Santunan,
  StatusKewajiban,
  Warga,
} from "./types";

const TABEL_WARGA = process.env.TABEL_WARGA ?? "";
const TABEL_KEWAJIBAN = process.env.TABEL_KEWAJIBAN ?? "";
const TABEL_PEMBAYARAN = process.env.TABEL_PEMBAYARAN ?? "";
const TABEL_PENGELUARAN = process.env.TABEL_PENGELUARAN ?? "";
const TABEL_SANTUNAN = process.env.TABEL_SANTUNAN ?? "";
/** Indeks sekunder pada tabel kewajiban: kunci partisi wargaId, kunci urut periode. */
const INDEKS_WARGA = "IndeksWargaKewajiban";

let klien: DynamoDBDocumentClient | undefined;
function doc(): DynamoDBDocumentClient {
  if (!klien) {
    klien = DynamoDBDocumentClient.from(new DynamoDBClient({}));
  }
  return klien;
}

/** Pindai seluruh isi tabel dengan paginasi sampai habis. */
async function pindaiSemua<T>(tabel: string): Promise<T[]> {
  const semua: T[] = [];
  let kunciAwal: Record<string, unknown> | undefined;
  do {
    const hasil = await doc().send(
      new ScanCommand({ TableName: tabel, ExclusiveStartKey: kunciAwal }),
    );
    semua.push(...((hasil.Items ?? []) as T[]));
    kunciAwal = hasil.LastEvaluatedKey;
  } while (kunciAwal);
  return semua;
}

/** Implementasi penyimpanan DynamoDB untuk Lambda. */
export class RepoDynamo implements KasRepo {
  async daftarWarga(): Promise<Warga[]> {
    const hasil = await doc().send(new ScanCommand({ TableName: TABEL_WARGA }));
    return (hasil.Items ?? []) as Warga[];
  }

  async ambilWarga(id: string): Promise<Warga | null> {
    const hasil = await doc().send(
      new GetCommand({ TableName: TABEL_WARGA, Key: { id } }),
    );
    return (hasil.Item as Warga) ?? null;
  }

  async daftarKewajibanWarga(wargaId: string): Promise<Kewajiban[]> {
    const hasil = await doc().send(
      new QueryCommand({
        TableName: TABEL_KEWAJIBAN,
        IndexName: INDEKS_WARGA,
        KeyConditionExpression: "wargaId = :w",
        ExpressionAttributeValues: { ":w": wargaId },
      }),
    );
    return (hasil.Items ?? []) as Kewajiban[];
  }

  async daftarSemuaKewajiban(): Promise<Kewajiban[]> {
    const semua: Kewajiban[] = [];
    let kunciAwal: Record<string, unknown> | undefined;
    do {
      const hasil = await doc().send(
        new ScanCommand({ TableName: TABEL_KEWAJIBAN, ExclusiveStartKey: kunciAwal }),
      );
      semua.push(...((hasil.Items ?? []) as Kewajiban[]));
      kunciAwal = hasil.LastEvaluatedKey;
    } while (kunciAwal);
    return semua;
  }

  async ambilKewajiban(id: string): Promise<Kewajiban | null> {
    const hasil = await doc().send(
      new GetCommand({ TableName: TABEL_KEWAJIBAN, Key: { id } }),
    );
    return (hasil.Item as Kewajiban) ?? null;
  }

  async tambahKewajibanBaru(items: Kewajiban[]): Promise<void> {
    // BatchWrite maksimal 25 butir per panggilan; kondisi "belum ada" dijaga
    // oleh pemanggil lewat id deterministik dan daftar id yang sudah ada.
    for (let i = 0; i < items.length; i += 25) {
      const potongan = items.slice(i, i + 25);
      await doc().send(
        new BatchWriteCommand({
          RequestItems: {
            [TABEL_KEWAJIBAN]: potongan.map((item) => ({
              PutRequest: { Item: item },
            })),
          },
        }),
      );
    }
  }

  async daftarPembayaran(): Promise<Pembayaran[]> {
    return pindaiSemua<Pembayaran>(TABEL_PEMBAYARAN);
  }

  async simpanPembayaran(pembayaran: Pembayaran): Promise<void> {
    await doc().send(
      new PutCommand({ TableName: TABEL_PEMBAYARAN, Item: pembayaran }),
    );
  }

  async ubahStatusKewajiban(id: string, status: StatusKewajiban): Promise<void> {
    await doc().send(
      new UpdateCommand({
        TableName: TABEL_KEWAJIBAN,
        Key: { id },
        UpdateExpression: "SET #st = :st",
        ConditionExpression: "#st = :belum",
        ExpressionAttributeNames: { "#st": "status" },
        ExpressionAttributeValues: { ":st": status, ":belum": "belum" },
      }),
    );
  }

  async daftarPengeluaran(): Promise<Pengeluaran[]> {
    return pindaiSemua<Pengeluaran>(TABEL_PENGELUARAN);
  }

  async simpanPengeluaran(pengeluaran: Pengeluaran): Promise<void> {
    await doc().send(
      new PutCommand({ TableName: TABEL_PENGELUARAN, Item: pengeluaran }),
    );
  }

  async daftarSantunan(): Promise<Santunan[]> {
    return pindaiSemua<Santunan>(TABEL_SANTUNAN);
  }

  async simpanSantunan(santunan: Santunan): Promise<void> {
    await doc().send(
      new PutCommand({ TableName: TABEL_SANTUNAN, Item: santunan }),
    );
  }
}

export function repoDariLingkungan(): KasRepo {
  return new RepoDynamo();
}
