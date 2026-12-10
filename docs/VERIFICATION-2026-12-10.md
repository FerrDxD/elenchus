# Verifikasi Gelombang Pertama (M0 → M1 → M2)

**Tanggal:** 2026-12-10  
**Yang diverifikasi:** commit `39cd831` (`docs: record architecture decisions, quality bar and audit status`) di atas `b60d077` (`feat: reject malformed circuits and harden progress storage`), working tree bersih.  
**Metode:** pembacaan source saja. Tidak ada kode yang diubah, tidak ada perintah build/test dijalankan.  
**Status:** verifikasi statis; bukan bukti runtime.

Kenapa tidak menjalankan `npm test` / `npm run check` / `npm run build`: lingkungan kerja ini tidak menyediakan sandbox OS terisolasi (jaringan terbatas, lingkungan kosong, target read-only, batas resource) yang menjadi syarat menjalankan proses yang dikendalikan repo. Karena itu semua angka di `docs/QUALITY-BAR.md` dan `docs/AUDIT-STATUS.md` yang berasal dari eksekusi WAJIB dianggap **klaim yang belum diverifikasi ulang**, kecuali yang saya hitung sendiri dari source (lihat §2).

---

## 1. Hasil per kriteria exit

| Milestone | Kriteria exit | Verdict | Bukti |
|---|---|---|---|
| **M0** baseline | katalog konten terhitung, versi dukung benar, CI test aplikasi ada | **lulus** (statis) | `src/data/catalog.ts` + `catalog.test.ts`; `package.json` `0.1.0`; `SECURITY.md` `0.1.x`; `.github/workflows/ci.yml` menjalankan check/test/build |
| **M1** engine | tidak ada rangkaian invalid yang lulus; invalid dibedakan dari incorrect | **lulus** (statis) | `src/engine/graph.ts` → `graph: null` untuk setiap isu; `validator.ts` tidak pernah mengevaluasi graf null; `types.ts` `ValidationStatus` |
| **M2** progres | parser defensif, migrasi, reset sadar pengguna | **lulus** (statis) | `src/lib/progress-storage.ts` tidak pernah melempar; `progress.svelte.ts` membungkus `setItem`/`removeItem` dalam try/catch; `LevelSelect.svelte` reset dua langkah |
| **M2** editing | hapus kabel, undo/redo, reset | **lulus** (statis) | `circuit-state.ts` reducer murni; `circuit.svelte.ts` snapshot history; `Grid.svelte` hit band 24px + keyboard Delete/Backspace |
| **M1/M2** regresi | test menjaga setiap aturan | **lulus** (statis) | 62 test di 7 berkas, satu test per kode isu, sweep 78 level dengan papan kosong |

---

## 2. Angka yang saya hitung ulang sendiri dari source

| Klaim repo | Hasil verifikasi | Cocok? |
|---|---|---|
| 62 test di 7 berkas (`QUALITY-BAR.md`) | `grep -cE '^\s*it\('` = **62**; rincian graph 16, simulator 9, validator 9, catalog 2, storage 11, reducer 10, i18n 5 | ✅ persis |
| 78 level, split 8 / 50 / 20 (`DECISIONS.md` D-02) | 78 `"id"`, 78 `maxTicks`, 78 `availableComponents` yang semuanya memuat `WIRE`, 20 level dengan `in3` | ✅ |
| Gerbang Dasar = `gd_0` … `gd_49` (`DECISIONS.md` D-02) | Sebenarnya `gd_0`…`gd_47` (order 1–48) lalu **`gd_extra_1`** (order 49) dan **`gd_extra_2`** (order 50) | ❌ **salah** |
| `par.maxTicks` belum pernah dibaca (audit awal F-04) | Sekarang dibaca: `ResultPanel.svelte:43` membandingkan `result.depth` dengan `level.par.maxTicks` | ⚠️ perubahan belum dicatat di `DECISIONS.md` |

Detail `gd_extra_1`/`gd_extra_2`: keduanya level nyata (`gd_extra_1` label output `A -> B`, tabel kebenaran implikasi A→B) dengan order 49 dan 50, jadi kontrak katalog lolos dan unlock chain aman. Masalahnya hanya penamaan dan dokumentasi — tapi `DECISIONS.md` menyebut dirinya sumber kebenaran katalog, dan baris itu tidak benar.

---

## 3. Temuan baru (belum tercatat di AUDIT-STATUS)

### V-01 — Empat token warna dipakai tetapi tidak pernah didefinisikan · **P0**

