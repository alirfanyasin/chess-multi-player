# ♞ Catur Berdua

Catur dua pemain langsung di browser (peer-to-peer lewat WebRTC/PeerJS). Tanpa login, tanpa database, tanpa backend. Detail lengkap ada di [PRD.md](PRD.md).

## Fitur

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

Buka `http://localhost:5173` di dua tab atau dua perangkat. Yang pertama masuk jadi Putih, yang kedua jadi Hitam.

## Deploy ke Vercel

1. Push folder ini ke GitHub.
2. Di Vercel: **Add New → Project**, pilih repo-nya (preset **Vite** terdeteksi otomatis).
3. Tambahkan environment variable `VITE_GAME_ID` berisi kode panjang dan acak, misalnya `catur-irfan-8f3k2x9q`.
4. Deploy, lalu bagikan URL-nya ke teman.

> Siapa pun yang membuka URL yang sama akan masuk ke permainan yang sama. Jadi pakai `VITE_GAME_ID` yang sulit ditebak.

## Struktur

```
src/
  App.tsx               alur: isi nama → permainan
  components/
    NameForm.tsx        input username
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
