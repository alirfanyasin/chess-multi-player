# PRD — Catur Dua Pemain (Peer-to-Peer)

| | |
|---|---|
| **Versi** | 1.0 (MVP) |
| **Tanggal** | 30 November 2026 |
| **Status** | Disetujui untuk dikembangkan |

---

## 1. Ringkasan

Web game catur sederhana untuk **dua orang saja** (saya dan teman saya) yang bermain langsung di browser. Tidak ada login, tidak ada database, tidak ada room, dan tidak ada layanan pihak ketiga berbayar atau berakun. Cukup buka website yang sama, isi username, dan langsung main.

Filosofinya: **seperti main catur di dunia nyata.** Papan ada selama permainan berlangsung. Kalau papannya "dibereskan" (tab ditutup), permainan selesai.

## 2. Tujuan

- Bisa bermain catur realtime berdua dari dua perangkat berbeda.
- Setup nol: buka URL, isi nama, main.
- Kode kecil, mudah dipahami, tanpa over-engineering.
- Hosting gratis di Vercel.

## 3. Bukan Tujuan (Out of Scope)

- Login, akun, atau profil pemain.
- Database atau riwayat permainan di server.
- Sistem room, lobby, atau link undangan.
- Lebih dari 2 pemain atau mode penonton.
- Matchmaking, rating ELO, atau lawan AI/komputer.
- Aplikasi mobile native.

## 4. Pengguna

Hanya dua orang yang saling kenal dan sepakat bermain pada waktu yang sama.

## 5. Alur Pengguna

```
Pemain A buka web ──► isi username ──► "Menunggu lawan..." (jadi Putih)
                                                 │
Pemain B buka web ──► isi username ──► tersambung ke A (jadi Hitam)
                                                 │
                                   Papan muncul di kedua sisi ──► Main
                                                 │
                       Skakmat / remis / menyerah ──► tombol "Main Lagi"
```

1. Pemain membuka website.
2. Pemain memasukkan username (disimpan di `localStorage` agar tidak perlu diisi ulang).
3. Aplikasi otomatis menentukan peran:
   - Kalau belum ada yang menunggu, pemain menjadi **Pemain 1 (Putih)** dan menunggu.
   - Kalau sudah ada yang menunggu, pemain menjadi **Pemain 2 (Hitam)** dan langsung tersambung.
4. Kedua pemain melihat papan dan nama lawan. Putih jalan duluan.
5. Setelah permainan selesai, salah satu menekan **"Main Lagi"**. Papan direset dan warna ditukar.

## 6. Fitur MVP

| # | Fitur | Keterangan |
|---|---|---|
| F1 | Input username | Wajib diisi, maksimal 20 karakter, disimpan di `localStorage`. |
| F2 | Penentuan peran otomatis | Yang pertama masuk mendapat Putih, yang kedua mendapat Hitam. Tanpa room. |
| F3 | Status koneksi | Menampilkan "Menunggu lawan…", "Tersambung dengan {nama}", atau "Lawan terputus". |
| F4 | Papan catur interaktif | Drag-drop bidak. Papan diputar sesuai warna pemain (Hitam melihat dari sisi hitam). |
| F5 | Validasi langkah | Semua aturan catur resmi lewat chess.js: skak, skakmat, stalemate, rokade, en passant, promosi, dan remis (pengulangan 3x, aturan 50 langkah, material tidak cukup). |
| F6 | Giliran | Pemain hanya bisa menggerakkan bidak miliknya saat gilirannya. |
| F7 | Sinkronisasi realtime | Langkah langsung muncul di papan lawan. |
| F8 | Promosi bidak | Pemain memilih bidak promosi (Ratu/Benteng/Gajah/Kuda). |
| F9 | Indikator permainan | Giliran siapa, peringatan "Skak!", dan highlight langkah terakhir. |
| F10 | Akhir permainan | Pesan hasil: skakmat (siapa menang), remis (alasannya), atau menyerah. |
| F11 | Menyerah | Tombol "Menyerah" dengan konfirmasi. |
| F12 | Main Lagi | Mereset papan dan menukar warna. Bisa ditekan salah satu pemain setelah permainan selesai. |
| F13 | Daftar langkah | Riwayat langkah dalam notasi SAN (misalnya `e4`, `Nf3`, `O-O`). |
| F14 | Jam catur (opsional) | Pilihan waktu ala turnamen, berlaku untuk kedua pemain: Tanpa waktu, Bullet 1+0, Blitz 3+2, Blitz 5+0, Rapid 10+0, Rapid 15+10, Klasik 30+0 (format `menit + detik tambahan per langkah`, sistem Fischer). Bisa diubah sebelum langkah pertama atau setelah permainan selesai, dan pilihan langsung tersinkron ke lawan. |
| F15 | Aturan jam | Jam mulai berjalan setelah kedua pemain melakukan langkah pertamanya. Jam dihentikan sementara saat lawan terputus. Waktu habis berarti kalah, **kecuali** lawan tidak punya bahan untuk skakmat (hanya raja, atau raja + satu gajah/kuda), maka hasilnya remis (aturan FIDE). Di bawah 20 detik jam berwarna merah, dan di bawah 10 detik tampil persepuluhan detik. |
| F16 | Tawaran remis | Pemain bisa menawarkan remis; lawan memilih Terima atau Tolak. Tawaran otomatis batal kalau ada langkah baru. |
| F17 | Gaya bidak | Tiga pilihan: **Klasik** (bawaan), **Simbol** (glyph catur besar dengan garis tepi), dan **Koin** (bidak di dalam lingkaran, raja bercincin emas). Pilihan hanya berlaku di layar masing-masing pemain dan disimpan di `localStorage`. |

