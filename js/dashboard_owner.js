// ===== Utilitas =====
const $ = (i) => document.getElementById(i);

const get = (k) => {
  try {
    return JSON.parse(localStorage.getItem(k)) || [];
  } catch {
    return [];
  }
};

const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (m) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[m]));

const rp = (n) => "Rp " + (Number(n) || 0).toLocaleString("id-ID");

const fmt = (s) =>
  /^\d{4}-\d{2}-\d{2}$/.test(s) ? s.split("-").reverse().join("-") : s;

const status = (n) => (n <= 0 ? "Habis" : n <= 10 ? "Kritis" : "Aman");

let tt;
function toast(m) {
  const t = $("toast");
  t.textContent = m;
  t.className = "show";
  clearTimeout(tt);
  tt = setTimeout(() => {
    t.className = "";
  }, 1800);
}

// ===== Proteksi halaman & logout =====
const sesi = JSON.parse(localStorage.getItem("user") || "null");
if (!sesi || sesi.kategori !== "owner") {
  location.href = "login.html";
}

$("namaOwner").textContent = sesi ? sesi.username : "Owner";
$("btnLogout").onclick = () => {
  localStorage.removeItem("user");
  location.href = "login.html";
};

// ===== Tab =====
function goTab(n) {
  document
    .querySelectorAll(".tab, .panel")
    .forEach((e) => e.classList.remove("active"));
  document.querySelector(`.tab[data-tab="${n}"]`).classList.add("active");
  $("tab-" + n).classList.add("active");
  renderAll();
}

document.querySelectorAll(".tab").forEach((b) => {
  b.onclick = () => goTab(b.dataset.tab);
});

document.querySelectorAll(".stat").forEach((b) => {
  b.onclick = () => {
    const g = b.dataset.go;
    if (g === "kritis") {
      $("s-filter").value = "kritis";
      goTab("stok");
    } else {
      if (g === "stok") {
        $("s-filter").value = "semua";
      }
      goTab(g);
    }
  };
});

document.querySelectorAll("[data-print]").forEach((b) => {
  b.onclick = () => window.print();
});

document.querySelectorAll("[data-refresh]").forEach((b) => {
  b.onclick = () => {
    $("f-periode").value = "semua";
    $("f-cari").value = "";
    $("g-jalur").value = "semua";
    $("s-filter").value = "semua";
    $("s-cari").value = "";
    renderAll();
    toast("Data diperbarui");
  };
});

// ===== Data: satu baris per produk dari tabel "transaksi" (kasir) =====
function baris() {
  const brg = get("barang");
  const out = [];

  get("transaksi").forEach((t) => {
    let items = t.items;

    // Data lama tanpa rincian item: pecah dari teks "Nama xQty"
    if (!items) {
      items = String(t.barang || "")
        .split(", ")
        .filter(Boolean)
        .map((s) => {
          const m = /^(.*) x(\d+)$/.exec(s);
          const nama = m ? m[1] : s;
          const b = brg.find((x) => x.nama === nama);

          return {
            nama,
            qty: m ? +m[2] : 1,
            harga: b ? +b.harga : 0
          };
        });

      if (items.length === 1 && !items[0].harga) {
        items[0].harga = t.total / items[0].qty;
      }
    }

    items.forEach((i) => {
      const viaApp =
        String(t.sumber || "").toLowerCase().includes("aplikasi") ||
        String(t.id || "").toUpperCase().startsWith("APP-");

      out.push({
        id: t.id,
        tanggal: t.tanggal || "",
        pelanggan: t.nama || t.idCustomer,
        produk: i.nama,
        qty: +i.qty,
        total: i.harga * i.qty,
        jalur: viaApp ? "Via Aplikasi" : "Langsung"
      });
    });
  });

  return out;
}

function inPeriode(tgl, p) {
  if (p === "semua") return true;

  const d = new Date(tgl + "T00:00:00");
  const n = new Date();
  if (isNaN(d)) return false;

  if (p === "bulan") {
    return d.getMonth() === n.getMonth() && d.getFullYear() === n.getFullYear();
  }

  const senin = new Date(
    n.getFullYear(),
    n.getMonth(),
    n.getDate() - ((n.getDay() + 6) % 7)
  );
  const mingguDepan = new Date(
    senin.getFullYear(),
    senin.getMonth(),
    senin.getDate() + 7
  );

  return d >= senin && d < mingguDepan;
}

// ===== Kartu ringkasan =====
function renderStats() {
  const tr = get("transaksi");
  const br = get("barang");
  const lp = get("laporan");

  const pend = tr.reduce((s, t) => s + (+t.total || 0), 0);
  const keluar = lp.reduce((s, l) => s + (+l.pengeluaran || 0), 0);

  $("s-pend").textContent = rp(pend);
  $("s-laba").textContent = "Laba Bersih: " + rp(pend - keluar);
  $("g-laba").textContent = rp(pend - keluar);
  $("s-trx").textContent = tr.length + " pesanan";
  $("s-stok").textContent =
    br.reduce((s, b) => s + (+b.stok || 0), 0) + " Kemasan";

  const kr = br.filter((b) => status(+b.stok) === "Kritis").length;
  const hb = br.filter((b) => status(+b.stok) === "Habis").length;

  $("s-kritis").textContent = kr + " Produk";
  $("s-habis").textContent = hb
    ? `Segera restock! (${hb} habis)`
    : "Segera restock!";
}

