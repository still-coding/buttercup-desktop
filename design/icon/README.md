# ButtercuPQ icon ("Lattice lock")

Vector sources for every app and tray icon. The padlock is the original Buttercup
artwork (brand and identity by Mohammad Amiri and Arash Asghari), traced to vector
(`trace.py`, within ~1 px of the original); the 3×3 lattice in place of the keyhole
stands for the lattice-based post-quantum cryptography (ML-KEM) ButtercuPQ adds.

| File | Use |
|------|-----|
| `L-squircle.svg` | Desktop app icon (`resources/build/icon.*`, `icons/`), About logo, mobile in-app logo |
| `L-android.svg`, `L-round.svg` | Android launcher icons (`mipmap-*/ic_launcher*.png`) |
| `tray-white.svg`, `tray-black.svg` | Tray icons (Linux/Windows white, macOS template black) |

Regenerate with `rsvg-convert` and ImageMagick: see `export.py` (paths in it are absolute
to the original checkout; adjust before running).
