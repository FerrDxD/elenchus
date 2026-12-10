# Elenchus — Audit Codebase & Roadmap Milestone

**Tanggal:** 2026-12-10  
**Basis audit:** source yang tersedia pada commit `882b0e507ec5274747cd93b877e67a348bd0443e`; working tree mempunyai file lokal tak terlacak `Elenchus-Mobile.figcraft` dan `docs/design/`. Keduanya tidak diubah; FigCraft tidak diaudit sebagai bukti implementasi aplikasi.  
**Status:** audit source awal dan roadmap; bukan sertifikasi keamanan, uji penetrasi, atau validasi runtime.

## Ringkasan eksekutif

Elenchus adalah prototipe game puzzle logika berbasis browser: Svelte 5, TypeScript, Vite, Tailwind, katalog level lokal, mesin simulasi di client, dan progres di `localStorage`. Belum tampak backend, akun, database, sinkronisasi, atau layanan analitik pada source aplikasi yang ditinjau. Saat ini produk lebih tepat disebut game edukasi single-player daripada platform edtech lengkap.

Fondasi ide produknya menarik: pemain membangun rangkaian gerbang logika untuk memenuhi tabel kebenaran. Namun sebelum menambah akun, leaderboard, atau fitur live-ops, prioritasnya adalah menjamin aturan permainan benar, menjelaskan pembelajaran, menyediakan pengujian regresi, dan membuat interaksi dapat digunakan oleh semua pemain. Gamifikasi tanpa validasi belajar dan kebenaran simulator hanya mempercantik pengalaman yang hasilnya belum dapat dipercaya.

**Prioritas keseluruhan:**

1. Kunci kebenaran simulator, aturan validasi, dan integritas progres.
2. Tambahkan test suite dan quality gates sebelum memperluas fitur.
3. Perbaiki loop belajar: tujuan, umpan balik diagnostik, hint bertahap, dan refleksi.
4. Tingkatkan game feel dan UX mobile/keyboard tanpa mengorbankan aksesibilitas.
5. Tetapkan keputusan privasi dan threat model sebelum mengumpulkan data atau membuat akun.
6. Tambahkan backend/multi-user hanya jika kebutuhan produk dan kepemilikan data sudah jelas.

## 1. Cakupan dan batas bukti

### Ditinjau

- Arsitektur dan deskripsi produk dalam `README.md` serta `docs/ARCHITECTURE.md`.
- `src/App.svelte`, `src/components/{Grid,LevelSelect,ComponentPalette,ResultPanel,Node,Wire}.svelte`.
- `src/engine/{types,simulator,validator}.ts`, `src/data/levels.ts`.
- `src/lib/{circuit.svelte,progress.svelte,i18n}.ts`.
- `package.json`, `SECURITY.md`, dan arah desain mobile yang sudah ada di `docs/design/elenchus-mobile-direction.md` sebagai konteks desain, bukan bukti implementasi UI.

### Tidak diverifikasi

- Aplikasi yang berjalan di browser, behavior screen reader/keyboard/touch, performa pada perangkat, dan hasil visual aktual.
- Build, type-check, tests, lint, browser automation, dan dependency audit. Perintah yang ada (`npm run build`, `npm run check`) tidak dijalankan karena lingkungan ini tidak menyediakan sandbox OS terisolasi yang memenuhi kontrol audit untuk menjalankan proses yang dikendalikan target.
- Konfigurasi hosting/CDN, response headers, TLS, DNS, log server, layanan pihak ketiga, kebijakan organisasi, dan kepatuhan hukum.
- Kandungan `Elenchus-Mobile.figcraft`; catatan desain di repo sendiri menyatakan beberapa frame belum ter-render dengan benar dan masih ada gap aksesibilitas/warna.

Karena pembatasan itu, dokumen ini adalah **audit statis/source-level parsial**. Tidak ada klaim bahwa seluruh risiko telah ditemukan atau bahwa aplikasi aman/tidak aman di deployment. Perilaku deployment yang tidak terlihat di repo harus diverifikasi oleh pemiliknya.

## 2. Temuan audit

### 2.1 Temuan produk dan kualitas teknis