// ===== 1. Laporan Pembelian =====
function renderBeli() {
  const p = $("f-periode").value;
  const q = $("f-cari").value.toLowerCase();

  const rows = baris()
    .filter(
      (r) =>
        inPeriode(r.tanggal, p) &&
        (r.id + r.pelanggan + r.produk).toLowerCase().includes(q)
    )
    .sort(
      (a, b) =>
        b.tanggal.localeCompare(a.tanggal) ||
        String(b.id).localeCompare(String(a.id))
    );

  $("b-body").innerHTML = rows.length
    ? rows
        .map(
          (r, i) => `
            <tr>
              <td>${i + 1}</td>
              <td>${esc(r.id)}</td>
              <td>${fmt(r.tanggal)}</td>
              <td>${esc(r.pelanggan)}</td>
              <td>${esc(r.produk)}</td>
              <td>${r.qty}</td>
              <td>${rp(r.total)}</td>
              <td><span class="chip ${r.jalur.replace(" ", "")}">${r.jalur}</span></td>
              <td><span class="chip Selesai">Selesai</span></td>
            </tr>
          `
        )
        .join("")
    : `<tr><td class="empty" colspan="9">Tidak ada data pada filter ini.</td></tr>`;

  $("b-total").textContent = rp(rows.reduce((s, r) => s + r.total, 0));
}

// ===== 2. Grafik Penjualan =====
const WARNA = ["#ff6a00", "#12a63a", "#1c6fe0", "#d0156e", "#ffb300"];

function renderGrafik() {
  const j = $("g-jalur").value;
  const all = baris();

  const rows = all.filter(
    (r) =>
      j === "semua" ||
      (j === "app" ? r.jalur === "Via Aplikasi" : r.jalur === "Langsung")
  );

  const m = {};
  rows.forEach((r) => {
    m[r.produk] = (m[r.produk] || 0) + r.qty;
  });

  const top = Object.entries(m)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);
  const max = top.length ? top[0][1] : 1;

  $("bars").innerHTML = top.length
    ? top
        .map(
          ([n, q], i) => `
            <div class="bar" title="${esc(n)}: ${q} pcs">
              <div class="col">
                <span>${q} pcs</span>
                <i style="height:${Math.max(4, (q / max) * 86)}%;background:${WARNA[i]}"></i>
              </div>
              <small>${esc(n)}</small>
            </div>
          `
        )
        .join("")
    : `<p class="empty" style="width:100%">Belum ada data penjualan.</p>`;

  const app = all
    .filter((r) => r.jalur === "Via Aplikasi")
    .reduce((s, r) => s + r.total, 0);
  const lang = all
    .filter((r) => r.jalur === "Langsung")
    .reduce((s, r) => s + r.total, 0);
  const tot = app + lang;

  $("pie").style.background = tot
    ? `conic-gradient(#1c6fe0 0 ${(app / tot) * 100}%, #ff6a00 0)`
    : "#d5dee4";

  $("legend").innerHTML =
    `<button data-j="app"><i style="background:#1c6fe0"></i>Via Aplikasi: ${rp(app)}</button>` +
    `<button data-j="langsung"><i style="background:#ff6a00"></i>Kasir Langsung: ${rp(lang)}</button>`;
}

$("legend").onclick = (e) => {
  const b = e.target.closest("button");
  if (b) {
    $("g-jalur").value = b.dataset.j;
    renderGrafik();
  }
};

// ===== 3. Monitoring Sisa Barang =====
function renderStok() {
  const f = $("s-filter").value;
  const q = $("s-cari").value.toLowerCase();

  const rows = get("barang")
    .filter(
      (b) =>
        (f === "semua" || status(+b.stok).toLowerCase() === f) &&
        (b.id + b.nama).toLowerCase().includes(q)
    )
    .sort((a, b) => a.stok - b.stok);

  $("s-body").innerHTML = rows.length
    ? rows
        .map(
          (b, i) => `
            <tr class="${+b.stok <= 0 ? "row-habis" : ""}">
              <td>${i + 1}</td>
              <td>${esc(b.id)}</td>
              <td>${esc(b.nama)}</td>
              <td>${rp(b.harga)}</td>
              <td>${b.stok} ${esc(b.satuan)}</td>
              <td><span class="chip ${status(+b.stok)}">${status(+b.stok)}</span></td>
            </tr>
          `
        )
        .join("")
    : `<tr><td class="empty" colspan="6">Tidak ada barang pada filter ini.</td></tr>`;

  $("s-info").textContent = rows.length + " barang ditampilkan";
}

// ===== 4. Laporan Keuangan (dari tab Laporan admin) =====
function renderKeu() {
  const l = get("laporan");

  $("k-body").innerHTML = l.length
    ? l
        .map(
          (r) => `
            <tr>
              <td>${rp(r.pemasukan)}</td>
              <td>${rp(r.pengeluaran)}</td>
              <td>${esc(r.keterangan)}</td>
              <td>${fmt(r.tanggal)}</td>
              <td>${rp(r.laba)}</td>
            </tr>
          `
        )
        .join("")
    : `<tr><td class="empty" colspan="5">Belum ada laporan keuangan dari admin.</td></tr>`;

  $("k-total").textContent = rp(
    l.reduce((s, r) => s + (+r.pengeluaran || 0), 0)
  );
}

// ===== Inisialisasi & Event Listener =====
function renderAll() {
  renderStats();
  renderBeli();
  renderGrafik();
  renderStok();
  renderKeu();
}

["f-periode", "g-jalur", "s-filter"].forEach((i) => {
  $(i).onchange = renderAll;
});

["f-cari", "s-cari"].forEach((i) => {
  $(i).oninput = renderAll;
});

$("f-btn").onclick = renderBeli;

// Ikut update bila kasir/admin mengubah data
window.addEventListener("storage", renderAll);

renderAll();