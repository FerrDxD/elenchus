# Status Temuan Audit

Peta status untuk setiap temuan di `docs/ROADMAP-AUDIT.md`. Diperbarui setiap
kali gelombang kerja selesai; status hanya berubah kalau ada bukti, bukan karena
kode "kelihatan sudah benar".

Status yang dipakai:

- **fixed** — ada perubahan kode + test/pemeriksaan yang menjaganya.
- **partial** — bagian tertentu sudah dibereskan, sisanya masih terbuka.
- **needs validation** — butuh bukti runtime/lingkungan yang tidak bisa
  dihasilkan dari repo ini.
- **open** — belum dikerjakan.

Terakhir diperbarui: 2026-12-10 (gelombang pertama: M0 → M1 → M2; M3 loop belajar; M5 aksesibilitas; M4 game feel; M6 data/privasi).

## Ringkasan

| Temuan | Status | Bukti |
|---|---|---|
| F-01 kabel invalid lolos validasi | **fixed** | `src/engine/graph.ts`, `src/engine/graph.test.ts`, `src/engine/validator.test.ts` (sweep 78 level dengan papan kosong) |
| F-02 progres rusak mematikan startup | **fixed** | `src/lib/progress-storage.ts` + 11 test; `progressStore` fallback in-memory |
| F-03 koneksi tanpa semantik port | **partial** | Arity/arah/jumlah input ditegakkan di `graph.ts`; UI masih memilih dua node (belum ada port eksplisit) |
| F-04 par/ticks menyesatkan | **fixed** | `componentsUsed` + `depth` menggantikan `ticks`; label "Kedalaman Logika" |
| F-05 hapus kabel & undo/redo tidak ada | **fixed** | Kabel bisa dipilih/dihapus, undo/redo + reset, test reducer |
| F-06 tidak ada test aplikasi | **fixed** | 80 kasus di 8 berkas (`vitest` dev-only, termasuk 18 kasus gerbang kontras di `src/theme.test.ts`), CI `.github/workflows/ci.yml` |
| F-07 aksesibilitas papan | **fixed** (pass NVDA/VoiceOver langsung masih disarankan) | Keyboard penuh termasuk penempatan (cursor papan), Circuit Outline teks, node tetap tak terhapus, kontras terukur `theme.test.ts`, nol warning svelte-check termasuk suppression beralasan |
| F-08 umpan balik belajar dangkal | **fixed** (evaluasi pemain terbuka) | Objective per level, tabel semua kasus (harapan vs hasil), hint 3 tahap, miskonsepsi, refleksi, mode latihan — lihat catatan M3 di bawah |
| F-09 dokumentasi tidak konsisten | **fixed** | 78 level di README/ARCHITECTURE, versi 2.0.0 di `SECURITY.md` (dinaikkan dari 0.1.0 oleh keputusan pemilik, lihat D-01) |
| S-01 permukaan data kecil | **fixed** (inventori + notice) | `PRIVACY.md`: 3 kunci storage sebagai allowlist, retensi & jalur hapus; notice tampil di menu level |
| S-02 kelulusan client-side | **open** (bersyarat, diterima) | Keputusan D-09: tanpa reward/ranking dampak tetap lokal; validasi server jadi prasyarat bila itu berubah |
| S-03 security policy | **fixed** | `SECURITY.md` versi 2.0.x + ekspektasi acknowledgment 7 hari |
| S-04 kontrol deployment | **needs validation** | Checklist header ada di `PRIVACY.md`; verifikasi hosting tetap milik pemilik deployment. `npm audit --omit=dev` = 0 adalah himpunan kosong (tidak ada dependensi runtime) |

## Gelombang verifikasi — 2026-12-10

Dokumen lengkap: `docs/VERIFICATION-2026-12-10.md`. Verifikasi statis atas dua
commit gelombang pertama (`b60d077`, `39cd831`); tidak ada kode yang diubah saat
verifikasi, hanya ditambah token dan gerbang kontras setelahnya.

| Temuan verifikasi | Status | Bukti |
|---|---|---|
| V-01 empat token dipakai tanpa definisi | **fixed** | `--color-destructive`, `--color-on-accent`, `--color-muted-foreground`, `--text-color` ada di `src/app.css` `:root`; `src/theme.test.ts` gagal kalau ada token yang hilang |
| V-02 `prefers-reduced-motion` tidak ada | **fixed** | satu blok `@media (prefers-reduced-motion: reduce)` di `src/app.css` mematikan loop tak terbatas dan mempercepat transisi |
| V-03 node INPUT/OUTPUT bawaan bisa dihapus | **open** | `Grid.svelte` masih menghapus node fokus apa pun; engine benar menyebut `misplaced-fixed-node`, tapi pemain tak dapat penjelasan |
| V-04 `t()` dengan cast `as any` | **open** | `App.svelte:183`, `LevelSelect.svelte:89`; perlu test `group.*` seperti pola `error.*` di `i18n.test.ts` |
| V-05 `result.ticks` mati + `par.maxTicks` berubah arti | **open** | `par.maxTicks` kini berarti par depth (`ResultPanel.svelte:43`) dan belum dicatat di `DECISIONS.md` |
| Kontras `--color-secondary` 4.22:1 | **fixed** | `--color-secondary` → `#A78BFA` (6.55:1); digate di `src/theme.test.ts` |
| Kabel nonaktif ≈1.4:1 | **fixed** | token `--wire-idle` (`rgba(14,165,233,0.65)`, 3.42:1) dipakai `Wire.svelte`; digate pada lantai 3:1 |

