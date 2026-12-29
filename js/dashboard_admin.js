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
if (!sesi || sesi.kategori !== "admin") {
  location.href = "login.html";
}

$("namaAdmin").textContent = sesi ? sesi.username : "Admin";
$("btnLogout").onclick = () => {
  localStorage.removeItem("user");
  location.href = "login.html";
};

// ===== CRUD generik (dipakai semua tab) =====
function crud(c) {
  let sel = null;
  let view = [];
  const F = Object.entries(c.fields || {});

  const read = () =>
    Object.fromEntries(F.map(([p, id]) => [p, $(id).value.trim()]));

  const fill = (r) => {
    F.forEach(([p, id]) => {
      const el = $(id);
      if (!r) {
        if (el.tagName === "SELECT") {
          el.selectedIndex = 0;
        } else {
          el.value = "";
        }
      } else {
        el.value = r[p] ?? "";
      }
    });
  };

  const render = (list) => {
    view = list || c.load();
    c.body.innerHTML = view.length
      ? view
          .map(
            (r, i) =>
              `<tr data-i="${i}" class="${r.id === sel ? "sel" : ""}">${c.cols(r)}</tr>`
          )
          .join("")
      : `<tr><td class="empty" colspan="9">Belum ada data</td></tr>`;

    if (c.onRender) {
      c.onRender(view, sel);
    }
  };

  c.body.onclick = (e) => {
    const tr = e.target.closest("tr[data-i]");
    if (!tr) return;

    const r = view[tr.dataset.i];
    sel = r.id;

    if (c.onPick) {
      c.onPick(r);
    }
    fill(r);
    render(view);
  };

  const reset = () => {
    sel = null;
    fill(null);
    if (c.onPick) {
      c.onPick(null);
    }
    render();
  };

  const ok = (d) => {
    if ((c.required || []).some((p) => !d[p])) {
      toast("Lengkapi semua data terlebih dahulu!", 1);
      return false;
    }
    return true;
  };

  return {
    render,
    reset,
    add() {
      let d = read();
      if (!ok(d)) return;

      d = c.prep ? c.prep(d, null) : d;
      if (!d) return;

      if (!d.id) {
        d.id = String(Date.now());
      }

      const l = c.load();
      if (l.some((x) => x.id === d.id)) {
        return toast("ID sudah digunakan!", 1);
      }

      l.push(d);
      c.save(l);
      reset();
      toast("Data berhasil ditambahkan");
    },
    upd() {
      if (!sel) {
        return toast("Pilih data dari tabel dulu!", 1);
      }

      let d = read();
      if (!ok(d)) return;

      d = c.prep ? c.prep(d, sel) : d;
      if (!d) return;

      const l = c.load();
      const i = l.findIndex((x) => x.id === sel);
      if (i < 0) return;

      if (d.id && d.id !== sel && l.some((x) => x.id === d.id)) {
        return toast("ID sudah digunakan!", 1);
      }

      l[i] = { ...l[i], ...d };
      c.save(l);
      reset();
      toast("Data berhasil diperbarui");
    },
    del() {
      if (!sel) {
        return toast("Pilih data dari tabel dulu!", 1);
      }
      if (!confirm("Hapus data ini?")) return;

      c.save(c.load().filter((x) => x.id !== sel));
      reset();
      toast("Data dihapus");
    },
    search(q) {
      q = q.toLowerCase();
      render(
        c.load().filter((r) => JSON.stringify(r).toLowerCase().includes(q))
      );
    }
  };
}

// ===== Tab =====
const onShow = {
  transaksi: () => T.render(),
  laporan: () => {
    calc();
    L.render();
  },
  pelanggan: () => P.render(),
  pegawai: () => G.render()
};

document.querySelectorAll(".tab").forEach((b) => {
  b.onclick = () => {
    document
      .querySelectorAll(".tab, .panel")
      .forEach((e) => e.classList.remove("active"));
    b.classList.add("active");
    $("tab-" + b.dataset.tab).classList.add("active");

    if (onShow[b.dataset.tab]) {
      onShow[b.dataset.tab]();
    }
  };
});

// ===== 1. Kelola Barang =====
let img = "";

const reindexBarang = (list) =>
  list.map((item, idx) => ({
    ...item,
    id: "B" + String(idx + 1).padStart(3, "0")
  }));

const barang = () => {
  const raw = get("barang");
  const fixed = reindexBarang(raw);
  if (JSON.stringify(raw) !== JSON.stringify(fixed)) {
    put("barang", fixed);
  }
  return fixed;
};

const nextIdBarang = () =>
  "B" + String(barang().length + 1).padStart(3, "0");

const setImg = (v) => {
  img = v || "";
  $("b-prev").src = img;
  $("b-prev").hidden = !img;
  $("b-img").value = "";
};

