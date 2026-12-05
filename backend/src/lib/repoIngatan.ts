import type { KasRepo } from "./repo";
import type {
  Kewajiban,
  Pembayaran,
  Pengeluaran,
  Santunan,
  StatusKewajiban,
  Warga,
} from "./types";

/** Penyimpanan di ingatan, dipakai untuk tes unit dan uji lokal. */
export class RepoIngatan implements KasRepo {
  readonly warga = new Map<string, Warga>();
  readonly kewajiban = new Map<string, Kewajiban>();
  readonly pembayaran: Pembayaran[] = [];
  readonly pengeluaran: Pengeluaran[] = [];
  readonly santunan: Santunan[] = [];

  constructor(warga: Warga[] = [], kewajiban: Kewajiban[] = []) {
    for (const w of warga) this.warga.set(w.id, { ...w });
    for (const k of kewajiban) this.kewajiban.set(k.id, { ...k });
  }

  async daftarWarga(): Promise<Warga[]> {
    return [...this.warga.values()].map((w) => ({ ...w }));
  }

  async ambilWarga(id: string): Promise<Warga | null> {
    const w = this.warga.get(id);
    return w ? { ...w } : null;
  }

  async daftarKewajibanWarga(wargaId: string): Promise<Kewajiban[]> {
    return [...this.kewajiban.values()]
      .filter((k) => k.wargaId === wargaId)
      .map((k) => ({ ...k }));
  }

  async daftarSemuaKewajiban(): Promise<Kewajiban[]> {
    return [...this.kewajiban.values()].map((k) => ({ ...k }));
  }

  async ambilKewajiban(id: string): Promise<Kewajiban | null> {
    const k = this.kewajiban.get(id);
    return k ? { ...k } : null;
  }

  async tambahKewajibanBaru(items: Kewajiban[]): Promise<void> {
    for (const k of items) {
      if (!this.kewajiban.has(k.id)) this.kewajiban.set(k.id, { ...k });
    }
  }

  async daftarPembayaran(): Promise<Pembayaran[]> {
    return this.pembayaran.map((p) => ({ ...p }));
  }

  async simpanPembayaran(pembayaran: Pembayaran): Promise<void> {
    this.pembayaran.push({ ...pembayaran });
  }

  async ubahStatusKewajiban(id: string, status: StatusKewajiban): Promise<void> {
    const k = this.kewajiban.get(id);
    if (k) this.kewajiban.set(id, { ...k, status });
  }

  async daftarPengeluaran(): Promise<Pengeluaran[]> {
    return this.pengeluaran.map((p) => ({ ...p }));
  }

  async simpanPengeluaran(pengeluaran: Pengeluaran): Promise<void> {
    this.pengeluaran.push({ ...pengeluaran });
  }

  async daftarSantunan(): Promise<Santunan[]> {
    return this.santunan.map((s) => ({ ...s }));
  }

  async simpanSantunan(santunan: Santunan): Promise<void> {
    this.santunan.push({ ...santunan });
  }
}