### Nice to have (setelah MVP)

- Suara bidak bergerak dan saat skak.
- Chat singkat.

## 7. Tech Stack

| Bagian | Teknologi | Alasan |
|---|---|---|
| Build tool | **Vite** | Ringan dan cepat, output berupa file statis. |
| UI | **React + TypeScript** | Komponen sederhana dan type-safe. |
| Styling | **CSS biasa** (atau Tailwind bila perlu) | Tanpa beban tambahan. |
| Papan | **react-chessboard** | Papan siap pakai dengan drag-drop. |
| Aturan catur | **chess.js** | Validasi aturan catur yang lengkap dan teruji. |
| Koneksi P2P | **PeerJS** | Pembungkus WebRTC yang sederhana. |
| Hosting | **Vercel** | Hosting statis gratis. |

**Tanpa:** backend sendiri, database, API key, akun layanan pihak ketiga.

> **Catatan:** PeerJS memakai server sinyal publik gratis (`0.peerjs.com`) **hanya untuk handshake awal**, tanpa akun dan tanpa API key. Setelah tersambung, semua data langkah mengalir langsung antar browser.

## 8. Arsitektur

```
 Browser A (Putih)                          Browser B (Hitam)
┌──────────────────┐   WebRTC DataChannel  ┌──────────────────┐
│ React UI         │◄─────────────────────►│ React UI         │
│ chess.js (state) │   (langkah, nama, dll)│ chess.js (state) │
│ PeerJS           │                       │ PeerJS           │
└────────┬─────────┘                       └────────┬─────────┘
         │      handshake awal saja (signaling)     │
         └──────────────► PeerJS Cloud ◄────────────┘

 Vercel: hanya menyajikan file statis (HTML/JS/CSS)
```

### 8.1 Penentuan peran (tanpa room)

Digunakan satu **ID tetap** dari environment variable, misalnya `VITE_GAME_ID=catur-irfan-2026`. ID ini sebaiknya unik dan sulit ditebak supaya orang lain tidak ikut masuk.

```
HOST_ID = `${VITE_GAME_ID}-p1`

1. Coba buat Peer dengan id = HOST_ID
   ├─ Berhasil          → saya Pemain 1 (Putih), tunggu koneksi masuk
   └─ Error "unavailable-id" (ID sudah dipakai)
        → buat Peer dengan id acak
        → connect(HOST_ID)
        → saya Pemain 2 (Hitam)
```

- Pemain 1 hanya menerima **satu** koneksi. Koneksi ketiga langsung ditolak dengan pesan `{ type: "full" }`.
- **Sumber kebenaran (source of truth):** Pemain 1. Pemain 2 menerima state awal dari Pemain 1 saat tersambung.

