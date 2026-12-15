# Node-API Native Module Showcase

Registers a C++17 native module (`NativeHash`) directly inside the Lynx runtime via [Weak Node-API](https://www.npmjs.com/package/@lynx-js/weak-node-api) and `LYNX_REGISTER_NATIVE_MODULE`, so Lynx background thread code calls `NativeModules.NativeHash.digest()` and `NativeModules.NativeHash.runtimeInfo()` synchronously in-process with zero cross-process IPC.

## Key files

- `native_hash.cc` — Single cross-platform C++17 Weak Node-API module (SHA-256, CRC-32, UTF-8 stats, and runtime metadata) registered with `LYNX_REGISTER_NATIVE_MODULE("NativeHash", CreateModule, nullptr)`.
- `main.cjs` — Loads `build/native_hash.node` and opens a `LynxWindow` with zero main-process IPC handlers.
- `src/app/App.tsx` — Calls `NativeModules.NativeHash` directly from Lynx BTS (`'background only'`).

## Run standalone (website example layout)

```bash
pnpm --filter @lynxtron-examples/node-api-module run build:native-module
pnpm --filter @lynxtron-examples/node-api-module start
```

## Run showcase layout (`dist/desktop`)

```bash
pnpm --filter @lynxtron-examples/node-api-module run build
pnpm --filter @lynxtron-examples/node-api-module run start:showcase
```

## Test

```bash
pnpm --filter @lynxtron-examples/node-api-module test
```
