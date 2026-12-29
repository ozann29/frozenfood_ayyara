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

const today = () => new Date().toLocaleDateString("en-CA");

let tt;
function toast(m, err) {
  const t = $("toast");
  t.textContent = m;
  t.className = "show" + (err ? " err" : "");
  clearTimeout(tt);
  tt = setTimeout(() => {
    t.className = "";
  }, 2400);
}

// ===== Sesi =====
const sesi = JSON.parse(localStorage.getItem("user") || "null");
if (!sesi || sesi.kategori !== "pelanggan") {
  location.href = "login.html";
}

const akun =
  get("users").find((u) => u.username === (sesi && sesi.username)) || {};
const nama = akun.nama || (sesi && sesi.username) || "Pelanggan";
const idP = akun.id || (sesi && sesi.username);

$("nm").textContent = nama.split(" ")[0];
$("btnLogout").onclick = () => {
  localStorage.removeItem("user");
  location.href = "login.html";
};

// ===== State (keranjang & favorit disimpan per akun) =====
const KC = "keranjang_" + (sesi && sesi.username);
const KF = "fav_" + (sesi && sesi.username);

let cart = get(KC);
let fav = get(KF);
let pick = {};
let chip = "semua";

const saveCart = () => put(KC, cart);
const barang = () => get("barang");
const inCart = (id) => (cart.find((c) => c.kode === id) || {}).qty || 0;
const tersedia = (b) => (+b.stok || 0) - inCart(b.id);

// Produk terlaris: dihitung dari transaksi nyata (kasir)
function terlaris() {
  const m = {};

  get("transaksi").forEach((t) => {
    const items =
      t.items ||
      String(t.barang || "")
        .split(", ")
        .filter(Boolean)
        .map((s) => {
          const x = /^(.*) x(\d+)$/.exec(s);
          return {
            nama: x ? x[1] : s,
            qty: x ? +x[2] : 1
          };
        });

    items.forEach((i) => {
      m[i.nama] = (m[i.nama] || 0) + (+i.qty || 0);
    });
  });

  return Object.entries(m)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map((e) => e[0]);
}

// ===== Tab =====
function goTab(n) {
  document
    .querySelectorAll(".tab, .panel")
    .forEach((e) => e.classList.remove("active"));
  document.querySelector(`.tab[data-tab="${n}"]`).classList.add("active");
  $("tab-" + n).classList.add("active");
}

document.querySelectorAll(".tab").forEach((b) => {
  b.onclick = () => goTab(b.dataset.tab);
});

// ===== Daftar menu =====
function renderMenu() {
  const q = $("q").value.toLowerCase();
  const top = terlaris();
  const s = $("sort").value;

  let l = barang().filter((b) => String(b.nama).toLowerCase().includes(q));

  if (chip === "terlaris") {
    l = l.filter((b) => top.includes(b.nama));
  }
  if (chip === "favorit") {
    l = l.filter((b) => fav.includes(b.id));
  }
  if (chip === "terbatas") {
    l = l.filter((b) => b.stok > 0 && b.stok <= 5);
  }

  if (s === "murah") {
    l.sort((a, b) => a.harga - b.harga);
  }
  if (s === "mahal") {
    l.sort((a, b) => b.harga - a.harga);
  }
  if (s === "az") {
    l.sort((a, b) => String(a.nama).localeCompare(b.nama));
  }

  $("grid").innerHTML = l.length
    ? l
        .map((b) => {
          const sisa = tersedia(b);
          const habis = +b.stok <= 0;
          const thumbContent = b.gambar
            ? `<img src="${b.gambar}" alt="${esc(b.nama)}">`
            : esc(String(b.nama)[0].toUpperCase());
          const tagHot = top.includes(b.nama)
            ? '<span class="tag hot">Terlaris</span>'
            : "";
          const tagLow =
            !habis && b.stok <= 5
              ? '<span class="tag low">Stok terbatas</span>'
              : "";
          const btnText = habis
            ? "Habis"
            : sisa <= 0
              ? "Maks. di keranjang"
              : "Tambah";

          return `
            <article class="card" data-id="${esc(b.id)}">
              <div class="thumb">${thumbContent}</div>
              <div class="tags">${tagHot}${tagLow}</div>
              <button class="fav ${fav.includes(b.id) ? "on" : ""}" data-a="fav" aria-label="Favorit" aria-pressed="${fav.includes(b.id)}">♥</button>
              <h3>${esc(b.nama)}</h3>
              <div class="price">${rp(b.harga)} / ${esc(b.satuan)}</div>
              <div class="stok">${habis ? "Stok habis" : "Stok: " + b.stok}</div>
              <div class="buy">
                <div class="step">
                  <button data-a="min" aria-label="Kurangi">−</button>
                  <span>${pick[b.id] || 1}</span>
                  <button data-a="plus" aria-label="Tambah">+</button>
                </div>
                <button class="add" data-a="add" ${sisa <= 0 ? "disabled" : ""}>${btnText}</button>
              </div>
            </article>
          `;
        })
        .join("")
    : `<p class="empty">${barang().length ? "Tidak ada produk yang cocok." : "Belum ada produk. Silakan kembali lagi nanti."}</p>`;

  $("h-produk").textContent =
    barang().filter((b) => b.stok > 0).length + " produk tersedia";
}

