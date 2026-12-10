# Elenchus — Architecture

Peta arsitektur repo **Elenchus**: game puzzle logika (gerbang boolean) yang berjalan sepenuhnya di browser — tanpa backend, tanpa database, progres pemain disimpan di `localStorage`.

Dokumen ini merupakan *living document*. Kalau struktur berubah, perbarui bagian yang terkait; dan verifikasi ulang dengan CodeGraph:

```bash
codegraph status                 # statistik index
codegraph explore "<simbol>"     # source + call path sebuah area dalam satu panggilan
```

---

## 1. Stack & perintah

| | |
|---|---|
| UI framework | **Svelte 5** avec runes (`$state`, `$derived`, `$effect`, `$props`) |
| Build | **Vite 8** + `@sveltejs/vite-plugin-svelte` |
| Styling | **Tailwind CSS v4** (via `@tailwindcss/vite`, tanpa PostCSS config terpisah) |
| Bahasa | **TypeScript ~6.0** (strict, `@tsconfig/svelte`) |
| Font | Orbitron (heading) + JetBrains Mono (body), dimuat dari Google Fonts di `index.html` |
| Persistensi | `localStorage`, kunci `elenchus_progress` |
| Tidak ada | backend, router, state manager eksternal, test runner |

```bash
npm install
npm run dev       # vite dev server
npm run build     # vite build
npm run preview   # preview hasil build
npm run check     # svelte-check + tsc
```

---

## 2. Tata letak direktori

```
elenchus/
├─ index.html                 # entry: <div id="app">, preload Google Fonts
├─ vite.config.ts             # plugins: tailwindcss(), svelte()
├─ svelte.config.js
├─ tsconfig{,.app,.node}.json
├─ package.json
├─ public/
│  ├─ favicon.svg
│  └─ icons.svg
├─ docs/ARCHITECTURE.md       # dokumen ini
└─ src/
   ├─ main.ts                 # mount(App) ke #app
   ├─ app.css                 # design tokens (CSS vars) + class utility (.cyber-panel, .glow-effect…)
   ├─ App.svelte              # ROOT: seluruh state pemain & alur permainan
   │
   ├─ engine/                 # LOGIKA MURNI — tidak menyentuh DOM/Svelte
   │  ├─ types.ts             # kontrak data (lihat §4)
   │  ├─ simulator.ts         # CircuitSimulator: graf + topo-sort + evaluasi gate
   │  └─ validator.ts         # validateCircuit(): jalankan test case level → SimulationResult
   │
   ├─ lib/                    # STATE & UTILITAS reaktif
   │  ├─ circuit.svelte.ts    # store node/wire (createCircuitStore)
   │  ├─ progress.svelte.ts   # progres level + localStorage (progressStore, singleton)
   │  └─ i18n.ts              # translations {id, en} + t() + auto-detect bahasa
   │
   ├─ data/
   │  └─ levels.ts            # 58 level (≈128 KB, satu-satunya sumber data level)
   │
   └─ components/
      ├─ LevelSelect.svelte   # menu level, grouping, status lock/cleared
      ├─ ComponentPalette.svelte # pemilih gate aktif
      ├─ Grid.svelte          # papan SVG: tempat node, tarik kabel
      ├─ Node.svelte          # bentuk SVG per ComponentType
      ├─ Wire.svelte          # garis kabel (ortogonal, dihitung dari posisi node)
      └─ ResultPanel.svelte   # hasil validasi + tombol lanjut
```

### Catatan direktori di luar `src/`

- **`.agents/`** — ter-*track* di Git (175 file): dokumentasi & script skill agent. Bukan bagian aplikasi, tapi ikut terindeks CodeGraph (42 dari 61 file indeks berasal dari sini). Tidak perlu disentuh saat mengembangkan aplikasi.
- **`.codegraph/`** — database index CodeGraph, **belum di-ignore**. Lihat §10.7.
- **`.vscode/`** — sebagian di-ignore lewat `.gitignore` (kecuali `extensions.json`).

