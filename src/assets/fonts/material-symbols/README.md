# Material Symbols Rounded

Derived from the `material-symbols` npm package, licensed under Apache-2.0.
The font retains all glyphs and the weight axis. Its FILL, GRAD and opsz axes
are fixed at 0, 0 and 24, matching the values used by QHub. To regenerate after
updating the package, install fonttools with Brotli support and run:

```sh
fonttools varLib.instancer node_modules/material-symbols/material-symbols-rounded.woff2 FILL=0 GRAD=0 opsz=24 --output=src/assets/fonts/material-symbols/rounded-wght.woff2
```
