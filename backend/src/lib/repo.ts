import type {
  Kewajiban,
  Pembayaran,
  Pengeluaran,
  Santunan,
  StatusKewajiban,
  Warga,
} from "./types";

/**
 * Antarmuka penyimpanan. Logika bisnis hanya bergantung pada antarmuka ini,
 * sehingga bisa diuji dengan penyimpanan ingatan dan dipakai dengan DynamoDB.
 */
export interface KasRepo {
  daftarWarga(): Promise<Warga[]>;
  ambilWarga(id: string): Promise<Warga | null>;
  daftarKewajibanWarga(wargaId: string): Promise<Kewajiban[]>;
  daftarSemuaKewajiban(): Promise<Kewajiban[]>;
  ambilKewajiban(id: string): Promise<Kewajiban | null>;
  tambahKewajibanBaru(items: Kewajiban[]): Promise<void>;
  daftarPembayaran(): Promise<Pembayaran[]>;
  simpanPembayaran(pembayaran: Pembayaran): Promise<void>;
  ubahStatusKewajiban(id: string, status: StatusKewajiban): Promise<void>;
  daftarPengeluaran(): Promise<Pengeluaran[]>;
  simpanPengeluaran(pengeluaran: Pengeluaran): Promise<void>;
  daftarSantunan(): Promise<Santunan[]>;
  simpanSantunan(santunan: Santunan): Promise<void>;
}
