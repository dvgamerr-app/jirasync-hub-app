# glib 0.18.5

This directory contains the published crate from crates.io. The original crate
archive has SHA-256 checksum `233daaf6e83ae6a12a52055f568f9d7cf4671dabb78ff9560ab6da230ce00ee5`.

The only source change is the gtk-rs fix for RUSTSEC-2024-0429 in
`src/variant_iter.rs`. It matches upstream commit
[b5a4071](https://github.com/gtk-rs/gtk-rs-core/commit/b5a4071e439bef2b5eea76c3aa25e5ae84839e34)
and the [Debian glib 0.18 backport](https://sources.debian.org/patches/rust-glib-0.18/0.18.5-7/).
Remove this override when Tauri on Linux resolves a supported release of glib
with the fix. The version remains 0.18.5 so GTK 3 resolves the rest of the
original dependency graph.