---

## 3. Arsitektur secara umum

```
                        ┌──────────────────────────────┐
   index.html ──▶ main.ts│  App.svelte  (root, state)   │
                        │  currentLevelId               │
                        │  selectedComponent            │
                        │  simulationResult             │
                        │  isProcessing / mobileTab     │
                        └───┬──────┬───────┬──────┬─────┘
                            │      │       │      │
              ┌─────────────┘      │       │      └──────────────┐
              ▼                    ▼       ▼                     ▼
      LevelSelect.svelte   ComponentPalette Grid.svelte     ResultPanel.svelte
      (menu + unlock)      (pilih gate)    (edit sirkuit)    (hasil + next)
              │                    │           │                     │
              │                    └─────┬─────┘                     │
              │                          ▼                           │
              │                   Node.svelte / Wire.svelte          │
              │                          │                           │
   ┌──────────┴───────────┬──────────────┴───────────┐               │
   ▼                      ▼                          ▼               ▼
lib/progress.svelte.ts  lib/circuit.svelte.ts   lib/i18n.ts    engine/validator.ts
(localStorage)         (nodes, wires)           (t())                 │
                                                                      ▼
                                                            engine/simulator.ts
                                                            (graf, topo-sort, gate)
                                                                      │
                                                              engine/types.ts
                                                              (kontrak bersama)
```

### Aturan lapisan (dependency rules)

1. **`engine/` murni.** Tidak boleh mengimpor Svelte, komponen, atau `lib/`. Hanya `types.ts` sesama engine. Inilah yang membuat logika bisa diuji tanpa DOM.
2. **`lib/` boleh bergantung pada `engine/types.ts`** (tipe saja), tidak boleh bergantung pada `components/`.
3. **`components/` boleh bergantung pada `engine/`, `lib/`, dan `data/`.**
4. **`App.svelte` adalah satu-satunya tempat yang menggabungkan semuanya** — tidak ada komponen anak yang saling berkomunikasi langsung; semua lewat props/callback dari App.
5. **`data/levels.ts` tidak mengimpor apa pun selain `engine/types.ts`.**

---

## 4. Model domain (`src/engine/types.ts`)

```ts
type ComponentType = 'INPUT' | 'OUTPUT' | 'WIRE' | 'AND' | 'OR' | 'NOT' | 'XOR' | 'SPLITTER';

interface CircuitNode   { id; type: ComponentType; position: GridPosition; ioId?: string }
interface CircuitWire   { id; fromNodeId; toNodeId; path: GridPosition[] /* untuk render, saat ini tidak dipakai */ }
interface Circuit       { nodes: CircuitNode[]; wires: CircuitWire[] }
interface TestCase      { inputValues: Record<string, 0|1>; expectedOutputs: Record<string, 0|1> }
interface Level {
  id; group; order;
  gridSize: { width; height };
  availableComponents: ComponentType[];
  inputs:  { id; label; position }[];
  outputs: { id; label; position }[];
  testCases: TestCase[];
  description?: string;          // hanya dipakai level Tutorial
  par: { maxComponents; maxTicks };
}
interface SimulationResult { passed: boolean; actualOutputs: Record<string,0|1>; ticks: number }
```

Poin penting:

- `ioId` menghubungkan node `INPUT`/`OUTPUT` ke id di definisi level (`in1`, `out1`, …) — inilah jembatan antara sirkuit buatan pemain dan test case level.
- `WIRE` ada di `ComponentType` tapi **bukan node**: ia adalah status *alat pilih* sementara di UI. Node berfungsi sebagai gerbang.
- `SPLITTER` sudah dipakai di 46 level, jadi bukan fitur mati.
- **NAND / NOR / XNOR sengaja tidak ada** sebagai gerbang. 18 kemunculan kata-kata itu di `levels.ts` semuanya berupa *label output* (mis. `"A NAND B"`), artinya pemain harus merakitnya sendiri dari kombinasi gate dasar. Untuk menambahkannya nanti, lihat §9.

