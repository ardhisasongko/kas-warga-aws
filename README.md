# Kas Warga RT 05/01 — Versi AWS

Aplikasi pencatatan iuran warga RT 05/01, Kampung Ciletuh, Desa Cipayung Girang,
Kecamatan Megamendung, Kabupaten Bogor. Dua jenis iuran: **iuran sampah**
(Rp10.000/bulan, petugas Bapak Dani) dan **uang kematian** (Rp10.000/bulan,
petugas Ibu Eka). Dibangun mengikuti PRD Versi 1 — lihat
`~/workspace/goals/kas-warga-rt-05-01/files/PRD.md`.

Stack terkunci (PRD bagian 7): AWS region **Jakarta (ap-southeast-3)**,
frontend statis di S3 + CloudFront, API Gateway HTTP API + Lambda (TypeScript),
DynamoDB, login petugas Amazon Cognito. Seluruh infrastruktur didefinisikan
sebagai kode di `template.yaml` (AWS SAM).

## Isi repo

```
template.yaml          Definisi seluruh infrastruktur AWS (SAM)
backend/
  src/lib/             Logika bisnis murni + penyimpanan (DynamoDB / ingatan)
  src/handlers/        Satu berkas Lambda per endpoint
  tests/               Tes unit logika bisnis (vitest)
  scripts/seed.mjs     Isi data warga contoh untuk uji coba
frontend/
  login.html           Halaman masuk (mengarah ke halaman masuk Cognito)
  callback.html        Penerima token sesudah masuk
  index.html           Daftar warga + pencarian nama
  warga.html           Rincian kewajiban per warga + form catat pembayaran
  assets/              Gaya, skrip bersama, dan config.js (diisi sesudah deploy)
```

## Endpoint API (semua wajib token petugas)

| Metode | Jalur | Guna |
| --- | --- | --- |
| GET | `/warga?q=kata` | Daftar warga + ringkasan status, dengan pencarian nama |
| GET | `/warga/{id}/kewajiban` | Rincian kewajiban per bulan milik satu warga |
| POST | `/kewajiban/siapkan` | Buat kewajiban satu bulan untuk semua warga aktif (aman diulang) |
| POST | `/pembayaran` | Catat pembayaran; kewajiban menjadi lunas saat itu juga |

Aturan yang ditegakkan server: petugas sampah hanya dapat mencatat iuran
sampah dan petugas kematian hanya uang kematian — pelanggaran ditolak **403**.
Status *lunas* hanya lahir dari catatan pembayaran, tidak bisa diubah langsung.

## Menjalankan tes (tanpa AWS)

```bash
cd backend
npm install
npm test          # tes unit logika bisnis
npm run typecheck # pemeriksaan tipe TypeScript
```

## Langkah deploy ke AWS

Deploy dilakukan **pemilik akun sendiri** dari komputernya (atau CloudShell),
karena kredensial AWS tidak disimpan di repo ini.

### 1. Prasyarat

- **AWS CLI** terpasang dan sudah masuk ke akun pemilik:
  `aws configure` (region isi `ap-southeast-3`).
- **AWS SAM CLI** terpasang.
- **Node.js 20+** terpasang (untuk build Lambda TypeScript lewat esbuild).
- Region Jakarta (ap-southeast-3) sudah diaktifkan pada akun — sudah aktif.

### 2. Pasang dependensi backend

```bash
cd backend
npm install
cd ..
```

### 3. Build dan deploy infrastruktur

```bash
sam build
sam deploy --guided --region ap-southeast-3
```

Jawaban yang disarankan saat `--guided`:

- Stack Name: `kas-warga-rt5101`
- AWS Region: `ap-southeast-3`
- Parameter CognitoDomainPrefix: biarkan bawaan `kas-warga-rt5101`
  (ganti bila AWS berkata nama domain sudah dipakai).