#### F-01 — Kabel invalid atau tidak tersambung dapat lolos tanpa error validasi

- **Bukti:** `src/engine/simulator.ts` membangun graf hanya untuk kabel yang kedua endpoint-nya ditemukan (sekitar baris 19–24); kabel lain diabaikan. `evaluateNode()` mengembalikan `0` untuk sebagian besar gerbang dengan input kurang dan `NOT` mengembalikan `1` tanpa input (sekitar baris 60–70). `validateCircuit()` hanya mencocokkan output aktual dengan output yang diharapkan (`src/engine/validator.ts`, baris 10–28).
- **Dampak:** rangkaian yang belum benar-benar tersambung dapat menghasilkan nilai kebetulan yang sesuai test case. Pemain menerima feedback “lulus” yang tidak membuktikan rangkaian yang dimaksud tersusun dengan benar. Ini merusak validitas penilaian dan pembelajaran.
- **Prioritas:** P0, sebelum ekspansi konten atau leaderboard.
- **Perbaikan arah:** validasi struktur rangkaian secara eksplisit pada batas validator: referensi node, multiplicity input tiap gate, sumber dan tujuan, input/output wajib, serta bentuk koneksi yang diizinkan level. Bedakan hasil `invalid` dari `incorrect`; jangan menyamakan input hilang dengan nilai logika nol kecuali aturan pedagogis level memang mengatakannya.

#### F-02 — Progres dapat gagal dimuat jika data browser rusak/tidak sesuai skema

- **Bukti:** `src/lib/progress.svelte.ts` membaca `localStorage['elenchus_progress']` dan langsung `JSON.parse` tanpa penanganan exception maupun validasi bentuk data (baris 10–16). Penulisan dilakukan langsung (baris 18–21).
- **Dampak:** data lama, rusak, atau dimodifikasi pengguna dapat membuat startup gagal atau state progres tidak konsisten. Karena data ini lokal, ini bukan bukti akses lintas pengguna atau eksfiltrasi.
- **Prioritas:** P0 untuk keandalan, P1 untuk integritas produk.
- **Perbaikan arah:** parse dengan penanganan kegagalan, validasi skema dan ID level terhadap katalog, migrasi versi data, serta jalur reset/repair yang tidak menghapus progres diam-diam. Simpan progres minimum yang diperlukan saja.

#### F-03 — UI mengizinkan koneksi kabel tanpa semantik port yang kuat

- **Bukti:** `Grid.svelte` membuat koneksi dengan memilih dua node (`handleNodePointerDown`, baris 47–64); `onWireAdd` dipanggil dengan `path: []`. `CircuitSimulator` memperlakukan setiap kabel sebagai edge berarah node-ke-node tanpa validasi tipe endpoint, posisi, port, atau jumlah input.
- **Dampak:** pemain dapat membuat rangkaian yang secara visual/konseptual ambigu atau tidak sesuai aturan gerbang, sedangkan simulator tetap menilainya. Selain dampak F-01, ini membuat pengalaman belajar sukar dijelaskan.
- **Prioritas:** P0.
- **Perbaikan arah:** definisikan kontrak koneksi domain (port masuk/keluar dan arah, kapasitas, koneksi ganda, batas grid); gunakan kontrak yang sama untuk interaksi, validasi, dan pesan error.

#### F-04 — Par/ticks berlabel tidak sesuai metrik yang dihitung

- **Bukti:** `validateCircuit()` mengisi `SimulationResult.ticks` dengan jumlah gate yang dipakai (`src/engine/validator.ts`, baris 30–42), sementara UI/result menampilkan label siklus waktu di katalog terjemahan dan menggunakan nilai itu dibandingkan `par.maxComponents` (`ResultPanel.svelte`, baris 27–31). `Level.par.maxTicks` tersedia di tipe tetapi tidak digunakan.
- **Dampak:** pemain menerima nama metrik yang menyesatkan; model skor dan objective level tidak konsisten.
- **Prioritas:** P1.
- **Perbaikan arah:** tetapkan metrik domain yang benar—misalnya komponen, kedalaman rangkaian, atau langkah—lalu namai, hitung, jelaskan, dan uji secara konsisten. Jangan tampilkan “ticks/cycles” bila bukan simulasi waktu.