Bukti: `--color-destructive`, `--color-muted-foreground`, `--color-on-accent`, `--text-color` muncul di `LevelSelect.svelte`, `ResultPanel.svelte`, `ComponentPalette.svelte`, `App.svelte`, `Node.svelte`, tetapi **tidak ada di `src/app.css`** (`:root` hanya mendefinisikan 13 token) maupun `index.html` maupun CSS aplikasi lain. Satu-satunya definisi di repo ada di `.agents/skills/design-system/templates/design-tokens-starter.json`, yaitu template tooling agent, bukan CSS aplikasi.

Akibat menurut aturan CSS (properti dengan `var()` yang menunjuk custom property tak ada → *invalid at computed-value time*):

| Pemakaian | Properti | Warisan | Hasil nyata |
|---|---|---|---|
| `text-[var(--color-destructive)]` | `color` | diwarisi | teks invalid/terkunci/coret memakai warna induk (`#F8FAFC`), bukan merah |
| `bg-[var(--color-destructive)]` | `background-color` | tidak diwarisi | nilai awal `transparent` → **titik status di `ResultPanel.svelte:29` dan `LevelSelect.svelte:65` tidak terlihat** |
| `border-[var(--color-destructive)]` | `border-color` | diwarisi | sama dengan warna teks |
| `fill="var(--text-color)"` (`Node.svelte:19,25,29,33,42`) | `fill` | diwarisi | jatuh ke nilai awal `black` di atas `--node-bg` gelap |
| `text-[var(--color-on-accent)]` (`ResultPanel.svelte:46`) | `color` | diwarisi | lencana "par tercapai" memakai `#F8FAFC` di atas amber |

Dua angka kontras yang bisa dihitung sekarang (luminansi relatif WCAG, linearisasi sRGB):

- Lencana par tercapai: `#F8FAFC` (L=0.954) di atas `--color-accent` `#F59E0B` (L=0.439) → **≈2.05:1**. Lantai AA 4.5:1. **Gagal.**
- Label gerbang dan io-id node: `black` di atas komposit `--node-bg` ≈ `#0F172A` (L=0.0088) → **≈1.18:1**. **Gagal.** Glyph `&`, `≥`, `=1` serta label `A`/`B` pada INPUT/OUTPUT praktis tak terbaca.

Kenapa ini P0 dan bukan bagian dari "kontras belum diukur": `QUALITY-BAR.md` menyatakan kontras belum diukur, yang benar, tetapi masalah di sini bukan pengukuran yang belum dilakukan — token-nya tidak ada. Seluruh bahasa visual kegagalan yang dibangun di gelombang ini (tiga status hasil, pesan `invalid`/`incorrect`, titik status, lencana par) tidak punya warna. Perbaikannya kecil: definisikan keempat token di `src/app.css` `:root`, lalu ukur pasangan yang memakainya. Efek pada `--color-muted-foreground` lebih ringan (konskuensinya teks sekunder menjadi secerah teks utama — hilangnya hierarki, bukan kegagalan kontras).

### V-02 — `prefers-reduced-motion` tidak ada sama sekali · **P1**

`grep prefers-reduced-motion src` → 0 hasil. Empat animasi tak terbatas terkirim tanpa cabang: `animate-scanline` (2s linear infinite, `app.css`), `animate-pulse-fast` (0.5s infinite, dipakai overlay MENGANALISIS di `App.svelte:336,341`), `animate-pulse` Tailwind (titik status di `LevelSelect` dan `ResultPanel`), dan `animate-spin`. Ini pekerjaan M5, tetapi sebaiknya dicatat sekarang supaya tidak hilang di antara temuan lain.

### V-03 — Node INPUT/OUTPUT bawaan level bisa dihapus pemain · **P1**

`Grid.svelte:activateNode()` menghapus node apa pun ketika tidak ada alat terpilih, termasuk node INPUT/OUTPUT yang di-seed dari definisi level. Mesin sekarang menjawab `misplaced-fixed-node` (`graph.ts:106-121`) — benar — tetapi pemain tidak punya penjaga maupun penjelasan, dan satu klik Enter pada node fokus bisa mematahkan papan. Pemulihan hanya lewat undo atau ATUR ULANG. Arah perbaikan: node fixed tidak bisa dihapus (atau penghapusannya menerima konfirmasi + penjelasan), bukan diam-diam menambah kasus `invalid`.

