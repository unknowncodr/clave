# Clave identity

See `identity.png` for the sheet. The icon is in `icon/`: four-leaf clover, empty C, lucky leaf, stem, exactly 200 blocks.

| Colour | Hex | Use |
|---|---|---|
| Ink | `#0B1F15` | Text on light (17.2:1 on white), dark areas |
| Forest | `#0E6B3D` | Large green areas; white text on it is 6.6:1 |
| Leaf | `#12804A` | The mark on white; white text on it is 5.0:1 |
| Bright | `#3DDC84` | The mark on dark (9.6:1 on Ink). Never text on white (1.8:1) |
| Mint | `#B6F5CF` | Accents on Forest (5.3:1) |
| Mist | `#EAF5EE` | Quiet backgrounds |
| Soft | `#4A6055` | Secondary text (6.8:1 on white, 6.1:1 on Mist) |

**Type:** Familjen Grotesk, bold with tight spacing for headings, regular for text. Open Font License, self-hosted.

**The mark:** Leaf with the lucky leaf in `#4CC27F` on light, Bright with Mint on dark, Mint with white on Forest, or one colour. The C always shows the background through. Keep free space around it of at least two blocks. No outlines, shadows or gradients.

**Sizes:** the full icon sits on a 20 x 20 grid, so use 20, 40, 60 px and so on. Under 40 px use `clave-small.svg`, the same clover without the stem on a 16 x 16 grid, for 16, 32 and 48 px.

**Files:** `make-icon.js` writes the icon, the favicon and the 200 squares on the site. Earlier rounds are in `concepts/` and `round2/`.