$("b-img").onchange = (e) => {
  const f = e.target.files[0];
  if (!f) return;

  if (f.size > 300000) {
    e.target.value = "";
    return toast("Ukuran gambar maksimal 300 KB", 1);
  }

  const r = new FileReader();
  r.onload = () => {
    img = r.result;
    $("b-prev").src = img;
    $("b-prev").hidden = false;
  };
  r.readAsDataURL(f);
};

const B = crud({
  fields: {
    id: "b-id",
    nama: "b-nama",
    harga: "b-harga",
    stok: "b-stok",
    satuan: "b-satuan"
  },
  required: ["id", "nama", "harga", "stok"],
  load: barang,
  save: (l) => put("barang", reindexBarang(l)),
  body: $("b-body"),
  prep: (d) => {
    if (d.harga < 0 || d.stok < 0) {
      toast("Harga dan stok tidak boleh minus", 1);
      return false;
    }
    return {
      ...d,
      harga: +d.harga,
      stok: +d.stok,
      gambar: img
    };
  },
  onPick: (r) => {
    setImg(r && r.gambar);
    if (!r) {
      $("b-id").value = nextIdBarang();
    }
  },
  cols: (r) =>
    `<td>${r.gambar ? `<img src="${r.gambar}" alt="">` : "–"}</td>` +
    `<td>${esc(r.id)}</td>` +
    `<td>${esc(r.nama)}</td>` +
    `<td>${rp(r.harga)}</td>` +
    `<td>${r.stok}</td>` +
    `<td>${esc(r.satuan)}</td>`
});

$("b-add").onclick = B.add;
$("b-upd").onclick = B.upd;
$("b-del").onclick = B.del;
$("b-ref").onclick = B.reset;

// ===== 2. Kelola Pelanggan (data dari halaman registrasi) =====
const users = () => {
  const u = get("users");
  let ch = false;
  let m = Math.max(
    0,
    ...u.map((x) => +(/^P(\d+)$/.exec(x.id || "") || [, 0])[1])
  );

  u.forEach((x) => {
    if (!x.id) {
      x.id = "P" + String(++m).padStart(3, "0");
      ch = true;
    }
  });

  if (ch) {
    put("users", u);
  }
  return u;
};

const P = crud({
  fields: {
    id: "p-id",
    nama: "p-nama",
    username: "p-user",
    password: "p-pass"
  },
  required: ["nama", "username", "password"],
  load: () => users().filter((x) => x.kategori === "pelanggan"),
  save: (l) =>
    put("users", [...users().filter((x) => x.kategori !== "pelanggan"), ...l]),
  body: $("p-body"),
  cols: (r) =>
    `<td>${esc(r.id)}</td>` +
    `<td>${esc(r.nama)}</td>` +
    `<td>${esc(r.username)}</td>` +
    `<td>••••••</td>`
});

$("p-ref").onclick = P.reset;
$("p-upd").onclick = P.upd;
$("p-del").onclick = P.del;

// ===== 3. Riwayat Transaksi =====
const T = crud({
  load: () => get("transaksi"),
  save: (l) => put("transaksi", l),
  body: $("t-body"),
  cols: (r) =>
    `<td>${esc(r.idCustomer)}</td>` +
    `<td>${esc(r.tanggal)}</td>` +
    `<td>${esc(r.barang)}</td>` +
    `<td>${r.jumlah}</td>` +
    `<td>${rp(r.hargaTotal)}</td>` +
    `<td>${rp(r.total)}</td>`,
  onRender: (v) => {
    $("t-total").textContent = rp(
      v.reduce((s, r) => s + (+r.total || 0), 0)
    );
  }
});

$("t-cariBtn").onclick = () => T.search($("t-cari").value);
$("t-cari").onkeydown = (e) => {
  if (e.key === "Enter") {
    T.search(e.target.value);
  }
};
$("t-ref").onclick = () => {
  $("t-cari").value = "";
  T.reset();
};
$("t-del").onclick = T.del;

$("t-seed").onclick = () => {
  if (
    get("transaksi").length &&
    !confirm("Tambahkan data contoh ke data yang sudah ada?")
  ) {
    return;
  }

  const d = (n) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);

  put("transaksi", [
    ...get("transaksi"),
    {
      id: "s1" + Date.now(),
      idCustomer: "P001",
      tanggal: d(2),
      barang: "Nugget Ayam",
      jumlah: 2,
      hargaTotal: 60000,
      total: 60000
    },
    {
      id: "s2" + Date.now(),
      idCustomer: "P002",
      tanggal: d(1),
      barang: "Sosis Sapi",
      jumlah: 3,
      hargaTotal: 75000,
      total: 75000
    },
    {
      id: "s3" + Date.now(),
      idCustomer: "P001",
      tanggal: d(0),
      barang: "Bakso Ikan",
      jumlah: 1,
      hargaTotal: 25000,
      total: 25000
    }
  ]);

  T.render();
  toast("Data contoh ditambahkan");
};

