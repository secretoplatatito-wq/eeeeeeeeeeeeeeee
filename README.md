# COOLEXC

Controlled Roblox client customization environment for personal camera controls, visual overlays, local input remapping, frame-time telemetry, and capability-gated Luau utilities.

COOLEXC is **not** an exploit executor. It does not inject into the protected Roblox client, manipulate other players, modify server state, or include aim assistance / target locking.

## Project Structure

- `src/` — Interactive desktop and mobile web workbench (React + TypeScript + Vite)
- `src/engine/` — Pure logic modules (capability validator, Luau sandbox, input conflict detector, presets, module exporter) with `node:test` unit tests
- `roblox/shared/` — Standalone Luau modules (`PermissionManager`, `CameraEngine`, `InputEngine`, `PerformanceEngine`, `SafetySystem`)
- `roblox/client/` — Refactored visual-only `SniperScopeOverlay.client.luau` LocalScript
- `default.project.json` — Rojo configuration syncing `roblox/` into Roblox Studio
- `.github/workflows/build-windows.yml` — Automated GitHub Actions workflow running type checks, unit tests, and production bundle builds on `windows-latest`

## Local Development

```bash
npm install
npm run dev
```

## Verification

```bash
npm run lint
npm test
npm run build
```

## Roblox Studio Usage (Rojo)

```bash
rojo serve default.project.json
```

Connect from Roblox Studio using the Rojo plugin to sync `COOLEXC` modules into `ReplicatedStorage` and `COOLEXC_Client` into `StarterPlayerScripts`.

## Honest Technical Limitations

- **Supported environments**: Designed for Roblox Studio plugins, Rojo-synced development places, and experiences you control. Arbitrary injection into live third-party Roblox games is intentionally excluded.
- **Frame interpolation**: Luau cannot synthesize new rendered GPU frames to raise true engine FPS. `PerformanceEngine.luau` instead provides real `RunService.RenderStepped` frame-time profiling and delta-aware camera smoothing.
- **Excluded reference script logic**: `findBestTarget()`, `isValidTarget()`, `lockedTarget`, `AimAssistRadius`, `AimAssistStrength`, nearby transparency manipulation, world-part scanning, excessive camera offsets, and unnecessary streaming requests are excluded by design.
- **Native builds**: `.github/workflows/build-windows.yml` builds and uploads the web bundle artifact on GitHub Actions. Native Android APK compilation requires adding a Gradle wrapper and Kotlin project under `android/`.