---

## 5. Mesin logika

### 5.1 `CircuitSimulator` (`simulator.ts`)

State internal dibangun sekali di konstruktor:

| Properti | Isi |
|---|---|
| `nodesMap` | `nodeId → CircuitNode` |
| `graph` | `nodeId → nodeId[]` (anak / hilir) |
| `reverseGraph` | `nodeId → nodeId[]` (induk / hulu) |

`buildGraph()` hanya menambahkan edge kalau kedua ujung kabel benar-benar ada di `nodesMap` — kabel menggantung diabaikan diam-diam.

**Urutan evaluasi — `getTopologicalOrder()`** memakai algoritma Kahn (antrian in-degree): kalau `order.length !== nodesMap.size`, berarti ada siklus → kembalikan `null`. Ini adalah gerbang batas desain produk: **sirkuit kombinasional saja, feedback loop tidak didukung di MVP**.

**Evaluasi gate — `evaluateNode()`** membaca hanya `inputs[0]` dan `inputs[1]`:

| Gate | Perilaku |
|---|---|
| `AND` / `OR` / `XOR` | butuh ≥ 2 input; kalau kurang → `0` |
| `NOT` | balik `inputs[0]`; **tanpa input → `1`** |
| `SPLITTER`, `WIRE`, `OUTPUT` | pass-through `inputs[0]`, default `0` |
| `INPUT` | `0` (nilai asli diambil terpisah di `simulate()`) |
| *default* | `0` |

**`simulate(inputValues)`**: telusuri urutan topologis → node `INPUT` membaca `inputValues[ioId] ?? 0` → node lain menghitung dari output induk → kumpulkan node `OUTPUT` berdasarkan `ioId`. Hasil: `Record<ioId, 0|1>`, atau `null` kalau sirkuit tidak valid.

### 5.2 `validateCircuit(circuit, level)` (`validator.ts`)

```
untuk setiap testCase di level:
    outputs = simulator.simulate(testCase.inputValues)
    jika outputs == null      → return { passed:false, actualOutputs:{}, ticks:0 }   // siklus / invalid
    bandingkan tiap expectedOutputs dengan outputs
    jika ada yang beda        → allPassed = false, berhenti
hitung komponen (tanpa INPUT, OUTPUT, WIRE) → ticks
return { passed, actualOutputs, ticks }
```

⚠ **`ticks` bukan siklus waktu** — itu jumlah komponen terpasang, dipakai sebagai metrik "par". Lihat §10.5.

---

## 6. Lapisan state

| Store | Pola | Siklus hidup | API |
|---|---|---|---|
| `createCircuitStore()` | factory, instance per level (dibuat sekali di `App.svelte`) | `$state` nodes/wires, counter id internal (`n_1`, `w_1`) | `addNode`, `removeNode`, `addWire`, `removeWire`, `clear`, `getCircuit()` |
| `progressStore` | **singleton** diekspor langsung | `$state`, dibaca/tulis `localStorage['elenchus_progress']` saat inisialisasi | `progress`, `completeLevel(id, comps)`, `isCompleted(id)` |
| `i18n` | modul biasa | `currentLang` ditentukan sekali saat modol dimuat dari `navigator.language` | `t(key)`, `initLanguage()` (no-op, disimpan untuk kompatibilitas) |

Detail yang mudah terlupa:

- `removeNode` sekaligus membuang semua kabel yang menyentuh node itu (dua arah) — konsistensi terjaga.
- `getCircuit()` mengembalikan **salinan array** (`[...nodes]`), tapi objek node di dalamnya masih referensi yang sama.
- `progressStore` dibuat sekali di tingkat modul, jadi progres bertahan antar navigasi level tanpa perlu di-pass ke bawah.
- `completeLevel` menyimpan `bestComponents = min(lama, baru)` — jadi "par" adalah rekor terbaik pemain.
- `i18n.ts` mendeteksi bahasa sekali saat modul dimuat; tidak ada mekanisme ganti bahasa saat runtime.
- `t()` **tidak pernah melempar error**: fallback berantai `langObj[key] → translations.en[key] → key itu sendiri`.

---

## 7. Lapisan UI

### Kontrak komponen

| Komponen | Props | Callback | Bergantung pada |
|---|---|---|---|
| `LevelSelect` | `onSelectLevel(id)` | — | `levels`, `progressStore`, `t` |
| `ComponentPalette` | `availableComponents`, `selectedComponent` | `onSelect(comp \| null)` | `t` |
| `Grid` | `level`, `nodes`, `wires`, `selectedComponent` | `onNodeAdd`, `onNodeRemove(id)`, `onWireAdd(from,to,path)` | `Node`, `Wire` |
| `Node` | `type`, `size`, `label` | — | — |
| `Wire` | `start`, `end`, `active` | — | — |
| `ResultPanel` | `result`, `level` | `onNext()` | `t` |

### Interaksi di `Grid.svelte`

- `CELL_SIZE = 60` (px per sel). Ukuran SVG = `gridSize × CELL_SIZE`.
- **Klik kiri sel kosong** (mouse; sentuhan tidak difilter tombol) + ada gate terpilih → `onNodeAdd`.
- **Klik node saat alat `WIRE` aktif** → klik pertama menandai asal (`drawingWireFrom`), klik kedua menyambung (`onWireAdd(from, to, [])`). `path` sengaja dikosongkan.
- **Klik node saat tidak ada alat terpilih** → node dihapus (ini juga jalan keluar pemain untuk membongkar sirkuit).
- `pointermove` hanya dipakai untuk garis putus-putus pratinjau kabel.
- `getPortCoords()` memetakan `node.position → piksel` (tengah sel); `Wire.svelte` lalu menggambar jalur ortogonal 3 segmen lewat titik tengah.

### Tata letak App

`LevelSelect` tampil penuh kalau `currentLevelId == null`. Saat main: header (tombol BATAL + EKSEKUSI), lalu area dua kolom — sidebar `ComponentPalette` / spesifikasi (par + tabel kebenaran) / `ResultPanel`, dan area `Grid`. Di mobile, kedua area itu menjadi tab (`mobileTab: 'grid' | 'panel'`) dengan bottom nav. Modal "MENGANALISIS" menutupi layar selama `isProcessing`.

Semua string UI lewat `t()`; kunci mengikuti pola `ui.*`, `result.*`, `group.*`, `desc.*`.

---

## 8. Alur data

### 8.1 Boot

`index.html` → `main.ts` → `mount(App)` → `$effect` memanggil `initLanguage()` (no-op) → karena `currentLevelId` masih `null`, `LevelSelect` dirender.

### 8.2 Memilih level

```
LevelSelect: isUnlocked(level)
   order === 1                                   → true
   level sebelumnya (group & order-1) belum selesai → false + alert 3 detik
App.startLevel(id)
   → circuitStore.clear()          (buang sirkuit level sebelumnya)
   → seed node INPUT & OUTPUT dari definisi level (ioId = id-nya)
   → reset selectedComponent, simulationResult, isProcessing
```

Unlock dihitung **per group**: yang dipakai adalah level dengan `group` sama dan `order - 1`, jadi tiap group berdiri sendiri.

### 8.3 Menyusun sirkuit

Pemain memilih gate di `ComponentPalette` → `selectedComponent` di App berubah → klik sel di `Grid` → `onNodeAdd` → store `circuit` bertambah node → SVG `Grid` re-render lewat reaktivitas `$state`.

### 8.4 Mengecek jawaban