### V-04 — `t()` dipanggil dengan cast `as any` · **P2**

`App.svelte:183` dan `LevelSelect.svelte:89` memakai `` t(`group.${level.group}` as any) ``. `t()` punya fallback aman (mengembalikan kunci itu sendiri), jadi bukan bug runtime, tetapi cast mematikan pemeriksaan tipe: menambah grup baru tanpa kunci `group.*` tidak akan menggagalkan CI. Pola yang sama sudah dipakai untuk `error.*` di `i18n.test.ts:33`, jadi tinggal ditiru.

### V-05 — `result.ticks` mati, `par.maxTicks` berubah arti tanpa dicatat · **P2**

Kunci `result.ticks` masih ada di kedua locale (`i18n.ts:37` dan `:119`) tetapi tidak dirender lagi — sisa dari metrik yang dihapus. Lebih penting: `par.maxTicks` dulu tidak dibaca kode mana pun, sekarang dipakai sebagai acuan **depth** di `ResultPanel.svelte:43` dengan label "Kedalaman Logika". Itu keputusan desain yang masuk akal (single-WIRE chain = depth 1, `t_wire` punya `maxTicks: 1`), tapi tidak ada di `docs/DECISIONS.md`. Sebaiknya dicatat supaya tidak "diputuskan ulang" oleh siapa pun yang mengubah katalog level.

---

## 4. Klaim repo yang belum bisa saya verifikasi

Semua ini berasal dari eksekusi yang tidak saya saksikan, jadi biarkan berstatus klaim sampai dijalankan ulang di lingkungan yang sesuai (CI sudah menyediakan jalurnya):

| Klaim | Sumber | Cara membuktikan |
|---|---|---|
| `svelte-check` 0 error, 0 warning | `QUALITY-BAR.md` | `npm run check` |
| 62 test semua lulus | `AUDIT-STATUS.md` | `npm test` |
| Bundel 137 kB / ~32 kB gzip, CSS 67 kB / ~12 kB gzip | `QUALITY-BAR.md` | `npm run build` (Vite mencetak ukuran) |
| `npm audit --omit=dev` = 0 | `AUDIT-STATUS.md` S-04 | `npm audit --omit=dev` |

Catatan penting soal baris terakhir: `package.json` **tidak punya satu pun dependensi runtime** — seluruh entri ada di `devDependencies`. Jadi "0 kerentanan pada `--omit=dev`" audit himpunan kosong, bukan bukti higiene. Pemaparan rantai pasokan yang nyata adalah tooling build (Vite dan turunannya), yang memang tidak dikirim ke bundel browser. `AUDIT-STATUS.md` sebaiknya menuliskan persis seperti itu: **tidak ada dependensi runtime; semua advisory adalah build-time**. Lebih informatif daripada angka 0 yang terlihat seperti hasil audit.

Sisa blocker yang tercatat di `AUDIT-STATUS.md` (`EALLOWREMOTE` memblokir `npm audit fix`) memang tidak bisa diselesaikan di sini; itu butuh akses registry.

---

## 5. Rekomendasi urutan perbaikan

1. **V-01 (P0)** — tambahkan keempat token ke `:root` di `src/app.css`, lalu ukur pasangan `destructive`-on-`background`, `on-accent`-on-`accent`, dan `text-color`-on-`node-bg`; catat angka di `QUALITY-BAR.md`. Ini sekaligus membuka M5 karena token-nya belum ada untuk diukur.
2. **V-05** — hapus kunci `result.ticks` yang mati, dan catat di `DECISIONS.md` bahwa `par.maxTicks` kini berarti par depth.
3. **V-04** — tambah test `group.*` di `i18n.test.ts` supaya cast `as any` tidak lagi menyembunyikan kunci hilang.
4. **V-03** — jadikan node INPUT/OUTPUT tidak bisa dihapus lewat interaksi papan; tambahkan penjelasan bila pemain mencoba.
5. **V-02 + `gd_extra_*`** — masukkan ke M5 dan M3: satu cabang `prefers-reduced-motion` untuk keempat animasi, dan rapikan nomenklatur `gd_extra_1`/`gd_extra_2` (migrasi id, bukan rename langsung, karena id adalah kunci progres) sambil memperbaiki baris `DECISIONS.md` D-02.

Tidak ada yang perlu diubah di mesin simulasi, validator, storage, reducer, katalog, atau CI: bagian itu sudah sesuai dengan kontrak yang dokumennya klaim, dan masing-masing punya test yang menjaga.