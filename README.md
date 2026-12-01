# ♞ Catur Berdua

Catur dua pemain langsung di browser (peer-to-peer lewat WebRTC/PeerJS). Tanpa login, tanpa database, tanpa backend. Detail lengkap ada di [PRD.md](PRD.md).

## Fitur

- **Main pakai kode 4 digit:** isi username → **Buat kode** (dapat kode, mis. `4821`) atau **Gabung** dengan kode teman. Kode juga bisa dibagikan lewat link `…/?kode=4821`.
- Aturan catur lengkap (skak, skakmat, rokade, en passant, promosi, remis).
- **Jam catur ala turnamen** (opsional): Tanpa waktu, Bullet 1+0, Blitz 3+2 / 5+0, Rapid 10+0 / 15+10, Klasik 30+0.
- Menyerah, tawaran remis, main lagi dengan warna bertukar.
- **3 gaya bidak:** Klasik, Simbol, Koin.
- Refresh di tengah permainan tidak menghilangkan papan maupun jam.

## Menjalankan di komputer

```bash
npm install
npm run dev
```

Buka `http://localhost:5173` di dua tab atau dua perangkat. Tab pertama menekan **Buat kode** (main Putih), tab kedua **Gabung** dengan kode itu (main Hitam).

## Deploy ke Vercel

1. Push folder ini ke GitHub.
2. Di Vercel: **Add New → Project**, pilih repo-nya (preset **Vite** terdeteksi otomatis).
3. (Opsional) Tambahkan environment variable `VITE_GAME_ID`, teks acak sebagai awalan ID koneksi, misalnya `catur-irfan-8f3k2x9q`. Tanpa ini pun aplikasi tetap jalan.
4. **(Sangat disarankan) TURN server**, supaya pemain di jaringan berbeda (data seluler, WiFi kantor/kampus) bisa tersambung. Daftar gratis di [metered.ca](https://www.metered.ca/stun-turn), buat TURN credential, lalu isi `VITE_TURN_URLS` (dipisah koma), `VITE_TURN_USERNAME`, dan `VITE_TURN_CREDENTIAL`. Contohnya ada di `.env.example`.
5. Deploy, lalu bagikan URL-nya ke teman. Setiap permainan memakai kode 4 digit sendiri.

> Variabel `VITE_*` dibaca saat build, jadi **redeploy** setiap kali kamu mengubahnya di Vercel.

## Struktur

```
src/
  App.tsx               alur: isi nama → lobi (buat / gabung kode) → permainan
  components/
    NameForm.tsx        input username
    Lobby.tsx           buat kode 4 digit / gabung dengan kode
    ConnectionInfo.tsx  rincian & riwayat koneksi
    Game.tsx            status, jam, papan, tombol, hasil
    GameBoard.tsx       react-chessboard
    Settings.tsx        pilihan waktu & gaya bidak
    MoveList.tsx        daftar langkah
  lib/
    useGame.ts          koneksi PeerJS + state chess.js + jam
    protocol.ts         tipe pesan antar browser
    timeControl.ts      daftar kontrol waktu
    pieces.tsx          gaya bidak Simbol & Koin
```
