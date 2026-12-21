# Filter Waktu (`pagi`, `siang`, `sore`, `malam`)

Dokumen ini mendefinisikan pewarnaan waktu untuk engine HTML5 Canvas isometrik pixel-art (`scripts/iso-atmosphere-filters.js` dan `scripts/iso-time-cycle.js`). Fitur **musim**, **cuaca**, dan **bulan purnama** telah dihapus.

## Preset Waktu (`TIME_FILTERS`)

| Key | Label | Ikon Lucide | Background | Karakter Warna |
| --- | --- | --- | --- | --- |
| `pagi` | Pagi | `sunrise` | `#1c2224` | Hangat lembut di highlight, bayangan biru tipis |
| `siang` | Siang | `sun` | `null` (pakai `THEME.background`) | Netral (bypass filter) |
| `sore` | Sore | `sunset` | `#241918` | Golden hour hangat keemasan, bayangan keunguan |
| `malam` | Malam | `moon` | `#0d121c` | Gelap dingin kebiruan, kontras lembut |

## Siklus Waktu 24 Jam (`scripts/iso-time-cycle.js`)

- Preset jam: `pagi` (`6.0`), `siang` (`12.0`), `sore` (`17.5`), `malam` (`22.0`).
- Rasio kecepatan: `CLOCK_RATIOS = [1, 2, 5, 10]` (detik real per jam isometrik).
- Interpolasi filter kontinu memakai `sampleContinuousTimeFilter(hour, baseBgHex)`.
- **Tanpa siklus bayangan:** bayangan objek tetap statis midday (`scripts/iso-shadow-system.js`).