$("grid").onclick = (e) => {
  const btn = e.target.closest("button");
  const card = e.target.closest(".card");
  if (!btn || !card) return;

  const b = barang().find((x) => x.id === card.dataset.id);
  if (!b) return;

  const a = btn.dataset.a;
  const n = pick[b.id] || 1;

  if (a === "plus") {
    if (n < tersedia(b)) {
      pick[b.id] = n + 1;
    } else {
      toast("Stok hanya tersisa " + tersedia(b), 1);
    }
    renderMenu();
  } else if (a === "min") {
    pick[b.id] = Math.max(1, n - 1);
    renderMenu();
  } else if (a === "fav") {
    fav = fav.includes(b.id)
      ? fav.filter((x) => x !== b.id)
      : [...fav, b.id];
    put(KF, fav);
    renderMenu();
  } else if (a === "add") {
    if (n > tersedia(b)) {
      return toast("Stok tidak mencukupi", 1);
    }

    const c = cart.find((x) => x.kode === b.id);
    if (c) {
      c.qty += n;
    } else {
      cart.push({
        kode: b.id,
        nama: b.nama,
        harga: +b.harga,
        qty: n
      });
    }

    pick[b.id] = 1;
    saveCart();
    renderMenu();
    renderCart();

    const nb = document.querySelector(
      `.card[data-id="${CSS.escape(b.id)}"] .add`
    );
    if (nb) {
      nb.classList.add("ok");
      nb.textContent = "Ditambahkan ✓";
      setTimeout(renderMenu, 900);
    }

    $("btnCart").classList.remove("pop");
    void $("btnCart").offsetWidth;
    $("btnCart").classList.add("pop");
  }
};

$("chips").onclick = (e) => {
  const b = e.target.closest(".chip");
  if (!b) return;

  chip = b.dataset.chip;
  document.querySelectorAll(".chip").forEach((c) => {
    c.classList.toggle("on", c === b);
  });
  renderMenu();
};

$("q").oninput = renderMenu;
$("sort").onchange = renderMenu;

// ===== Keranjang / kuitansi =====
const openCart = (v) => {
  $("drawer").classList.toggle("open", v);
  $("veil").hidden = !v;
};

$("btnCart").onclick = () => openCart(true);
$("closeCart").onclick = $("veil").onclick = () => openCart(false);

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    openCart(false);
    $("modal").hidden = true;
  }
});