// ===== 4. Laporan =====
const pemasukan = () =>
  get("transaksi").reduce((s, r) => s + (+r.total || 0), 0);

const calc = () => {
  const m = pemasukan();
  $("l-masuk").value = rp(m);
  $("l-laba").value = rp(m - (+$("l-keluar").value || 0));
};

$("l-keluar").oninput = calc;

const L = crud({
  fields: {
    pengeluaran: "l-keluar",
    keterangan: "l-ket",
    tanggal: "l-tgl"
  },
  required: ["pengeluaran", "keterangan", "tanggal"],
  load: () => get("laporan"),
  save: (l) => put("laporan", l),
  body: $("l-body"),
  prep: (d) => {
    const m = pemasukan();
    const k = +d.pengeluaran;

    if (k < 0) {
      toast("Pengeluaran tidak boleh minus", 1);
      return false;
    }

    return {
      ...d,
      pengeluaran: k,
      pemasukan: m,
      laba: m - k
    };
  },
  onPick: (r) => {
    if (r) {
      $("l-masuk").value = rp(r.pemasukan);
      $("l-laba").value = rp(r.laba);
    } else {
      calc();
    }
  },
  cols: (r) =>
    `<td>${rp(r.pemasukan)}</td>` +
    `<td>${rp(r.pengeluaran)}</td>` +
    `<td>${esc(r.keterangan)}</td>` +
    `<td>${esc(r.tanggal)}</td>` +
    `<td>${rp(r.laba)}</td>`
});

$("l-add").onclick = L.add;
$("l-upd").onclick = L.upd;
$("l-del").onclick = L.del;
$("l-ref").onclick = () => {
  L.reset();
  calc();
};
$("l-print").onclick = () => window.print();

// ===== 5. Kelola Akun Pegawai (Owner maksimal 1 akun) =====
const syncJabatanOwner = (editId = null) => {
  const selJab = $("g-jab");
  if (!selJab) return;

  const ownerSudahAda = get("pegawai").some(
    (x) =>
      String(x.jabatan || "").toLowerCase() === "owner" &&
      x.id !== editId
  );

  const optOwner = [...selJab.options].find(
    (o) =>
      o.value.toLowerCase() === "owner" ||
      o.textContent.toLowerCase().includes("owner")
  );

  if (optOwner) {
    optOwner.disabled = ownerSudahAda;
    optOwner.textContent = ownerSudahAda ? "Owner (Sudah Terisi)" : "Owner";
  }

  if (ownerSudahAda && !editId && selJab.value.toLowerCase() === "owner") {
    const optAktif = [...selJab.options].find((o) => !o.disabled);
    if (optAktif) {
      selJab.value = optAktif.value;
    }
  }
};

const G = crud({
  fields: {
    id: "g-id",
    nama: "g-nama",
    username: "g-user",
    password: "g-pass",
    jabatan: "g-jab"
  },
  required: ["id", "nama", "username", "password"],
  load: () => get("pegawai"),
  save: (l) => put("pegawai", l),
  body: $("g-body"),
  prep: (d, editId) => {
    const l = get("pegawai");
    const isOwner = String(d.jabatan || "").toLowerCase() === "owner";
    const ownerSudahAda = l.some(
      (x) =>
        String(x.jabatan || "").toLowerCase() === "owner" &&
        x.id !== editId
    );

    if (isOwner && ownerSudahAda) {
      toast("Akun Owner sudah ada! Jabatan Owner hanya boleh 1 akun.", 1);
      return false;
    }

    const usernameDipakai =
      l.some(
        (x) =>
          x.username.toLowerCase() === d.username.toLowerCase() &&
          x.id !== editId
      ) ||
      get("users").some(
        (u) => u.username.toLowerCase() === d.username.toLowerCase()
      );

    if (usernameDipakai) {
      toast("Username sudah digunakan akun lain!", 1);
      return false;
    }

    return d;
  },
  onPick: (r) => syncJabatanOwner(r ? r.id : null),
  onRender: (_, editId) => syncJabatanOwner(editId),
  cols: (r) =>
    `<td>${esc(r.id)}</td>` +
    `<td>${esc(r.nama)}</td>` +
    `<td>${esc(r.username)}</td>` +
    `<td>••••••</td>` +
    `<td>${esc(r.jabatan)}</td>`
});

$("g-add").onclick = G.add;
$("g-upd").onclick = G.upd;
$("g-del").onclick = G.del;
$("g-cariBtn").onclick = () => G.search($("g-cari").value);
$("g-cari").onkeydown = (e) => {
  if (e.key === "Enter") {
    G.search(e.target.value);
  }
};
$("g-ref").onclick = () => {
  $("g-cari").value = "";
  G.reset();
};
$("g-print").onclick = () => window.print();

// ===== Tampilan awal =====
B.reset();
G.reset();
calc();