// ===== Utilitas =====
const $ = (i) => document.getElementById(i);

const get = (k) => {
  try {
    return JSON.parse(localStorage.getItem(k)) || [];
  } catch {
    return [];
  }
};

const put = (k, v) => localStorage.setItem(k, JSON.stringify(v));

const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (m) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[m]));

const rp = (n) => "Rp " + (Number(n) || 0).toLocaleString("id-ID");

const today = () => new Date().toLocaleDateString("en-CA"); // YYYY-MM-DD (waktu lokal)

let tt;
function toast(msg, err) {
  const t = $("toast");
  t.textContent = msg;
  t.className = "show" + (err ? " err" : "");
  clearTimeout(tt);
  tt = setTimeout(() => {
    t.className = "";
  }, 2200);
}

// ===== Proteksi halaman & logout =====
const sesi = JSON.parse(localStorage.getItem("user") || "null");
if (!sesi || sesi.kategori !== "kasir") {
  location.href = "login.html";
}

$("namaKasir").textContent = sesi ? sesi.username : "kasir";
$("btnLogout").onclick = () => {
  localStorage.removeItem("user");
  location.href = "login.html";
};

// ===== Tab =====
document.querySelectorAll(".tab").forEach((b) => {
  b.onclick = () => {
    document
      .querySelectorAll(".tab, .panel")
      .forEach((e) => e.classList.remove("active"));
    b.classList.add("active");
    $("tab-" + b.dataset.tab).classList.add("active");
    renderOrders();
  };
});

// ===== Pencatatan transaksi (dipakai kasir langsung & pesanan aplikasi) =====
// Mengurangi stok barang, lalu menyimpan ke "transaksi" -> otomatis tampil di
// Riwayat Transaksi admin dan ikut dihitung sebagai Pemasukan di Laporan.
function catat({ id, pelanggan, nama, items, total, sumber }) {
  const brg = get("barang");

  for (const it of items) {
    const b = brg.find((x) => x.id === it.kode);
    if (!b || b.stok < it.qty) {
      return `Stok ${it.nama} tidak mencukupi!`;
    }
  }

  items.forEach((it) => {
    brg.find((x) => x.id === it.kode).stok -= it.qty;
  });
  put("barang", brg);

  const t = get("transaksi");
  t.push({
    id,
    idCustomer: pelanggan,
    nama: nama || pelanggan,
    items: items.map((i) => ({ ...i })),
    tanggal: today(),
    barang: items.map((i) => `${i.nama} x${i.qty}`).join(", "),
    jumlah: items.reduce((s, i) => s + i.qty, 0),
    hargaTotal: total,
    total,
    sumber,
    kasir: sesi.username
  });
  put("transaksi", t);

  return null;
}

function cetak({ id, pelanggan, items, total, uang }) {
  $("struk").innerHTML = `
    <h3>FROZEN FOOD AYYARA</h3>
    <p>Struk Pembelian</p>
    <hr>
    <div class="r"><span>No</span><span>${esc(id)}</span></div>
    <div class="r"><span>Tanggal</span><span>${today()}</span></div>
    <div class="r"><span>Kasir</span><span>${esc(sesi.username)}</span></div>
    <div class="r"><span>Pelanggan</span><span>${esc(pelanggan)}</span></div>
    <hr>
    ${items
      .map(
        (i) => `
          <div>${esc(i.nama)}</div>
          <div class="r"><span>${i.qty} x ${rp(i.harga)}</span><span>${rp(i.qty * i.harga)}</span></div>
        `
      )
      .join("")}
    <hr>
    <div class="r"><b>TOTAL</b><b>${rp(total)}</b></div>
    <div class="r"><span>Tunai</span><span>${rp(uang)}</span></div>
    <div class="r"><span>Kembali</span><span>${rp(uang - total)}</span></div>
    <hr>
    <p>Terima kasih sudah berbelanja!</p>
  `;
  window.print();
}

const kembalianUI = (el, uang, total) => {
  const k = uang - total;
  el.textContent = uang ? (k >= 0 ? rp(k) : "Kurang " + rp(-k)) : "Rp 0";
  el.classList.toggle("neg", uang > 0 && k < 0);
};

// ===== KASIR LANGSUNG =====
let cart = [];
let total = 0;

const barang = () => get("barang");

const tersedia = (kode) => {
  const b = barang().find((x) => x.id === kode);
  return (b ? b.stok : 0) - (cart.find((c) => c.kode === kode)?.qty || 0);
};

function nomorBaru() {
  const p = "TRX-" + today().replace(/-/g, "") + "-";
  const count =
    get("transaksi").filter((t) => String(t.id).startsWith(p)).length + 1;
  return p + String(count).padStart(3, "0");
}

function renderInfo() {
  $("noTrx").value = nomorBaru();
  $("tglTrx").value = new Date().toLocaleDateString("id-ID", {
    dateStyle: "long"
  });
}