function renderCart() {
  // Sesuaikan dengan stok terbaru
  const brg = barang();
  cart = cart
    .filter((c) => brg.some((b) => b.id === c.kode))
    .map((c) => ({
      ...c,
      qty: Math.min(c.qty, +brg.find((b) => b.id === c.kode).stok)
    }))
    .filter((c) => c.qty > 0);

  saveCart();

  const tot = cart.reduce((s, c) => s + c.harga * c.qty, 0);
  const n = cart.reduce((s, c) => s + c.qty, 0);

  $("cart").innerHTML = cart.length
    ? cart
        .map(
          (c, i) => `
            <li>
              <div>
                <b>${esc(c.nama)}</b><br>
                <small>${rp(c.harga)}</small>
              </div>
              <div class="sub">${rp(c.harga * c.qty)}</div>
              <div class="mini">
                <button data-a="-" data-i="${i}" aria-label="Kurangi">−</button>
                <span>${c.qty}</span>
                <button data-a="+" data-i="${i}" aria-label="Tambah">+</button>
                <button class="rm" data-a="x" data-i="${i}" aria-label="Hapus">×</button>
              </div>
            </li>
          `
        )
        .join("")
    : `<li class="empty">Keranjangmu masih kosong.<br>Yuk pilih frozen food favoritmu!</li>`;

  $("total").textContent = rp(tot);
  $("checkout").disabled = !cart.length;
  $("cnt").hidden = !n;
  $("cnt").textContent = n;
}

$("cart").onclick = (e) => {
  const b = e.target.closest("button");
  if (!b) return;

  const i = +b.dataset.i;
  const c = cart[i];
  const bar = barang().find((x) => x.id === c.kode);

  if (b.dataset.a === "+") {
    if (bar && c.qty < bar.stok) {
      c.qty++;
    } else {
      return toast("Stok tidak mencukupi", 1);
    }
  } else if (b.dataset.a === "-") {
    c.qty--;
    if (c.qty <= 0) {
      cart.splice(i, 1);
    }
  } else {
    cart.splice(i, 1);
  }

  saveCart();
  renderCart();
  renderMenu();
};

$("kosong").onclick = () => {
  cart = [];
  saveCart();
  renderCart();
  renderMenu();
};

// ===== Checkout -> masuk ke "pesanan" (dibaca dashboard kasir, status Menunggu) =====
$("checkout").onclick = () => {
  const brg = barang();

  for (const c of cart) {
    const b = brg.find((x) => x.id === c.kode);
    if (!b || b.stok < c.qty) {
      renderCart();
      renderMenu();
      return toast(
        `Stok ${c.nama} tersisa ${b ? b.stok : 0}. Keranjang disesuaikan.`,
        1
      );
    }
  }

  const o = {
    id: "APP-" + Date.now().toString().slice(-6),
    idPelanggan: idP,
    pelanggan: nama,
    tanggal: today(),
    items: cart.map((c) => ({
      kode: c.kode,
      nama: c.nama,
      harga: c.harga,
      qty: c.qty
    })),
    total: cart.reduce((s, c) => s + c.harga * c.qty, 0),
    status: "Menunggu"
  };

  put("pesanan", [...get("pesanan"), o]);
  cart = [];
  saveCart();
  openCart(false);
  renderAll();
  kuitansi(o);
};

function kuitansi(o) {
  $("mbody").innerHTML = `
    <h2 id="mt">Pesanan Terkirim!</h2>
    <p class="meta">${esc(o.id)} · ${o.tanggal} · ${esc(o.pelanggan)}</p>
    ${o.items
      .map(
        (i) => `
          <div class="ln">
            <span>${esc(i.nama)} × ${i.qty}</span>
            <span>${rp(i.harga * i.qty)}</span>
          </div>
        `
      )
      .join("")}
    <div class="tt">
      <span>Total</span>
      <span>${rp(o.total)}</span>
    </div>
    <div class="info">
      Status: <b>Menunggu</b>. Tunjukkan ID pesanan ke kasir untuk melakukan pembayaran.
    </div>
    <div class="btns">
      <button class="btn green" id="mCetak">Cetak</button>
      <button class="btn orange" id="mLihat">Pesanan Saya</button>
    </div>
    <p style="text-align:center;margin-top:10px">
      <button class="link" id="mTutup" style="color:#55656f">Tutup</button>
    </p>
  `;

  $("modal").hidden = false;
  $("mCetak").onclick = () => window.print();
  $("mLihat").onclick = () => {
    $("modal").hidden = true;
    goTab("pesanan");
  };
  $("mTutup").onclick = () => {
    $("modal").hidden = true;
  };
}