Catatan yang mengoreksi catatan lama: baris S-04 "`npm audit --omit=dev` = 0"
tidak bermakna sebagai bukti higiene karena `package.json` tidak punya
dependensi runtime sama sekali — yang diaudit himpunan kosong. Tulisan yang
benar: tidak ada dependensi runtime; semua advisory yang tersisa adalah
tooling build yang tidak dikirim ke bundel browser.

## Catatan per temuan

### F-01 / F-03 — validasi struktur

`buildCircuitGraph()` mengembalikan `{ graph: null, issues }` bila ada satu saja
masalah: id ganda, kabel ke node yang tidak ada, self-loop, koneksi ganda, `ioId`
tak dikenal, komponen yang tidak ditawarkan level, `INPUT` yang punya kabel
masuk, arity salah, dan siklus. Validator tidak pernah menilai bit dari graf
`null`.

Yang **belum** selesai dari F-03: model port belum eksplisit di UI. Pemain masih
memilih "node sumber → node tujuan", bukan "port keluaran → port masukan".
Kontrak arity membuat hasilnya benar (tidak bisa lagi menyambung dua kabel ke
`NOT`), tetapi pengalaman menyambung belum menjelaskan port. Itu pekerjaan M3/M4.

### F-07 — aksesibilitas (M5 selesai 2026-12-10)

- Node dan kabel: `role="button"` fokus, `aria-label` deskriptif (label level
  untuk I/O + penanda `fixed`), `aria-pressed`, `Enter`/`Space`,
  `Delete`/`Backspace`, focus ring yang digambar untuk SVG (tak bisa
  `outline`). Kabel: area klik 24px + rect pembatas.
- **Keyboard penuh**: container papan bisa difokus; tombol panah memindahkan
  cursor sel (digambar putus-putus, diumumkan `aria-live` berisi kolom/baris/
  isi sel), `Enter` menempatkan gerbang terpilih atau memulai/melanjutkan
  kabel, `Delete` menghapus isi sel. Terverifikasi di browser: `t_and`
  diselesaikan murni keyboard (fokus pindah lewat tombol, penempatan,
  3 kabel, eksekusi) sampai `passed`.
- **Circuit Outline** (`CircuitOutline.svelte`): struktur rangkaian sebagai
  daftar teks — komponen dengan tipe, label, posisi kolom/baris, dan tombol
  hapus (node tetap diganti lencana `FIXED`), kabel dengan pilih/hapus.
- **Node tetap**: reducer menolak menghapus INPUT/OUTPUT seed; UI menampilkan
  penjelasan, bukan kegagalan diam-diam saat eksekusi.
- **Non-warna**: kabel terpilih melebar + putus-putus; cursor putus-putus;
  baris hasil `✓`/`✗` + teks SR; node tetap berlabel teks.
- **Kontras**: pasangan teks ≥4.5:1 dan grafik papan ≥3:1 diukur dan dijaga
  `src/theme.test.ts` (18 kasus). Token yang hilang (V-01 di dokumen
  verifikasi) sudah didefinisikan di `src/app.css` dan dijaga test yang sama
  agar setiap `var(--…)` yang dirujuk pasti ada.
- **Reduced motion**: satu blok `prefers-reduced-motion` di `app.css`
  menonaktifkan animasi tak hingga dan transisi.
- **Reflow**: tidak ada overflow horizontal halaman pada 720×450 (≈200% zoom),
  390×844, dan 1440×900; papan scroll di containernya sendiri.
- **Suppression**: `npm run check` melaporkan 0 warning. Dua `svelte-ignore`
  di container papan (tabindex + interaksi pada elemen non-interaktif)
  beralasan di komentar sumbernya: pola roving-cursor memang butuh itu, dan
  setiap operasinya punya jalur setara lewat tombol per-node dan Outline.

Belum: pass langsung dengan NVDA/VoiceOver oleh manusia. Struktur a11y tree
Chrome + playthrough keyboard adalah bukti terkuat yang bisa dihasilkan di
lingkungan ini; jangan klaim sertifikasi AA sebelum itu.

### F-08 — umpan balik (M3 selesai 2026-12-10)

`ResultPanel` membedakan `invalid` (kode alasan yang bisa diterjemahkan),
`incorrect`, dan `passed` (komponen terpakai + kedalaman vs par, dengan
penjelasan metrik). M3 menambahkan loop belajar lengkapnya:

