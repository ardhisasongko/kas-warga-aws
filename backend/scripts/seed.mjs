// Skrip isi data CONTOH ke tabel warga DynamoDB (untuk uji coba sesudah deploy).
// Data ini bukan data warga asli — data asli masuk lewat migrasi Fase 4.
//
// Cara pakai (dari folder backend, sesudah `sam deploy`):
//   TABEL_WARGA=<nama tabel dari Outputs> node scripts/seed.mjs
//
// Kredensial AWS dibaca dari AWS CLI yang sudah masuk (aws configure).

import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, PutCommand } from "@aws-sdk/lib-dynamodb";

const tabel = process.env.TABEL_WARGA;
if (!tabel) {
  console.error("TABEL_WARGA belum diisi. Lihat Outputs tumpukan SAM untuk nama tabel warga.");
  process.exit(1);
}

const doc = DynamoDBDocumentClient.from(new DynamoDBClient({}));
const sekarang = new Date().toISOString();

const contohWarga = [
  { id: "contoh-001", nama: "Bapak Contoh Satu", alamat: "Blok A No. 1" },
  { id: "contoh-002", nama: "Ibu Contoh Dua", alamat: "Blok A No. 2" },
  { id: "contoh-003", nama: "Bapak Contoh Tiga", alamat: "Blok B No. 3" },
  { id: "contoh-004", nama: "Ibu Contoh Empat", alamat: "Blok B No. 4" },
  { id: "contoh-005", nama: "Bapak Contoh Lima", alamat: "Blok C No. 5" },
];

for (const warga of contohWarga) {
  await doc.send(
    new PutCommand({
      TableName: tabel,
      Item: { ...warga, aktif: true, dibuatPada: sekarang },
    }),
  );
  console.log("Ditambahkan:", warga.nama);
}
console.log("Selesai. Lima warga contoh terisi.");