### 8.2 Protokol pesan (JSON lewat DataChannel)

| Tipe | Arah | Payload | Fungsi |
|---|---|---|---|
`Snapshot = { pgn, tc, clock, end }` adalah seluruh state permainan: posisi + riwayat (PGN), kontrol waktu, sisa waktu kedua pemain, dan akhir permainan manual (menyerah, waktu habis, atau remis disepakati).

| Tipe | Arah | Payload | Fungsi |
|---|---|---|---|
| `hello` | P2 → P1 | `{ name, color, game: Snapshot }` | Perkenalan dari Pemain 2, sekaligus membawa papannya. Kalau papan P2 lebih banyak langkahnya (P1 baru refresh), P1 memakai papan P2. |
| `welcome` | P1 → P2 | `{ name, yourColor, game: Snapshot }` | Nama Pemain 1, warna Pemain 2, dan state permainan saat ini. |
| `ping` | dua arah | `{}` | Detak jantung tiap 3 detik. Tidak ada pesan selama 10 detik berarti lawan dianggap terputus. |
| `full` | P1 → P3 | `{}` | Permainan sudah penuh. |
| `move` | dua arah | `{ from, to, promotion?, clock }` | Satu langkah + sisa waktu kedua pemain (sudah termasuk increment). Penerima memvalidasi ulang dengan chess.js. |
| `settings` | dua arah | `{ tc }` | Ganti kontrol waktu. |
| `end` | dua arah | `{ end, clock }` | Menyerah, waktu habis, atau remis disepakati. |
| `draw-offer` / `draw-decline` | dua arah | `{}` | Tawaran remis dan penolakannya. Penerimaan dikirim sebagai `end`. |
| `new-game` | dua arah | `{}` | Reset papan dan jam, lalu tukar warna. |

**Siapa yang menyatakan waktu habis:** pemain yang jamnya sedang berjalan menyatakan dirinya kehabisan waktu, karena jam di browsernya paling akurat. Kalau dia tidak merespons (lag atau tab tertidur), lawan menyatakannya setelah toleransi 2 detik.

### 8.3 State aplikasi (di memori browser)

```ts
type GameState = {
  status: "starting" | "waiting" | "connecting" | "connected" | "full" | "failed";
  myColor: "w" | "b";
  opponentName: string | null;
  tc: string;                  // id kontrol waktu, mis. "3+2" atau "none"
  clock: { w: number; b: number } | null;  // sisa waktu (ms)
  end: ManualEnd | null;       // menyerah / waktu habis / remis disepakati
  drawOffer: "sent" | "received" | null;
  // + instance chess.js (posisi + riwayat)
};
```

## 9. Edge Case

| Kasus | Perilaku |
|---|---|
| Lawan menutup tab atau terputus | Tampilkan "Lawan terputus". Papan dibekukan, pemain yang tersisa tetap memegang posisi papan dan menunggu lawan masuk lagi. |
| Salah satu pemain refresh | Pemain yang tersisa memegang papan (kalau perlu mengambil alih ID `-p1`). Yang refresh masuk lagi dan papannya dipulihkan. Permainan baru hilang kalau **kedua** pemain menutup tab. |
| Kedua pemain membuka web bersamaan | Satu berhasil mengambil `HOST_ID`, yang lain otomatis menjadi Pemain 2. |
| Orang ketiga membuka web | Menerima pesan "Permainan sudah penuh". |
| Langkah tidak valid diterima | Diabaikan dan dicatat di console. Tidak seharusnya terjadi kalau kedua klien jujur. |
| ID Pemain 1 masih tercatat di server sinyal (browser ditutup paksa) | Pemain 2 tidak mendapat jawaban dalam 8 detik, lalu mencoba ulang dari awal (hingga 15 kali) sampai ID itu dilepas atau diambil alih. |
| Gagal tersambung (NAT ketat atau jaringan seluler) | Setelah semua percobaan ulang gagal, tampilkan pesan "Gagal tersambung, coba jaringan lain / Wi-Fi". |
| Lawan terputus saat jam berjalan | Jam dihentikan sementara dan sisa waktu disimpan. Jam lanjut setelah lawan tersambung lagi. |
| Pemain 2 masuk sebelum Pemain 1 | Pemain 2 justru menjadi Pemain 1 (siapa cepat dia dapat). Tidak masalah. |