function renderProduk() {
  const q = $("cariBarang").value.toLowerCase();
  const l = barang().filter((b) => (b.nama + b.id).toLowerCase().includes(q));

  $("produk").innerHTML = l.length
    ? l
        .map((b) => {
          const s = tersedia(b.id);
          const statusClass = s <= 0 ? "out" : s <= 5 ? "low" : "";
          const statusText = s <= 0 ? "Habis" : "Stok " + s;
          const thumbContent = b.gambar
            ? `<img src="${b.gambar}" alt="">`
            : esc((b.nama || "?")[0].toUpperCase());

          return `
            <button class="tile" data-k="${esc(b.id)}" ${s <= 0 ? "disabled" : ""}>
              <div class="thumb">${thumbContent}</div>
              <b>${esc(b.nama)}</b>
              <span class="hg">${rp(b.harga)} / ${esc(b.satuan)}</span>
              <span class="pill ${statusClass}">${statusText}</span>
            </button>
          `;
        })
        .join("")
    : `<p class="empty" style="grid-column:1/-1;color:#6b7b85">Belum ada barang. Tambahkan lewat dashboard admin &gt; Kelola Barang.</p>`;
}

function renderCart() {
  $("cart").innerHTML = cart.length
    ? cart
        .map(
          (c, i) => `
            <li>
              <div class="ci">
                <b>${esc(c.nama)}</b>
                <small>${rp(c.harga)} · ${esc(c.kode)}</small>
              </div>
              <div class="step">
                <button data-a="-" data-i="${i}" aria-label="Kurangi">−</button>
                <span>${c.qty}</span>
                <button data-a="+" data-i="${i}" aria-label="Tambah">+</button>
              </div>
              <div class="sub">${rp(c.harga * c.qty)}</div>
              <button class="x" data-a="x" data-i="${i}" aria-label="Hapus item">×</button>
            </li>
          `
        )
        .join("")
    : `<li class="empty">Keranjang masih kosong.<br>Klik produk untuk menambahkan.</li>`;

  total = cart.reduce((s, c) => s + c.harga * c.qty, 0);
  $("total").textContent = rp(total);

  const u = +$("uang").value || 0;
  kembalianUI($("kembali"), u, total);
  $("bayar").disabled = !(cart.length && u >= total);
  renderProduk();
}

$("produk").onclick = (e) => {
  const t = e.target.closest(".tile");
  if (!t) return;

  const b = barang().find((x) => x.id === t.dataset.k);
  if (!b || tersedia(b.id) <= 0) {
    return toast("Stok tidak mencukupi!", 1);
  }

  const c = cart.find((x) => x.kode === b.id);
  if (c) {
    c.qty++;
  } else {
    cart.push({
      kode: b.id,
      nama: b.nama,
      harga: +b.harga,
      qty: 1
    });
  }

  renderCart();

  const nt = document.querySelector(`.tile[data-k="${CSS.escape(b.id)}"]`);
  if (nt) {
    nt.classList.add("bump");
  }
};

$("cart").onclick = (e) => {
  const b = e.target.closest("button");
  if (!b) return;

  const i = +b.dataset.i;
  const c = cart[i];

  if (b.dataset.a === "+") {
    if (tersedia(c.kode) <= 0) {
      return toast("Stok tidak mencukupi!", 1);
    }
    c.qty++;
  } else if (b.dataset.a === "-") {
    c.qty--;
    if (c.qty <= 0) {
      cart.splice(i, 1);
    }
  } else {
    cart.splice(i, 1);
  }

  renderCart();
};

$("uang").oninput = renderCart;

document.querySelectorAll("#tab-langsung .quick button").forEach((b) => {
  b.onclick = () => {
    $("uang").value = b.dataset.q === "pas" ? total : b.dataset.q;
    renderCart();
  };
});

$("cariBarang").oninput = renderProduk;

$("btnKosong").onclick = () => {
  cart = [];
  renderCart();
};

$("btnRefresh").onclick = () => {
  cart = [];
  $("uang").value = "";
  $("cariBarang").value = "";
  renderInfo();
  renderCart();
  toast("Data diperbarui");
};

$("bayar").onclick = () => {
  const uang = +$("uang").value;
  const id = $("noTrx").value;

  const err = catat({
    id,
    pelanggan: "Umum",
    items: cart,
    total,
    sumber: "Langsung"
  });

  if (err) {
    renderCart();
    return toast(err, 1);
  }

  const data = {
    id,
    pelanggan: "Umum",
    items: cart,
    total,
    uang
  };

  cart = [];
  $("uang").value = "";
  renderInfo();
  renderCart();
  toast("Pembayaran berhasil, transaksi tercatat");
  cetak(data);
};

// ===== PESANAN APLIKASI =====
// Format data pesanan (nanti dibuat oleh dashboard pelanggan), disimpan di localStorage "pesanan":
// { id, idPelanggan, pelanggan, tanggal, items:[{kode,nama,harga,qty}], total, status:"Menunggu" }
let selO = null;

const pesanan = () => get("pesanan");

const ubahStatus = (id, status) =>
  put(
    "pesanan",
    pesanan().map((o) => (o.id === id ? { ...o, status } : o))
  );