- Confirm changes before deploy: `Y`
- Allow SAM CLI IAM role creation: `Y`
- Disable rollback: `N`
- Save arguments to configuration file: `Y` (deploy berikutnya cukup `sam deploy`)

Sesudah selesai, catat bagian **Outputs**: `ApiUrl`, `UserPoolId`,
`UserPoolClientId`, `CognitoDomain`, `FrontendBucketName`,
`CloudFrontDomain`, `CloudFrontDistributionId`.

### 4. Buat dua akun petugas

Ganti `POOL_ID` dengan Output `UserPoolId`. Kata sandi awal dibuat pemilik
dan diberikan langsung kepada petugas; petugas menggantinya saat pertama masuk.

```bash
# Bapak Dani — petugas iuran sampah
aws cognito-idp admin-create-user --user-pool-id POOL_ID \
  --username dani@kaswarga.local \
  --user-attributes Name=email,Value=dani@kaswarga.local Name=name,Value="Bapak Dani" \
  --temporary-password "KATA_SANDI_AWAL_DANI" --region ap-southeast-3
aws cognito-idp admin-add-user-to-group --user-pool-id POOL_ID \
  --username dani@kaswarga.local --group-name petugas_sampah --region ap-southeast-3

# Ibu Eka — petugas uang kematian
aws cognito-idp admin-create-user --user-pool-id POOL_ID \
  --username eka@kaswarga.local \
  --user-attributes Name=email,Value=eka@kaswarga.local Name=name,Value="Ibu Eka" \
  --temporary-password "KATA_SANDI_AWAL_EKA" --region ap-southeast-3
aws cognito-idp admin-add-user-to-group --user-pool-id POOL_ID \
  --username eka@kaswarga.local --group-name petugas_kematian --region ap-southeast-3
```

Catatan: masuk memakai alamat email sebagai nama pengguna, sesuai pengaturan
User Pool di `template.yaml`.

### 5. Isi konfigurasi frontend

Edit `frontend/assets/config.js` dan isi tiga nilai dari Outputs langkah 3:
`cognitoDomain`, `clientId`, dan `apiBase`.

### 6. Daftarkan alamat CloudFront ke Cognito

Halaman masuk Cognito hanya boleh kembali ke alamat yang terdaftar. Tambahkan
alamat situs (Output `CloudFrontDomain`, sebut saja `DOMAIN`) ke klien:

```bash
aws cognito-idp update-user-pool-client --user-pool-id POOL_ID \
  --client-id CLIENT_ID \
  --callback-urls "https://DOMAIN/callback.html" "http://localhost:8080/callback.html" \
  --logout-urls "https://DOMAIN/login.html" "http://localhost:8080/login.html" \
  --supported-identity-providers COGNITO \
  --allowed-o-auth-flows implicit --allowed-o-auth-scopes openid email profile \
  --allowed-o-auth-flows-user-pool-client --region ap-southeast-3
```

### 7. Unggah frontend ke S3

```bash
aws s3 sync frontend/ s3://NAMA_BUCKET_DARI_OUTPUT --delete --region ap-southeast-3
aws cloudfront create-invalidation --distribution-id ID_DISTRIBUSI \
  --paths "/*" --region ap-southeast-3
```

Situs dapat dibuka di `https://DOMAIN`.

### 8. Coba dengan data contoh (opsional, sebelum migrasi data asli)

```bash
cd backend
TABEL_WARGA=kas-warga-warga node scripts/seed.mjs
```

Lalu masuk sebagai petugas, tekan **Siapkan Kewajiban Bulan Ini**, klik satu
nama warga, dan catat pembayaran pertamanya. Data warga asli masuk lewat
migrasi Fase 4.

## Batasan Fase 1 (sesuai PRD)

Baru fondasi: masuk/keluar, data warga, kewajiban dan status, catat pembayaran.
Tunggakan, pengeluaran dan santunan, papan publik warga, laporan, dan migrasi
data 2026 dari Cloudflare adalah Fase 2–4.
