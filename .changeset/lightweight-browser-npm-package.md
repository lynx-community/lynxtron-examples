---
"@lynxtron-examples/browser": patch
---

Exclude the staged `.lynxtron` CEF native runtime from the published npm tarball while retaining the desktop bundle, host scripts, preview thumbnails, and authored sources for documentation and source consumers. Platform-specific GitHub Release archives consumed by Lynxtron Go continue to bundle `dist_precompiled` with native CEF assets.