#### F-05 — Hapus kabel dan undo/redo belum tersedia

- **Bukti:** store menyediakan `removeWire()`, tetapi `Grid.svelte` hanya memiliki aksi menambah kabel dan menghapus node. Tidak ada riwayat undo/redo pada alur App/store yang ditinjau.
- **Dampak:** salah sambung memaksa pemain menghapus node atau mengulang rangkaian; ini menghukum eksplorasi dan melemahkan game feel.
- **Prioritas:** P1.
- **Perbaikan arah:** aksi seleksi/hapus koneksi yang dapat ditemukan, undo/redo deterministik, dan tombol reset dengan konfirmasi yang sesuai. Uji history atas operasi node dan wire.

#### F-06 — Belum ada test suite aplikasi yang terlihat

- **Bukti:** `package.json` hanya menyediakan `dev`, `build`, `preview`, dan `check`; belum ada script test aplikasi. CodeGraph tidak menemukan test untuk simulator, validator, progres, atau level; test di direktori `.agents/` adalah test tooling skill, bukan test produk.
- **Dampak:** aturan logika, regresi level, migrasi progres, dan perilaku UI tidak memiliki bukti otomatis yang dijalankan tiap perubahan.
- **Prioritas:** P0 sebagai fondasi pengerjaan.
- **Perbaikan arah:** mulai dari unit tests pure untuk simulator/validator dan kontrak katalog; kemudian test store/persistence dan alur interaksi browser.

#### F-07 — Aksesibilitas interaksi papan belum setara

- **Bukti:** `Grid.svelte` memakai SVG `role="application"`; handler pointer diterapkan ke SVG/group. Komentar `svelte-ignore` menonaktifkan pemeriksaan interaksi noninteraktif dan keyboard (`Grid.svelte`, sekitar baris 87–95 dan 129–141). `ComponentPalette.svelte` memakai tombol native, tetapi state terpilih tidak diekspos secara semantik pada markup yang ditinjau.
- **Dampak:** operasi inti menyusun dan menghubungkan rangkaian berpotensi tidak terjangkau keyboard/screen reader; pengabaian warning menutupi kebutuhan, bukan menyelesaikannya. Ini temuan source untuk jalur keyboard yang tidak tampak; validasi teknologi bantu runtime masih diperlukan.
- **Prioritas:** P0/P1 sebelum rilis publik.
- **Perbaikan arah:** sediakan representasi teks navigabel untuk node, jenis gate, port, koneksi, dan status; operasi tambah/hapus/koneksi berbasis keyboard; pengumuman hasil dan error; focus order/state yang terlihat. Jangan mempertahankan role `application` kecuali model interaksi khususnya lengkap dan teruji.

#### F-08 — Informasi kegagalan dan umpan balik belajar masih dangkal

- **Bukti:** `ResultPanel.svelte` menampilkan mismatch generik; validator hanya mengembalikan pass/fail, output aktual terakhir, dan metrik bernama ticks. Level non-tutorial tidak mempunyai deskripsi instruksi menurut `docs/ARCHITECTURE.md` §9.
- **Dampak:** pemain tidak tahu test case mana yang gagal, konsep apa yang sedang dipelajari, atau langkah berikutnya; retry menjadi trial-and-error tanpa scaffolding.
- **Prioritas:** P1.
- **Perbaikan arah:** hasil diagnostik per test case/output, visualisasi input-output yang gagal, penjelasan konsep, hint berjenjang yang tidak langsung memberi jawaban, dan refleksi singkat setelah level.

#### F-09 — Dokumentasi memiliki angka/kontrak yang perlu direkonsiliasi