```
klik EKSEKUSI → handleRun()
   guard: butuh level & !isProcessing
   isProcessing = true, simulationResult = null
   setTimeout 600ms (murni efek "verifikasi sistem")
      → validateCircuit(circuitStore.getCircuit(), level)
      → kalau passed: progressStore.completeLevel(id, ticks)   [tulis localStorage]
      → isProcessing = false
   → ResultPanel menampilkan passed/gagal, komponen terpakai vs par
      kalau lulus & ticks ≤ par.maxComponents → lencana "Tercapai"
```

### 8.5 Kembali ke menu

`goBack()` → `currentLevelId = null` (dijaga `isProcessing`). `circuitStore` **tidak** di-clear di sini — baru di-clear saat `startLevel` berikutnya.

---

## 9. Katalog level (`src/data/levels.ts`)

58 level dalam 3 group:

| Group | Jumlah | Pola id | `order` |
|---|---|---|---|
| Tutorial | 8 | `t_wire`, `t_and`, `t_or`, `t_not`, `t_xor`, `t_nand`, `t_nor`, `t_xnor` | 1–8 |
| Gerbang Dasar | 50 | `gd_0` … `gd_N` | 1–50 |
| Kombinasi Logika | 20 | **`l3`** + `kl_0` … `kl_18` | 1–20 (`l3` = order 1) |

Catatan data:

- **Tutorial** punya `description` (Inggris, hardcoded di data file) dan adalah satu-satunya group yang deskripsinya dirender — `App.svelte` menampilkannya hanya untuk id berawalan `t_`.
- **Gerbang Dasar & Kombinasi Logika** tidak punya narasi teks; instruksinya tersirat dari tabel kebenaran dan label output.
- Tabel kebenaran di App dibangun dari `level.testCases` + `level.inputs`, dan hanya menampilkan **output pertama** (`Object.values(tc.expectedOutputs)[0]`) — aman untuk level 1-output seperti saat ini, tapi jadi batas kalau nanti ada level multi-output.
- `par.maxComponents` dipakai sebagai acuan kelulusan "par"; `par.maxTicks` didefinisikan di tipe tapi **belum pernah dibaca** kode mana pun.

---

## 10. Temuan & kandidat perbaikan

Diurutkan dari yang paling jelas.

### 10.1 `src/lib/i18n.svelte.ts` — berkas mati + encoding rusak · **SUDAH DIHAPUS**

Isinya satu baris (`export const i18n = { locale: 'id' };`), **tidak diimpor oleh siapa pun**. File ini juga tersimpan sebagai **UTF-16 LE** (BOM `FF FE`), sedangkan seluruh repo lain UTF-8 — akibatnya CodeGraph menandainya `parse_error` ("file is indexed but contributes nothing to the graph") dan tool pembaca file menganggapnya binary.

**Status:** sudah dihapus. Kalau berkas serupa muncul lagi, konversi ke UTF-8 sebelum disimpan.

### 10.3 Nama id level `l3` tidak konsisten

Satu-satunya level di group "Kombinasi Logika" yang tidak berawalan `kl_` (order 1, sisanya `kl_0`…`kl_18` order 2–20). Kalau semua hal lain (progress tersimpan, URL) tidak bergantung pada string id, rename ke `kl_N` supaya konsisten — kalau ragu, biarkan: id lama tetap aman karena progres pakai id sebagai kunci.

### 10.4 Deskripsi level belum terlokalisasi & tidak selalu tampil

`description` hanya ada di 8 level Tutorial, isinya Inggris hardcoded di dalam data — bypass mekanisme `t()`. Padahal jalur lokaliasasi yang benar sudah tersedia (`desc.<levelId>` di `i18n.ts`) dan hanya perlu diaktifkan: hapus syarat `level.id.startsWith('t_')` di `App.svelte` kalau level non-tutorial nanti punya `description`.

### 10.5 `ticks` menyimpan jumlah komponen, diberi label "siklus waktu"

