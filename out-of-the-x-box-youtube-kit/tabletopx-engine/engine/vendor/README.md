# TabletopX Local Vendor Directory

Zero-build offline third-party bundles and datasets loaded via `vendor/vendors.js` (`window.TabletopVendors`).

- **`vendors.js`**: Safe pluggable bootstrap exposing `TabletopVendors.getIconSvg()`, `loadMap()`, `renderLatex()`, `renderLottieAt()`, `createStaticChart()`, and `drawRough()`.
- **`icons-core.json`**: Bundled offline Iconify core dictionary (`lucide`, `tabler`, `ph`, `mdi`, `simple-icons`, `circle-flags` in `prefix:name` format).
- **`maps/world-110m.json` & `maps/india-states.json`**: Offline baseline geographic datasets.
- **Full UMD Bundles (Windows 11 Hydration)**: Run once when online:
  ```powershell
  python engine/cli.py fetch-vendors
  ```
  Downloads pinned UMD copies + KaTeX `.woff2` fonts (`lucide`, `d3-geo`, `topojson-client`, `katex`, `roughjs`, `lottie-web`, `chart.js`) locally into this directory. After that, Playwright MP4 rendering stays 100% offline with zero CDN links.