- **Bukti:** `docs/ARCHITECTURE.md` menyebut “58 level” di §4/§12, sementara tabel §9 menjumlahkan Tutorial 8 + Gerbang Dasar 50 + Kombinasi Logika 20 = 78. Dokumen juga menyebut 50 level Gerbang Dasar dan 20 Kombinasi, sehingga jumlah aktual harus dihitung dari data, bukan ditebak. `SECURITY.md` menandai versi yang didukung 1.0.x, sedangkan `package.json` menunjukkan versi 0.0.0.
- **Dampak:** perencanaan cakupan, kebijakan dukungan keamanan, dan jumlah konten sulit dipercaya tanpa sumber tunggal.
- **Prioritas:** P1.
- **Perbaikan arah:** hitung data aktual dengan pemeriksaan otomatis, tetapkan sumber kebenaran versi, dan sinkronkan dokumentasi/policy. Hindari mengubah ID level yang menjadi kunci progres tanpa migrasi.

### 2.2 Keamanan dan privasi — bukti serta batasnya

#### S-01 — Permukaan data saat ini tampak kecil, tetapi harus dipertahankan dengan sengaja

- **Bukti:** arsitektur mendokumentasikan aplikasi tanpa backend/database dan progres browser lokal; `progress.svelte.ts` menyimpan map progres di `localStorage`. Source aplikasi yang ditinjau tidak menunjukkan akun, data profil, API pengiriman progres, atau analytics.
- **Penilaian:** belum ada bukti source yang diperiksa tentang pengumpulan/pengiriman data personal. `localStorage` berada di browser pengguna, bukan vault; semua script yang berjalan pada origin yang sama dapat mengaksesnya. Data progres bukan rahasia autentikasi, tetapi dapat mengungkap aktivitas belajar jika perangkat/profil browser dibagi.
- **Status keamanan:** observasi desain, bukan kerentanan terkonfirmasi.
- **Arah:** minimalkan isi progres, dokumentasikan retensi dan reset, jangan simpan token/password/PII di storage browser. Sebelum telemetry, akun, atau sinkronisasi, buat inventaris data, threat model, tujuan dan dasar pemrosesan, retensi, penghapusan/ekspor, dan kontrol akses.

#### S-02 — Client-side kelulusan bukan bukti otoritatif

- **Bukti:** simulasi, katalog level, dan progres berjalan di client; progres disimpan lokal.
- **Dampak bersyarat:** pemain dapat memodifikasi state/browser storage. Saat ini tidak tampak hadiah, sertifikat, ranking server, atau keputusan bernilai tinggi yang bergantung padanya, jadi dampak saat ini terbatas pada progres lokal. Jika nanti ada leaderboard/sertifikat/reward, hasil client tidak boleh dianggap tepercaya.
- **Status keamanan:** risiko arsitektur bersyarat, bukan temuan exploit pada sistem server.
- **Arah:** untuk fitur bernilai/kompetitif, validasi hasil secara server-side atau buat sistem bukti yang sesuai threat model; jangan percaya skor atau level unlock dari payload client.

#### S-03 — Security policy tidak sesuai versi dan belum mencakup praktik privasi

- **Bukti:** `SECURITY.md` menyebut versi 1.0.x didukung; `package.json` 0.0.0. Kebijakan meminta laporan email tetapi tidak menyebut ekspektasi acknowledgment/waktu respons. Tidak ada dokumentasi privasi/retensi yang ditinjau.
- **Dampak:** pelapor dan kontributor tidak mendapat gambaran versi yang benar-benar dipelihara; pengguna tidak tahu data browser apa yang disimpan dan cara meresetnya.
- **Status:** kekurangan tata kelola/dokumentasi, bukan bukti kebocoran.
- **Arah:** selaraskan versi, jelaskan kanal pelaporan dan proses respons realistis, serta tambahkan privacy notice sesuai perilaku produk aktual.

#### S-04 — Kontrol deployment belum dapat dinilai dari repo yang ditinjau

- **Yang tidak dapat dipastikan:** Content Security Policy, HSTS, HTTPS, `X-Content-Type-Options`, `Referrer-Policy`, izin hosting, konfigurasi cache, dependensi transitive yang rentan, dan script pihak ketiga pada build yang dipublikasikan.
- **Status:** **needs validation**, tanpa severity. Tidak ada asumsi bahwa kontrol tersebut absen.
- **Rencana validasi aman:** pemilik deployment tinjau konfigurasi hosting dan response headers di staging milik sendiri; lakukan dependency/SBOM scan lokal sesuai kebijakan organisasi tanpa mengirim source atau credential ke layanan publik; verifikasi hanya dengan akun dan data dummy.

