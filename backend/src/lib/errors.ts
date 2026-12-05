/** Kesalahan yang membawa kode status HTTP, diterjemahkan handler menjadi respons. */
export class HttpError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string,
  ) {
    super(message);
    this.name = "HttpError";
  }
}

export const tidakDitemukan = (pesan = "Data tidak ditemukan.") =>
  new HttpError(404, pesan);

export const permintaanSalah = (pesan: string) => new HttpError(400, pesan);

export const dilarang = (pesan: string) => new HttpError(403, pesan);

export const konflik = (pesan: string) => new HttpError(409, pesan);

export const belumMasuk = () =>
  new HttpError(401, "Sesi masuk tidak ditemukan. Silakan masuk kembali.");
