# @lynxtron-examples/browser

## 0.1.4

### Patch Changes

- 8329e11: Exclude the staged `.lynxtron` CEF native runtime from the published npm tarball while retaining the desktop bundle, host scripts, preview thumbnails, and authored sources for documentation and source consumers. Platform-specific GitHub Release archives consumed by Lynxtron Go continue to bundle `dist_precompiled` with native CEF assets.

## 0.1.3

### Patch Changes

- 097a2ab: Use canonical Git repository URLs in public showcase package metadata.

## 0.1.2

### Patch Changes

- 835a472: Publish Browser, Cross-platform Notes and Native Texture Canvas to npm so documentation sites can consume versioned showcase packages without downloading GitHub Release archives.

## 0.1.1

### Patch Changes

- 963e0e2: Add a Browser gallery thumbnail matching the existing showcase style, bundle it in Lynxtron Go, and include the PNG and editable SVG in the Browser package.
- 9756505: Fix the Browser maximize/restore button to use native window state and unmaximize, preserving native restore bounds and respecting changes made through system window controls.

## 0.1.0

### Minor Changes

- bfae767: Port the upstream Lynxtron Browser desktop demo as a showcase. Keep tgz packing
  blocked until coordinated stable Lynxtron/CEF/tooling 0.0.23 or newer is installed
  and platform acceptance is completed.