### 2.3 Prioritas risiko

| Prioritas | Item | Alasan |
|---|---|---|
| P0 | F-01/F-03: validasi graph dan semantik koneksi | Salah lulus langsung merusak kepercayaan pada hasil belajar. |
| P0 | F-06: test fondasi | Tidak ada bukti regresi untuk mesin inti dan katalog. |
| P0 | F-07: aksesibilitas papan sebagai kebutuhan rilis | Interaksi inti tidak boleh bergantung pointer saja. |
| P0 | F-02: pemulihan dan validasi progres | Data lokal rusak tidak boleh mematikan aplikasi. |
| P1 | F-04/F-05/F-08: metrik, editing, umpan balik | Kualitas belajar dan retensi pemain. |
| P1 | F-09/S-03: dokumentasi benar | Versi, jumlah konten, dan kebijakan harus dapat dipercaya. |
| P1 sebelum telemetry/auth | S-01/S-02: privacy/threat model dan trust boundary | Hindari mengumpulkan data atau mempercayai client tanpa alasan/kontrol. |
| P1 sebelum launch | S-04: deployment/dependency validation | Source repo tidak membuktikan hosting aman. |

## 3. Prinsip arah produk

“Setara game web berkualitas” tidak berarti menambahkan leaderboard, XP, streak, animasi, atau backend sebanyak mungkin. Bar kualitas yang disarankan:

- **Core loop dapat dipercaya:** aksi pemain → simulasi benar → umpan balik spesifik → pemahaman/strategi baru.
- **Belajar terukur:** setiap level memiliki objective, prerequisite, misconception yang ditarget, hint, dan bukti mastery; jangan menyamakan penyelesaian dengan pemahaman.
- **Game feel mendukung agency:** respons cepat, undo/redo, eksperimen aman, progress yang bermakna, audio/motion opsional, dan tingkat kesulitan bertahap.
- **Aksesibilitas adalah gameplay:** semua aksi papan tersedia tanpa pointer; visualisasi circuit memiliki representasi nonvisual; reduced motion, kontras, zoom, dan bahasa teruji.
- **Privacy by default:** offline-first selama sesuai kebutuhan; minimisasi dan retensi terbatas; telemetry opt-in/terkontrol dan tidak memuat isi circuit kecuali ada tujuan, izin, serta perlindungan yang jelas.
- **Backend bukan milestone prestise:** bangun hanya untuk kebutuhan konkret—multi-device sync, kelas/guru, atau kompetisi—dengan trust model dan operasi siap.

## 4. Roadmap milestone

Milestone adalah gerbang hasil, bukan estimasi durasi. Urutan mengutamakan kualitas inti; fase cloud/live ops bergantung keputusan produk dan boleh tidak dikerjakan.

### M0 — Tetapkan baseline produk dan kualitas

**Tujuan:** semua perubahan berikutnya punya definisi selesai dan bisa diregresikan.

- Rekonsiliasi jumlah level aktual, ID/group/order unik, versi produk vs `SECURITY.md`, dan klaim README/arsitektur.
- Tetapkan kontrak level serta definition of done: check/build, unit/integration/browser checks, aksesibilitas, security/privacy review per fitur.
- Tambahkan CI yang menjalankan pemeriksaan yang disepakati; jangan mengandalkan test tooling di `.agents/` sebagai test aplikasi.
- Catat baseline performa dan perangkat/browser target sebelum optimasi atau klaim kompatibilitas.

**Exit criteria:** kontrak katalog diverifikasi otomatis; versi dukungan benar; check/build dan test aplikasi berjalan di CI; tidak ada pernyataan jumlah/kapabilitas yang bertentangan.

### M1 — Kebenaran mesin simulasi dan validasi rangkaian (P0)

**Tujuan:** tidak ada rangkaian invalid yang memperoleh keberhasilan palsu.

