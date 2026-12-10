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

Terakhir diperbarui: 2026-12-10 (gelombang pertama: M0 → M1 → M2).

## Ringkasan

| Temuan | Status | Bukti |
|---|---|---|
| F-01 kabel invalid lolos validasi | **fixed** | `src/engine/graph.ts`, `src/engine/graph.test.ts`, `src/engine/validator.test.ts` (sweep 78 level dengan papan kosong) |
| F-02 progres rusak mematikan startup | **fixed** | `src/lib/progress-storage.ts` + 11 test; `progressStore` fallback in-memory |
| F-03 koneksi tanpa semantik port | **partial** | Arity/arah/jumlah input ditegakkan di `graph.ts`; UI masih memilih dua node (belum ada port eksplisit) |
| F-04 par/ticks menyesatkan | **fixed** | `componentsUsed` + `depth` menggantikan `ticks`; label "Kedalaman Logika" |
| F-05 hapus kabel & undo/redo tidak ada | **fixed** | Kabel bisa dipilih/dihapus, undo/redo + reset, test reducer |
| F-06 tidak ada test aplikasi | **fixed** | 62 test di 7 berkas, `vitest` dev-only, CI `.github/workflows/ci.yml` |
| F-07 aksesibilitas papan | **partial** | Fokus, `role`, `aria-pressed`, keyboard, hit band 24px; audit AT runtime belum |
| F-08 umpan balik belajar dangkal | **partial** | Kasus gagal + nilai harapan/aktual ditampilkan; hint berjenjang belum |
| F-09 dokumentasi tidak konsisten | **fixed** | 78 level di README/ARCHITECTURE, versi 0.1.0 di `SECURITY.md` |
| S-01 permukaan data kecil | **open** (dijaga) | Tanpa akun/analytics; privacy notice belum ada |
| S-02 kelulusan client-side | **open** (bersyarat) | Tidak ada reward/ranking, jadi dampak tetap lokal |
| S-03 security policy | **fixed** | `SECURITY.md` versi 0.1.x + ekspektasi acknowledgment 7 hari |
| S-04 kontrol deployment | **needs validation** | `npm audit --omit=dev` = 0; header hosting belum bisa diperiksa dari repo |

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

### F-07 — aksesibilitas

Sudah: setiap node dan kabel adalah `role="button"` yang bisa difokus, punya
`aria-label`, `aria-pressed`, handler `Enter`/`Space`, `Delete`/`Backspace`, dan
focus ring. Kabel punya area klik 24px + rect pembatas supaya bisa diketuk dan
difokus. Status progres diumumkan lewat `aria-live`.

Belum: pengukuran kontras warna, uji screen reader nyata, dan urutan fokus yang
panjang di papan besar. `docs/QUALITY-BAR.md` menyatakan ini eksplisit sebagai
kerja M5, jadi jangan klaim AA sebelum ada hasil audit.

### F-08 — umpan balik

`ResultPanel` sekarang membedakan `invalid` (kode alasan yang bisa
diterjemahkan), `incorrect` (indeks kasus gagal + nilai harapan vs aktual), dan
`passed` (komponen terpakai + kedalaman vs par). Hint berjenjang, penjelasan
konsep, dan refleksi akhir level belum ada.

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