- **Objective + konsep per level** (`src/engine/learning.ts`): fungsi yang
  diminta level diidentifikasi dari tanda tangan tabel kebenarannya (20
  konsep: gerbang dasar, implikasi, mayoritas, paritas, mux, gerbang
  tergerbang), lalu paket belajarnya — prinsip, miskonsepsi umum, bukti
  belajar yang diharapkan — diambil dari tabel konsep. Tidak ada konten
  yang ditulis per level; ubah test case level dan paketnya ikut berubah.
- **Feedback per kasus**: hasil `incorrect` menampilkan tabel semua kasus
  (input, harapan, hasil, ✓/✗) dan menandai baris yang gagal.
- **Hint bertahap** (`LearningPanel`, dibuka satu per satu): 1) prinsip
  konsep, 2) kasus pembeda untuk dilacak (kasus gagal bila ada, jika tidak
  baris output-1 dengan input tinggi paling sedikit — batas antara fungsi
  target dan jalan pintas), 3) petunjuk struktur dalam batas par level.
  Jawaban penuh tidak pernah ditampilkan.
- **Miskonsepsi** ditampilkan setelah percobaan gagal.
- **Refleksi** setelah lulus, plus mode latihan tanpa penalti: hasil lulus
  dalam mode latihan tidak menulis progres (terverifikasi di browser:
  `t_and` lulus dalam latihan, tetap `Pending`, storage tanpa `t_and`).

Yang masih terbuka dari kriteria keluar M3: evaluasi nyata bahwa pemain bisa
menjelaskan strateginya butuh pengujian pemain, bukan test otomatis. Test
`learning.test.ts` (31 kasus) + `i18n.test.ts` menjaga kelengkapan paket untuk
ke-78 level di kedua bahasa.

### M4 — game feel (selesai 2026-12-10)

- **Preview koneksi live**: saat menggambar kabel, warna garis + ring target +
  chip teks (`preview.*`) menyatakan valid / sudah penuh / duplikat / diri
  sendiri, memakai aturan yang sama dengan validator (`wire-preview.ts`
  membaca `GATE_ARITY`). Diverifikasi di browser untuk ketiga keadaan.
- **Highlight jalur sinyal**: setelah EXECUTE, semua node/kabel yang bisa
  memengaruhi output (reverse-reachable dari OUTPUT) menyala; cabang yang
  tidak menuju output tidak. Hilang otomatis saat papan diedit.
- **Penyelesaian**: pulsa cahaya satu kali pada papan saat lulus (patuh
  reduced-motion), dan tombol PROCEED kini lanjut ke level berikutnya dalam
  kampanye (grup sama, lalu grup berikutnya), bukan kembali ke menu.
- **Opsi**: toggle Suara (isyarat WebAudio tersintesis, tanpa aset, default
  mati) dan Kurangi Gerakan di panel SETTINGS; keduanya persisten di
  `localStorage`. Tidak ada streak/timer/reward loop.
- **Layout**: target sentuh tombol outline ≥36px; tidak ada overflow
  horizontal pada viewport teruji (lihat F-07).

### M6 — data, privasi, keamanan (selesai dari sisi repo 2026-12-10)

`PRIVACY.md` adalah inventaris data + privacy notice: tiga kunci
`localStorage` sebagai allowlist (`elenchus_progress`, `elenchus_sound`,
`elenchus_reduce_motion`), isi papan tidak pernah disimpan, jalur hapus
dinyatakan per kunci, dan daftar data terlarang sampai review berikutnya.
Keputusan **offline-only** dicatat sebagai D-09 beserta alasan dan pemicu
peninjauan ulang; boundary kepercayaan (S-02: client-side completion tidak
boleh menopang reward/ranking/sertifikat) ditulis eksplisit. Notice
pengguna akhir tampil di menu level. `SECURITY.md` kini juga merangkum
postur keamanan dan menautkan inventaris ini.

Yang tersisa di luar repo: verifikasi header/HTTPS di hosting nyata
(checklist di `PRIVACY.md`), dan perbaikan advisory build-time yang
terblokir `EALLOWREMOTE`. Pertanyaan produk §6 roadmap (audiens, bukti
formal, kebutuhan telemetry) tetap keputusan pemilik — jawaban itulah yang
membuka M7–M9, bukan pekerjaan kode.

### S-04 — dependency

`npm audit --omit=dev` → **0 vulnerabilities**. Tiga advisory high yang tersisa
(`vite`, `devalue`, `source-map-js`) semuanya jalur dev/tooling, bukan runtime
yang dikirim ke browser. Perbaikannya diblokir di lingkungan ini karena
`npm config` menonaktifkan fetch paket remote (`EALLOWREMOTE`), jadi akan
dikerjakan saat ada akses registry:

```powershell
npm audit fix
npm test; npm run check; npm run build
```

Header hosting (CSP, HSTS, `X-Content-Type-Options`, `Referrer-Policy`) tetap
**needs validation** karena tidak bisa dibuktikan dari repo.
