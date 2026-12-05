// Kas Warga RT 05/01 — bantuan bersama frontend: sesi masuk Cognito dan panggilan API.

const KUNCI_TOKEN = "kas_id_token";

function konfigurasi() {
  return window.KAS_KONFIG || {};
}

function alamatMasukCognito() {
  const k = konfigurasi();
  const kembali = encodeURIComponent(window.location.origin + "/callback.html");
  return (
    "https://" + k.cognitoDomain + "/login?client_id=" + encodeURIComponent(k.clientId) +
    "&response_type=token&scope=openid+email+profile&redirect_uri=" + kembali
  );
}

function simpanToken(idToken) {
  sessionStorage.setItem(KUNCI_TOKEN, idToken);
}

function ambilToken() {
  return sessionStorage.getItem(KUNCI_TOKEN);
}

function sudahMasuk() {
  return Boolean(ambilToken());
}

/** Penjaga halaman petugas: tanpa sesi masuk, kembali ke halaman masuk. */
function wajibMasuk() {
  if (!sudahMasuk()) {
    window.location.replace("login.html");
    return false;
  }
  return true;
}

function keluar() {
  sessionStorage.removeItem(KUNCI_TOKEN);
  const k = konfigurasi();
  const pergi = encodeURIComponent(window.location.origin + "/login.html");
  window.location.href =
    "https://" + k.cognitoDomain + "/logout?client_id=" + encodeURIComponent(k.clientId) +
    "&logout_uri=" + pergi;
}

/** Baca isi token (tanpa memeriksa tanda tangan — itu tugas API Gateway). */
function klaimToken() {
  const token = ambilToken();
  if (!token) return null;
  try {
    const bagian = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    return JSON.parse(decodeURIComponent(escape(window.atob(bagian))));
  } catch {
    return null;
  }
}

function peranPetugas() {
  const klaim = klaimToken();
  const kelompok = (klaim && klaim["cognito:groups"]) || [];
  if (kelompok.includes("petugas_sampah")) return "petugas_sampah";
  if (kelompok.includes("petugas_kematian")) return "petugas_kematian";
  return null;
}

function namaPetugas() {
  const klaim = klaimToken();
  return (klaim && (klaim.name || klaim["cognito:username"] || klaim.email)) || "Petugas";
}

async function panggilApi(metode, jalur, isi) {
  const token = ambilToken();
  const jawab = await fetch(konfigurasi().apiBase + jalur, {
    method: metode,
    headers: {
      "content-type": "application/json",
      authorization: "Bearer " + token,
    },
    body: isi ? JSON.stringify(isi) : undefined,
  });
  let data = {};
  try {
    data = await jawab.json();
  } catch {
    data = {};
  }
  if (jawab.status === 401) {
    sessionStorage.removeItem(KUNCI_TOKEN);
    window.location.replace("login.html");
    throw new Error("Sesi masuk berakhir. Silakan masuk kembali.");
  }
  if (!jawab.ok) {
    throw new Error(data.pesan || "Permintaan gagal. Coba lagi sebentar.");
  }
  return data;
}

function apiGet(jalur) {
  return panggilApi("GET", jalur);
}

function apiPost(jalur, isi) {
  return panggilApi("POST", jalur, isi);
}

/** Panggilan GET ke rute publik (papan warga) — tanpa sesi masuk sama sekali. */
async function apiPublikGet(jalur) {
  const jawab = await fetch(konfigurasi().apiBase + jalur, { method: "GET" });
  let data = {};
  try {
    data = await jawab.json();
  } catch {
    data = {};
  }
  if (!jawab.ok) {
    throw new Error(data.pesan || "Permintaan gagal. Coba lagi sebentar.");
  }
  return data;
}

// ---------- Bantuan tampilan ----------

const NAMA_BULAN = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

const NAMA_BULAN_PENDEK = [
  "Jan", "Feb", "Mar", "Apr", "Mei", "Jun",
  "Jul", "Agu", "Sep", "Okt", "Nov", "Des",
];

function formatRupiah(angka) {
  return "Rp" + Number(angka || 0).toLocaleString("id-ID");
}

function labelPeriode(kewajiban) {
  return NAMA_BULAN[kewajiban.bulan - 1] + " " + kewajiban.tahun;
}

function teksStatus(status) {
  if (status === "lunas") return "Lunas";
  if (status === "dimaafkan") return "Dimaafkan";
  return "Belum bayar";
}

function buatLencana(status) {
  const span = document.createElement("span");
  span.className = "lencana lencana-" + status;
  span.textContent = teksStatus(status);
  return span;
}

function tampilkanPesan(wadah, teks, baik) {
  wadah.innerHTML = "";
  const div = document.createElement("div");
  div.className = "pesan " + (baik ? "pesan-baik" : "pesan-salah");
  div.textContent = teks;
  wadah.appendChild(div);
}
