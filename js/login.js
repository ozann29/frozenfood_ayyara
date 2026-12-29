const form = document.getElementById("loginForm");
const showPassword = document.getElementById("showPassword");
const passwordInput = document.getElementById("password");

// Tampilkan / sembunyikan password
showPassword.addEventListener("change", () => {
  passwordInput.type = showPassword.checked ? "text" : "password";
});

// Halaman dashboard untuk tiap aktor
const dashboards = {
  owner: "dashboard_owner.html",
  admin: "dashboard_admin.html",
  kasir: "dashboard_kasir.html",
  pelanggan: "dashboard_pelanggan.html"
};

// Akun awal demo; ganti password ini sebelum website dipakai sungguhan.
const pegawai = JSON.parse(localStorage.getItem("pegawai")) || [];
const sudahAdaAdminAwal = pegawai.some(
  (p) =>
    String(p.jabatan || "").toLowerCase() === "admin" &&
    String(p.username || "").toLowerCase() === "admin"
);

if (!sudahAdaAdminAwal) {
  let nomorAkun = 1;
  let idAdmin = "A" + String(nomorAkun).padStart(3, "0");
  while (pegawai.some((p) => p.id === idAdmin)) {
    nomorAkun++;
    idAdmin = "A" + String(nomorAkun).padStart(3, "0");
  }

  pegawai.push({
    id: idAdmin,
    nama: "Admin",
    username: "admin",
    password: "admin123",
    jabatan: "admin"
  });
  localStorage.setItem("pegawai", JSON.stringify(pegawai));
}

form.addEventListener("submit", (e) => {
  e.preventDefault();

  const kategori = document.getElementById("kategori").value;
  const username = document.getElementById("username").value.trim();
  const password = passwordInput.value;

  const users = JSON.parse(localStorage.getItem("users")) || [];
  const pegawai = (JSON.parse(localStorage.getItem("pegawai")) || []).map((p) => ({
    username: p.username,
    password: p.password,
    kategori: String(p.jabatan || "").toLowerCase()
  }));

  const semuaAkun = [...pegawai, ...users];

  const user = semuaAkun.find(
    (u) =>
      u.username === username &&
      u.password === password &&
      u.kategori === kategori
  );

  if (!user) {
    alert("Username, password, atau kategori salah!");
    return;
  }

  localStorage.setItem(
    "user",
    JSON.stringify({ username: user.username, kategori: user.kategori })
  );
  window.location.href = dashboards[kategori];
});