- Tulis test-first untuk tiap gerbang, koneksi berarah, cabang/fan-out yang sah, input/output, sirkuit terputus, node hilang, ID duplikat, koneksi ganda, input count salah, dan siklus.
- Validasi graph dan port pada boundary `validateCircuit`, kembalikan status/result terstruktur (`invalid`, `incorrect`, `passed`) dengan alasan stabil.
- Definisikan semantik `NOT`/gerbang dengan input kurang; jangan menyamakan invalid topology dengan bit 0/1.
- Uji semua test case level dan sifat penting seperti simulator deterministik terhadap urutan node/kabel.

**Exit criteria:** setiap kasus invalid relevan gagal dengan alasan yang dapat ditampilkan; semua level lolos kontrak; tidak ada “lulus karena kabel dangling diabaikan”; unit test melindungi setiap aturan domain.

### M2 — Integritas progres dan operasi rangkaian

**Tujuan:** pemain dapat bereksperimen, memperbaiki kesalahan, dan pulih dari data lokal bermasalah.

- Tambahkan schema version pada save, parser defensif, validasi ID/angka/flag, migrasi eksplisit, dan fallback pemulihan yang menjelaskan masalah.
- Sediakan reset progres yang disadari pengguna; cegah state malformed merusak sesi.
- Implementasikan hapus kabel terpilih, undo/redo, reset circuit, dan status selection yang dapat dipahami.
- Uji operasi beruntun dan state history; hindari menyimpan data pribadi yang tidak diperlukan.

**Exit criteria:** fixture data valid/legacy/rusak ditangani tanpa crash; data yang tidak valid tidak membuka level; setiap edit rangkaian dapat dibatalkan/diulang; reset eksplisit dan teruji.

### M3 — Loop belajar yang bermakna

**Tujuan:** pemain belajar konsep, bukan hanya menemukan pola yang kebetulan lulus.

- Buat learning objective dan misconception map untuk tiap level; nyatakan konsep dan prasyarat secara eksplisit.
- Beri feedback per test case dan output gagal, bukan pesan mismatch generik.
- Tambahkan hint bertahap: arahkan pada prinsip → input case pembeda → petunjuk struktur; gunakan jawaban penuh hanya bila sesuai desain pembelajaran.
- Jelaskan metrik performa; pisahkan jumlah komponen, kedalaman logic, dan waktu jika semua memang dibutuhkan.
- Tambahkan mode latihan tanpa penalti dan refleksi/penjelasan singkat setelah level.

**Exit criteria:** seluruh level punya objective, instruksi, expected learning evidence, hint, dan feedback yang ditinjau; evaluasi menunjukkan pemain dapat menjelaskan strategi, bukan hanya menyelesaikan.

### M4 — Game feel, progres, dan UX mobile/web

**Tujuan:** pengalaman responsif dan memuaskan tanpa membuat permainan manipulatif.

- Perjelas goal, level berikutnya, kemampuan gate, status lock, dan progres; tambah level map/campaign hanya jika membantu navigasi belajar.
- Tambahkan feedback input segera, preview koneksi yang valid/invalid, highlight signal path, animasi penyelesaian singkat, dan audio opsional.
- Sediakan pilihan motion/audio, reduced-motion, state pause/retry, serta performa yang stabil pada perangkat low-end.
- Uji layout portrait/landscape, touch target, zoom, viewport kecil/besar, dan orientasi sesuai target nyata.
- Hindari streak/pressure timer atau reward loop yang menghukum jeda; ukur engagement bersama outcome belajar.

**Exit criteria:** alur level selection → solve → feedback → retry/continue konsisten; tidak ada aksi tersembunyi/irreversible; target perangkat lulus test manual/browser yang dicatat; efek dekoratif tidak mengganggu circuit.

### M5 — Accessibility dan lokalisasi sebagai acceptance gate

**Tujuan:** interaksi inti dapat dimainkan dengan input dan persepsi yang beragam.

