# BrawlhallaProbe (C# lane, v15.0.0)

A stdlib-only .NET 8 console tool that reports the native Brawlhalla runtime
state as one JSON line on stdout. It backs the **BrawlhallaRuntimeBridge**
(the same contract as the Tauri commands in `src-tauri/src/main.rs`) and the
Windows launcher's fallback path.

## Boundary (identical to the bridge)

Filesystem + OS process/window enumeration ONLY. No game-memory reads, no
DLL injection, no packet manipulation, no input injection. The probe can
detect, validate and track the game; it can never select a bot difficulty
in-game (there is no documented public bot-control endpoint).

## Build

Windows host with the .NET 8 SDK (owner-run gate — the sandbox has no
dotnet toolchain, so the binary itself is NOT shipped or claimed tested):

```powershell
cd native/BrawlhallaProbe
.\build.ps1
```

## Run

```text
BrawlhallaProbe                 # standard install search (LOCALAPPDATA,
                                # Program Files Steam library, registry SteamPath)
BrawlhallaProbe --path C:\...   # validate one executable
```

## Output

```json
{"probe":"forge.brawlhalla-probe.v1","state":"not-running","install":{...},
 "process":{"running":false,"processName":null,"processIds":[],"checkedVia":"System.Diagnostics.Process list"},
 "windows":[],"capabilityNote":"..."}
```

`state` uses the bridge's vocabulary: `not-installed | not-running | running`
(the bridge adds `launching / closed / error` around it).

## Honest test gate

| Check | Where it can run | Status |
| --- | --- | --- |
| C# source compiles | Windows host, `dotnet build` | owner-run |
| Probe JSON on a real install | Windows host | owner-run |
| Exit codes (0 / 2 / 3) | Windows host | owner-run |

Nothing in FORGE claims the probe binary was executed here.
