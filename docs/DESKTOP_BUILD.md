# Forge 1.2.0 — Windows desktop build

Forge now has an active Tauri 2 Windows bundle configuration and a Windows CI workflow. This is build configuration, not proof that a native installer has already been compiled.

## Local Windows prerequisites

1. Install Node.js 22 or a supported current LTS release.
2. Install Rust using rustup and the stable toolchain.
3. Install Microsoft's C++ Build Tools with the MSVC toolchain and Windows SDK.
4. Ensure the Microsoft Edge WebView2 runtime is available.
5. For MSI packaging, enable the Windows VBScript optional feature if the WiX build reports a missing `light.exe` requirement.

Official Tauri setup references:

- https://v2.tauri.app/start/prerequisites/
- https://v2.tauri.app/distribute/windows-installer/
- https://v2.tauri.app/reference/config/

## Build

From the project root in PowerShell:

```powershell
npm install
npm run check
npm run desktop:dev
```

To create release installers:

```powershell
npm run desktop:build
```

The Tauri configuration requests both NSIS (`.exe`) and MSI (`.msi`) outputs. Expected output directories are:

- `src-tauri/target/release/bundle/nsis/`
- `src-tauri/target/release/bundle/msi/`

Build the MSI on Windows. Tauri's Windows installer documentation states that WiX-based MSI packages are created on Windows; NSIS also has supported cross-compilation paths, but this project CI intentionally builds both packages on a Windows runner.

## Continuous integration

`.github/workflows/windows-desktop.yml` runs on manual dispatch or a pushed `v*` tag. It installs Node and Rust, runs the full source test suite, builds both Windows installer targets and uploads the output as a workflow artifact.

The workflow has not run from this authoring environment. A successful local web build or ZIP check does not certify a native Windows installer. Do not distribute an installer until the Windows workflow is green and the resulting installer has been installed and smoke-tested on a clean Windows machine.