- Definisikan circuit browser berbasis teks/struktur: urutan node, tipe, port, koneksi, input/output, selection, error, serta operasi create/delete/connect.
- Berikan keyboard parity dan fokus terlihat; status selection/disabled/progress diumumkan dengan semantic state yang benar.
- Ukur kontras pada state aktual; sediakan pembeda non-warna untuk sinyal, sukses, gagal, selection, dan koneksi.
- Uji screen reader dan zoom/reflow, reduced motion, fokus, urutan baca, serta touch; tangani bahasa Indonesia dan Inggris termasuk teks panjang/pseudolocale.
- Hilangkan suppression accessibility yang tidak diperlukan; tiap suppression yang tersisa harus beralasan dan memiliki test/equivalent.

**Exit criteria:** seluruh gameplay inti bisa diselesaikan tanpa mouse; screen reader dapat memahami dan mengoperasikan rangkaian; hasil contrast/keyboard/screen reader terdokumentasi; tidak ada blocker kritis yang belum punya mitigasi/owner.

### M6 — Keputusan data, privasi, dan kesiapan keamanan

**Tujuan:** memastikan model privacy/security selaras dengan produk sebelum data baru dikumpulkan.

- Buat data inventory/flow map: data, tujuan, lokasi, penerima, retensi, kontrol akses, dan penghapusan. Tetapkan data yang dilarang (password/token, data sensitif yang tidak dibutuhkan, isi rangkaian jika tidak perlu).
- Putuskan secara eksplisit: offline-only, export/import lokal, atau akun dan sinkronisasi. Dokumentasikan alasan dan risiko masing-masing.
- Threat model semua principal dan trust boundary; khususnya manipulasi client, account takeover, cross-user access, abuse/rate-limit, dan paparan log/backup jika backend direncanakan.
- Perbarui `SECURITY.md` agar versi/response process benar; buat privacy notice sesuai fitur aktual; definisikan retention dan reset/delete.
- Audit dependency lockfile/SBOM dan konfigurasi deployment secara lokal/oleh pemilik; tetapkan headers, HTTPS, CSP, secret handling, backup, dan incident response sesuai host yang dipilih.

**Exit criteria:** tidak ada data flow tanpa tujuan/owner/retention; privacy/security review disetujui sebelum telemetry atau akun; seluruh klaim deployment diverifikasi pada staging; temuan security memiliki owner, prioritas, dan status.

### M7 — Telemetry minimal dan evaluasi dampak belajar (opsional)

**Prasyarat:** M5 dan M6 selesai; tujuan pengukuran disetujui.

- Mulai dari event agregat minimal (mis. level start/complete dan kategori error), tanpa nama/isi circuit/payload bebas kecuali dibutuhkan dan diizinkan.
- Pisahkan telemetry produk dari penilaian belajar; dokumentasikan opt-out/consent yang sesuai konteks dan hukum setempat.
- Tetapkan retention, sampling, akses, penghapusan, agregasi, dan larangan penggunaan untuk profiling yang tidak dinyatakan.
- Uji bahwa menolak telemetry tidak menghalangi gameplay; lakukan evaluasi dengan instrumen belajar yang valid dan cohort yang tepat.

**Exit criteria:** event schema dan privacy notice cocok; data minimal, retention terbatas, akses terkontrol; opt-out berfungsi; metrik belajar dan engagement dilaporkan terpisah.

### M8 — Backend, akun, dan sinkronisasi (bersyarat/opsional)

**Prasyarat:** ada kebutuhan nyata (multi-device, classroom, atau progres akun) dan keputusan M6 disetujui. Jangan membangun backend hanya demi “terlihat seperti edtech”.

- Pilih identity dan storage setelah membandingkan opsi berdasarkan kapasitas tim, threat model, data region, biaya, dan kemudahan penghapusan; keputusan dicatat terpisah.
- Terapkan otorisasi server-side pada setiap resource/user, validasi semua payload, session protections, rate limit, CSRF/CORS sesuai arsitektur, dan audit keamanan.
- Definisikan konflik sinkronisasi, account recovery, ekspor/penghapusan, backup/restore, observability tanpa PII, dan migration/rollback.
- Jika hasil dipakai untuk ranking/sertifikat/reward, server menentukan hasil yang dipercaya; client tidak menjadi sumber kebenaran.

**Exit criteria:** tes negatif membuktikan user A tidak dapat membaca/mengubah data user B; akun dapat dipulihkan dan dihapus sesuai kebijakan; sync/conflict dan backup diuji; tidak ada secret di client/log.