## 10. Kebutuhan Non-Fungsional

- **Responsif:** nyaman di desktop dan HP (papan menyesuaikan lebar layar).
- **Latensi:** langkah muncul di papan lawan kurang dari 500 ms di jaringan normal.
- **Ukuran bundle:** kurang dari 300 KB (gzip).
- **Browser:** Chrome, Edge, Firefox, dan Safari versi terbaru.
- **Privasi:** tidak ada data yang disimpan di server mana pun.

## 11. Struktur Proyek

```
chess-multi-player/
├─ index.html
├─ package.json
├─ vite.config.ts
├─ .env.example          # VITE_GAME_ID=catur-ganti-dengan-kode-unik
└─ src/
   ├─ main.tsx
   ├─ App.tsx            # alur: input nama → koneksi → papan
   ├─ components/
   │  ├─ NameForm.tsx
   │  ├─ Game.tsx        # status koneksi, jam, giliran, hasil, tombol
   │  ├─ GameBoard.tsx   # react-chessboard
   │  ├─ Settings.tsx    # pilihan waktu & gaya bidak
   │  └─ MoveList.tsx
   ├─ lib/
   │  ├─ useGame.ts      # koneksi PeerJS + state chess.js + jam
   │  ├─ protocol.ts     # tipe pesan
   │  ├─ timeControl.ts  # daftar kontrol waktu & format jam
   │  └─ pieces.tsx      # gaya bidak Simbol & Koin
   └─ styles.css
```

## 12. Deployment

1. Push repo ke GitHub.
2. Import repo di Vercel (framework preset: **Vite**).
3. Tambahkan environment variable `VITE_GAME_ID` dengan kode unik.
4. Deploy, lalu bagikan URL ke teman.

## 13. Kriteria Penerimaan (Acceptance Criteria)

- [ ] Dua browser di perangkat berbeda bisa tersambung hanya dengan membuka URL yang sama.
- [ ] Pemain pertama otomatis Putih, pemain kedua otomatis Hitam.
- [ ] Browser ketiga menerima pesan "Permainan sudah penuh".
- [ ] Langkah ilegal tidak bisa dilakukan, dan bidak lawan tidak bisa digerakkan.
- [ ] Langkah muncul di papan lawan secara realtime.
- [ ] Rokade, en passant, dan promosi berfungsi di kedua sisi.
- [ ] Skakmat, stalemate, dan remis terdeteksi dan ditampilkan ke kedua pemain.
- [ ] Tombol Menyerah dan Main Lagi berfungsi, dan warna bertukar pada permainan baru.
- [ ] Pilihan waktu tersinkron ke lawan, hanya bisa diubah sebelum langkah pertama atau setelah selesai.
- [ ] Jam berjalan bergantian, increment ditambahkan, dan waktu habis menghasilkan kalah (atau remis bila lawan tidak punya bahan skakmat).
- [ ] Tawaran remis bisa diterima atau ditolak.
- [ ] Tiga gaya bidak bisa dipilih dan tersimpan setelah reload.
- [ ] Status "Lawan terputus" muncul saat tab lawan ditutup.
- [ ] Aplikasi berjalan di Vercel tanpa backend dan tanpa database.

## 14. Risiko

| Risiko | Dampak | Mitigasi |
|---|---|---|
| Server sinyal publik PeerJS sedang down | Tidak bisa tersambung | Jarang terjadi. Kalau perlu, nanti bisa memakai PeerServer sendiri. |
| Koneksi WebRTC gagal di jaringan tertentu | Tidak bisa main | Gunakan Wi-Fi rumah. Server TURN berada di luar scope MVP. |
| Orang lain menebak `VITE_GAME_ID` | Orang asing bisa ikut masuk | Gunakan ID yang panjang dan acak. |
| Refresh menghilangkan permainan | Permainan harus diulang | Diterima sebagai filosofi. Ada opsi simpan ke `localStorage` setelah MVP. |