`SimulationResult.ticks` diisi `componentsUsed` (simulator.ts melalui validator), tapi UI menampilkannya sebagai *Clock Cycles / Siklus Waktu*. Ini benar secara desain (metrik par) tapi nama field menyesatkan. Pertimbangkan rename jadi `componentsUsed`, atau sesuaikan label UI.

### 10.6 Jalur hapus kabel tidak ada di UI

`removeWire` ada di store, tapi tidak ada interaksi yang memanggilnya: `Grid` hanya bisa *menambah* kabel, dan menghapus node. Pemain bisa melihat sirkuitnya "macet" kalau salah menyambung — hapus lewat `onNodeRemove` untuk node, bukan kabel.

### 10.7 `.codegraph/` belum di-ignore

Setelah `codegraph init`, direktori ini muncul sebagai satu-satunya item untracked. Tambahkan ke `.gitignore`:

```gitignore
.codegraph/
```

### 10.8 `NOT` tanpa input mengembalikan `1`

Semua gate lain mengembalikan `0` kalau input kurang; `NOT` mengembalikan `1` (karena `inputs.length >= 1 ? … : 1`). Tidak salah sepenuhnya, tapi tidak konsisten — layak diberi komentar atau diseragamkan.

---

## 11. Titik perluasan

**Menambah gerbang baru** (mis. `NAND`) — lima tempat:

1. `engine/types.ts` → tambah ke union `ComponentType`
2. `engine/simulator.ts` → `evaluateNode()`: tambah `case` + rumusnya
3. `components/Node.svelte` → tambah cabang `{:else if type === 'NAND'}` dengan bentuk SVG
4. `data/levels.ts` → masukkan ke `availableComponents` level yang relevan
5. `lib/i18n.ts` → kalau butuh label/nama khusus (saat ini `ComponentPalette` menampilkan nama tipe mentah, mis. tombol bertuliskan `NAND`)

**Menambah level** → cukup tambahkan objek ke array `levels` di `data/levels.ts`; `LevelSelect` otomatis mengelompokkan dan menghitung unlock dari `group` + `order`. Jaga konsistensi: id unik, `order` berurutan dalam group, dan `inputs`/`outputs` dengan `position` di dalam `gridSize`.

**Menambah bahasa** → tambah objek locale baru di `translations` (`i18n.ts`) dengan **kunci yang persis sama** seperti locale `en` (kunci `en` menjadi sumber tipe `t()`), lalu tambah deteksi di blok `typeof window`.

**Mengubah tampilan** → semua warna & efek terpusat di `src/app.css` sebagai CSS variables (`--color-*`, `--signal-*`, `--node-*`) plus class utility (`.cyber-panel`, `.glow-effect`, `.glow-effect-strong`, `.clip-triangle`, `.animate-scanline`, …). Komponen memakainya lewat `var(--…)`, jadi penggantian tema tidak perlu menyentuh komponen.

---

## 12. Cuplikan index CodeGraph

Snapshot saat dokumen ini dibuat (`codegraph status`):

```
Files: 59   Nodes: 1.186   Edges: 2.611   DB: 4.61 MB
41 dari 59 file berasal dari .agents/skills (script skill agent, bukan aplikasi)
18 file kode aplikasi: 7 .svelte, 8 .ts, svelte.config.js, vite.config.ts
Index up to date, tanpa peringatan parse
```

> Catatan: dua berkas mati di §10.1 dan §10.2 sudah dihapus, sehingga hitungan file
> turun dari 61 → 59 dan peringatan `parse_error` tidak muncul lagi.

Perintah berguna saat bekerja di repo ini:

```bash
codegraph status                          # sehat/tidaknya index
codegraph explore "validateCircuit CircuitSimulator simulate"   # mesin logika
codegraph explore "App.svelte startLevel handleRun"             # alur permainan
codegraph context "tambah gerbang NAND"                         # konteks sebelum edit
```