### M9 — Kelas, guru, dan kolaborasi (opsional)

**Prasyarat:** validasi kebutuhan sekolah/guru dan data protection review, termasuk apakah pengguna anak/minor.

- Desain role guru/murid/administrator dan izin minimal; kelas dan assignment tidak boleh saling bocor.
- Pilih model invite, retention kelas, moderasi, komunikasi, serta data yang dapat dilihat guru.
- Hindari leaderboard publik secara default; berikan kontrol kelas dan pilihan privat.
- Validasi kewajiban hukum/kontrak dan persetujuan yang berlaku pada yurisdiksi target bersama pemilik kebijakan/legal.

**Exit criteria:** model otorisasi diuji per role dan tenant; kebijakan khusus usia/sekolah ditinjau pemilik yang kompeten; penghapusan kelas/pengguna dan ekspor teruji; tidak ada klaim kepatuhan tanpa penilaian yang sesuai.

### M10 — Release readiness dan operasi berkelanjutan

**Tujuan:** kualitas rilis dapat diamati, direspons, dan dipulihkan.

- Otomatiskan build/check/test, accessibility checks, dependency/security scanning, artifact provenance, dan review dependabot/upgrade.
- Pastikan error boundaries, logging yang tidak membocorkan data, monitoring uptime/performa/error, serta runbook insiden.
- Uji rilis staging, rollback, browser/device matrix, keyboard/screen reader, storage migration, dan offline/network failure bila relevan.
- Publikasikan changelog, status dukungan, known issues, kanal support/security, dan kebijakan privasi yang aktual.

**Exit criteria:** release checklist terdokumentasi; rollback terbukti; alert punya owner; log tidak menyimpan data yang dilarang; seluruh quality gate lulus pada build yang akan dirilis.

## 5. Urutan yang direkomendasikan

**Gelombang pertama:** M0 → M1 → M2. Jangan memasukkan leaderboard, cloud saves, atau analytics dahulu.  
**Gelombang kedua:** M3 → M5 → M4 (aksesibilitas dirancang bersama UX/game feel, bukan ditunda sampai polishing).  
**Gerbang data:** M6 sebelum M7 atau M8.  
**Ekspansi opsional:** M9 hanya jika kebutuhan classroom terbukti.  
**Setiap rilis:** M10 berjalan lintas milestone, bukan pekerjaan akhir sekali saja.

## 6. Keputusan yang perlu pemilik produk tetapkan

Roadmap ini sengaja tidak mengasumsikan jawaban untuk pertanyaan berikut:

1. Apakah Elenchus tetap offline-first/single-player, atau memang harus ada sinkronisasi antar perangkat?
2. Siapa pengguna primer—pelajar mandiri, guru/kelas, atau pengguna umum—dan rentang usia targetnya?
3. Apakah skor/progres hanya untuk pemain, atau akan menjadi bukti formal (sertifikat, nilai, ranking, reward)?
4. Target perangkat/input prioritas apa yang harus didukung (desktop, mobile, keyboard, touch, screen reader)?
5. Apakah telemetry diperlukan untuk evaluasi belajar; data mana yang benar-benar dibutuhkan dan siapa yang boleh mengaksesnya?

Jawaban akan menentukan apakah M7–M9 masuk scope, serta keputusan identity, retensi, consent, dan server-side validation.

## 7. Catatan tindak lanjut audit

- Jalankan `npm run check` dan `npm run build` di sandbox/CI terkontrol; catat output dan versi toolchain.
- Tambahkan test aplikasi lalu jalankan seluruh suite; uji kasus F-01 dengan fixtures kecil sebelum menyentuh implementasi.
- Lakukan audit aksesibilitas runtime dengan keyboard dan teknologi bantu pada browser/perangkat target.
- Tinjau hosting/deployment dan dependency provenance dengan pemilik akses; gunakan staging dan akun/data dummy.
- Setelah bukti runtime tersedia, perbarui status tiap temuan: `confirmed`, `fixed`, `needs validation`, atau `not applicable`; jangan menghapus batas cakupan audit ini secara retrospektif.

