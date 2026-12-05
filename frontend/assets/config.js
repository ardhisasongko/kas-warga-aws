// Konfigurasi Kas Warga RT 05/01 — ISI SESUDAH `sam deploy` dari Outputs tumpukan.
// Lihat README.md langkah 5.
window.KAS_KONFIG = {
  // Domain halaman masuk Cognito, contoh: kas-warga-rt5101.auth.ap-southeast-3.amazoncognito.com
  cognitoDomain: "ISI_DARI_OUTPUT_CognitoDomain",
  // Id aplikasi klien Cognito (Output UserPoolClientId)
  clientId: "ISI_DARI_OUTPUT_UserPoolClientId",
  // Alamat dasar API (Output ApiUrl), contoh: https://xxxx.execute-api.ap-southeast-3.amazonaws.com/Prod
  apiBase: "ISI_DARI_OUTPUT_ApiUrl",
};