function renderOrders() {
  const q = $("o-cari").value.toLowerCase();
  const l = pesanan()
    .reverse()
    .filter((o) => JSON.stringify(o).toLowerCase().includes(q))
    .sort((a, b) => (b.status === "Menunggu") - (a.status === "Menunggu"));

  $("o-body").innerHTML = l.length
    ? l
        .map(
          (o) => `
            <tr data-id="${esc(o.id)}" class="${o.id === selO ? "sel" : ""}">
              <td>${esc(o.id)}</td>
              <td>${esc(o.pelanggan)}</td>
              <td>${esc(o.tanggal)}</td>
              <td>${o.items.map((i) => esc(i.nama) + " x" + i.qty).join(", ")}</td>
              <td>${rp(o.total)}</td>
              <td><span class="chip ${o.status}">${o.status}</span></td>
            </tr>
          `
        )
        .join("")
    : `<tr><td class="empty" colspan="6">Belum ada pesanan dari aplikasi.</td></tr>`;

  const n = pesanan().filter((o) => o.status === "Menunggu").length;
  $("badge").hidden = !n;
  $("badge").textContent = n;

  renderDetail();
}

function renderDetail() {
  const o = pesanan().find((x) => x.id === selO);

  $("o-detail").innerHTML = o
    ? o.items
        .map(
          (i) => `
            <li style="grid-template-columns:1fr auto">
              <div class="ci">
                <b>${esc(i.nama)}</b>
                <small>${i.qty} x ${rp(i.harga)}</small>
              </div>
              <div class="sub">${rp(i.qty * i.harga)}</div>
            </li>
          `
        )
        .join("")
    : `<li class="empty">Pilih pesanan dari daftar<br>untuk melihat detailnya.</li>`;

  const tot = o ? o.total : 0;
  const u = +$("o-uang").value || 0;
  const aktif = o && o.status === "Menunggu";

  $("o-total").textContent = rp(tot);
  kembalianUI($("o-kembali"), u, tot);
  $("o-bayar").disabled = !(aktif && u >= tot);
  $("o-batal").disabled = !aktif;
}

$("o-body").onclick = (e) => {
  const tr = e.target.closest("tr[data-id]");
  if (!tr) return;

  selO = tr.dataset.id;
  $("o-uang").value = "";
  renderOrders();
};

$("o-uang").oninput = renderDetail;

$("o-pas").onclick = () => {
  const o = pesanan().find((x) => x.id === selO);
  if (o) {
    $("o-uang").value = o.total;
    renderDetail();
  }
};

$("o-cari").oninput = renderOrders;

$("o-ref").onclick = () => {
  $("o-cari").value = "";
  renderOrders();
  toast("Daftar pesanan diperbarui");
};

$("o-batal").onclick = () => {
  if (!confirm("Batalkan pesanan ini?")) return;

  ubahStatus(selO, "Dibatalkan");
  $("o-uang").value = "";
  renderOrders();
  toast("Pesanan dibatalkan");
};

$("o-bayar").onclick = () => {
  const o = pesanan().find((x) => x.id === selO);
  const uang = +$("o-uang").value;

  const err = catat({
    id: o.id,
    pelanggan: o.idPelanggan || o.pelanggan,
    nama: o.pelanggan,
    items: o.items,
    total: o.total,
    sumber: "Aplikasi"
  });

  if (err) {
    return toast(err, 1);
  }

  ubahStatus(o.id, "Selesai");
  $("o-uang").value = "";
  renderOrders();
  renderProduk();
  toast("Pesanan selesai, transaksi tercatat");
  cetak({
    id: o.id,
    pelanggan: o.pelanggan,
    items: o.items,
    total: o.total,
    uang
  });
};

$("o-seed").onclick = () => {
  const b = barang().filter((x) => x.stok > 0);
  if (!b.length) {
    return toast("Tambahkan barang di dashboard admin dulu", 1);
  }

  const items = b
    .sort(() => Math.random() - 0.5)
    .slice(0, 2)
    .map((x) => ({
      kode: x.id,
      nama: x.nama,
      harga: +x.harga,
      qty: 1 + Math.floor(Math.random() * Math.min(2, x.stok))
    }));

  const pl = get("users").filter((u) => u.kategori === "pelanggan")[0];

  put("pesanan", [
    ...pesanan(),
    {
      id: "APP-" + Date.now().toString().slice(-6),
      idPelanggan: pl ? pl.id || pl.username : "P000",
      pelanggan: pl ? pl.nama : "Pelanggan Contoh",
      tanggal: today(),
      items,
      total: items.reduce((s, i) => s + i.harga * i.qty, 0),
      status: "Menunggu"
    }
  ]);

  renderOrders();
  toast("Pesanan contoh ditambahkan");
};

// Sinkron otomatis kalau data berubah dari tab/halaman lain (admin, pelanggan)
window.addEventListener("storage", () => {
  renderProduk();
  renderOrders();
});

// ===== Tampilan awal =====
renderInfo();
renderCart();
renderOrders();