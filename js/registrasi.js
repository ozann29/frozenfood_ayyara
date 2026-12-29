const form = document.getElementById("registerForm");
const namaInput = document.getElementById("nama");
const usernameInput = document.getElementById("username");
const passwordInput = document.getElementById("password");
const confirmPasswordInput = document.getElementById("confirmPassword");
const matchHint = document.getElementById("matchHint");
const showPassword = document.getElementById("showPassword");
const alertBox = document.getElementById("alertBox");

// ===== Tampilkan pesan notifikasi =====
function showAlert(message, type = "err") {
  alertBox.textContent = message;
  alertBox.className = "alert-box " + type;
  alertBox.hidden = false;
}

// ===== Tampilkan / sembunyikan kedua password =====
showPassword.addEventListener("change", () => {
  const tipe = showPassword.checked ? "text" : "password";
  passwordInput.type = tipe;
  confirmPasswordInput.type = tipe;
});

// ===== Cek kecocokan password secara langsung saat diketik =====
function cekKecocokanPassword() {
  const pass1 = passwordInput.value;
  const pass2 = confirmPasswordInput.value;

  if (!pass2) {
    matchHint.hidden = true;
    return;
  }

  matchHint.hidden = false;
  if (pass1 === pass2) {
    matchHint.textContent = "✓ Password sudah cocok";
    matchHint.className = "match-hint ok";
  } else {
    matchHint.textContent = "✗ Password belum sama";
    matchHint.className = "match-hint err";
  }
}

passwordInput.addEventListener("input", cekKecocokanPassword);
confirmPasswordInput.addEventListener("input", cekKecocokanPassword);

// ===== Proses pendaftaran =====
form.addEventListener("submit", (e) => {
  e.preventDefault();
  alertBox.hidden = true;

  const nama = namaInput.value.trim();
  const username = usernameInput.value.trim();
  const password = passwordInput.value;
  const confirmPassword = confirmPasswordInput.value;

  if (!nama || !username || !password || !confirmPassword) {
    showAlert("Lengkapi semua kolom termasuk Konfirmasi Password.");
    return;
  }

  if (username.includes(" ")) {
    showAlert("Username tidak boleh menggunakan spasi.");
    usernameInput.focus();
    return;
  }

  if (password.length < 4) {
    showAlert("Password minimal terdiri dari 4 karakter.");
    passwordInput.focus();
    return;
  }

  if (password !== confirmPassword) {
    showAlert("Konfirmasi password tidak sama! Pastikan kedua password diisi sama persis.");
    confirmPasswordInput.focus();
    return;
  }

    const users = JSON.parse(localStorage.getItem("users")) || [];
    const pegawai = JSON.parse(localStorage.getItem("pegawai")) || [];

    const sudahDipakai =
    users.some((u) => u.username.toLowerCase() === username.toLowerCase()) ||
    pegawai.some((p) => p.username.toLowerCase() === username.toLowerCase());

  if (sudahDipakai) {
    showAlert("Username sudah digunakan. Silakan pilih username lain.");
    usernameInput.focus();
    return;
  }

  // Buat ID pelanggan otomatis (P001, P002, dst.) agar sinkron dengan dashboard admin
  const maxNum = Math.max(
    0,
    ...users.map((u) => {
      const m = /^P(\d+)$/.exec(u.id || "");
      return m ? Number(m[1]) : 0;
    })
  );
  const idBaru = "P" + String(maxNum + 1).padStart(3, "0");

  users.push({
    id: idBaru,
    nama,
    username,
    password,
    kategori: "pelanggan"
  });

  localStorage.setItem("users", JSON.stringify(users));

  showAlert("Pendaftaran berhasil! Mengalihkan ke halaman login...", "ok");
  setTimeout(() => {
    window.location.href = "login.html";
  }, 1200);
});