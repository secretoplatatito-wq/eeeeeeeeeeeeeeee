# COOLEXC

Controlled Roblox client customization environment for personal camera controls, visual overlays, local input remapping, frame-time telemetry, and capability-gated Luau utilities.

COOLEXC is **not** an exploit executor. It does not inject into the protected Roblox client, manipulate other players, modify server state, or include aim assistance / target locking.

## Project Structure

- `src/` — Interactive desktop and mobile web workbench (React + TypeScript + Vite)
- `src/engine/` — Pure logic modules (capability validator, Luau sandbox, input conflict detector, presets, module exporter) with `node:test` unit tests
- `roblox/shared/` — Standalone Luau modules (`PermissionManager`, `CameraEngine`, `InputEngine`, `PerformanceEngine`, `SafetySystem`)
- `roblox/client/` — Refactored visual-only `SniperScopeOverlay.client.luau` LocalScript
- `default.project.json` — Rojo configuration syncing `roblox/` into Roblox Studio
- `.github/workflows/build-windows.yml` — Automated GitHub Actions workflow compiling a portable Windows executable (`COOLEXC-1.0.0.exe`) via Electron on `windows-latest`, uploading it as an artifact, and publishing it to GitHub Releases

## Download Windows `.exe`

Every push to `main` (or manual run from the **Actions** tab) triggers `.github/workflows/build-windows.yml` and produces a portable single-file **`COOLEXC-1.0.0.exe`**:

- **GitHub Releases**: Open your repo's **Releases** page → **COOLEXC Windows (.exe)** → download `COOLEXC-1.0.0.exe`.
- **Actions Artifacts**: Open **Actions** → latest **Build COOLEXC Windows EXE** run → **Artifacts** → download `COOLEXC-Windows-EXE`.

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
- **Native builds**: `.github/workflows/build-windows.yml` builds and publishes the portable Windows `.exe` via GitHub Actions on `windows-latest` (it is unsigned, so Windows SmartScreen may show a prompt on first launch). Native Android APK compilation requires adding a Gradle wrapper and Kotlin project under `android/`.