// ===== Pesanan saya =====
const mine = () =>
  get("pesanan")
    .filter(
      (o) =>
        o.idPelanggan === idP || o.idPelanggan === (sesi && sesi.username)
    )
    .reverse();

function renderOrders() {
  const l = mine();
  const n = l.filter((o) => o.status === "Menunggu").length;

  $("pbadge").hidden = !n;
  $("pbadge").textContent = n;
  $("h-pesan").textContent = n + " pesanan menunggu";

  $("orders").innerHTML = l.length
    ? l
        .map(
          (o) => `
            <article class="ord" data-id="${esc(o.id)}">
              <header>
                <b>${esc(o.id)}</b>
                <span class="st ${o.status}">${o.status}</span>
              </header>
              <small>${o.tanggal}</small>
              <div class="lines">
                ${o.items.map((i) => `${esc(i.nama)} × ${i.qty}`).join("<br>")}
              </div>
              <div class="row">
                <span>Total</span>
                <b style="font-size:20px">${rp(o.total)}</b>
              </div>
              ${
                o.status === "Menunggu"
                  ? '<div class="hint">Menunggu pembayaran di kasir.</div>'
                  : ""
              }
              <div class="act">
                ${
                  o.status === "Menunggu"
                    ? '<button class="c" data-a="batal">Batalkan</button>'
                    : ""
                }
                <button data-a="ulang">Pesan lagi</button>
              </div>
            </article>
          `
        )
        .join("")
    : `<p class="empty">Belum ada pesanan. Yuk mulai belanja di tab Daftar Menu!</p>`;
}

$("orders").onclick = (e) => {
  const b = e.target.closest("button");
  const card = e.target.closest(".ord");
  if (!b || !card) return;

  const all = get("pesanan");
  const o = all.find((x) => x.id === card.dataset.id);
  if (!o) return;

  if (b.dataset.a === "batal") {
    if (!confirm("Batalkan pesanan ini?")) return;

    put(
      "pesanan",
      all.map((x) => (x.id === o.id ? { ...x, status: "Dibatalkan" } : x))
    );
    renderOrders();
    toast("Pesanan dibatalkan");
  } else {
    let ok = 0;
    const brg = barang();

    o.items.forEach((i) => {
      const bar = brg.find((x) => x.id === i.kode);
      if (!bar) return;

      const q = Math.min(i.qty, bar.stok - inCart(bar.id));
      if (q <= 0) return;

      const c = cart.find((x) => x.kode === bar.id);
      if (c) {
        c.qty += q;
      } else {
        cart.push({
          kode: bar.id,
          nama: bar.nama,
          harga: +bar.harga,
          qty: q
        });
      }
      ok++;
    });

    saveCart();
    renderAll();

    if (ok) {
      toast("Item ditambahkan ke keranjang");
      openCart(true);
    } else {
      toast("Stok barang sedang tidak tersedia", 1);
    }
  }
};

// ===== Sinkron otomatis dengan kasir/admin =====
let prev = Object.fromEntries(mine().map((o) => [o.id, o.status]));

function renderAll() {
  renderMenu();
  renderCart();
  renderOrders();
}

window.addEventListener("storage", () => {
  mine().forEach((o) => {
    if (prev[o.id] === "Menunggu" && o.status === "Selesai") {
      toast(`Pesanan ${o.id} sudah dibayar. Terima kasih!`);
    }
  });

  prev = Object.fromEntries(mine().map((o) => [o.id, o.status]));
  renderAll();
});

renderAll();