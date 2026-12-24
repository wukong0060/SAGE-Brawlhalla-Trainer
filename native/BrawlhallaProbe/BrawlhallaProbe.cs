// SAGE FORGE — BrawlhallaProbe (v15.0.0)
//
// A stdlib-only .NET console probe that reports the native Brawlhalla
// runtime state as JSON for the FORGE launcher and the BrawlhallaRuntimeBridge
// fallback path. Filesystem and OS process/window enumeration ONLY:
// no game-memory reads, no DLL injection, no input injection — the same
// boundary the bridge's Tauri commands enforce.
//
// Build (Windows host):  dotnet build -c Release   (or .\build.ps1)
// Run:                   BrawlhallaProbe [--path C:\...\Brawlhalla.exe]
// Output: single JSON line on stdout:
//   { "probe": "forge.brawlhalla-probe.v1", "state": "...", "install": {...},
//     "process": {...}, "windows": [...], "capabilityNote": "..." }
//
// Exit codes: 0 = probed fine, 2 = bad arguments, 3 = probe error.

using System.Diagnostics;
using System.Text.Json;

namespace Forge.BrawlhallaProbe;

internal static class Program
{
    private const string ProbeSchema = "forge.brawlhalla-probe.v1";
    private static readonly string[] ProcessNames = { "BrawlhallaSteam", "Brawlhalla" };
    private static readonly string[] RelativeCandidates =
    {
        Path.Combine("Brawlhalla", "Brawlhalla.exe"),
        Path.Combine("Brawlhalla", "BrawlhallaSteam.exe"),
    };

    private static int Main(string[] args)
    {
        try
        {
            string? explicitPath = null;
            for (int i = 0; i < args.Length; i++)
            {
                if (args[i].Equals("--path", StringComparison.OrdinalIgnoreCase) && i + 1 < args.Length)
                {
                    explicitPath = args[++i];
                }
                else
                {
                    Console.Error.WriteLine($"unknown argument: {args[i]}");
                    return 2;
                }
            }

            var install = explicitPath is not null ? ValidateExplicit(explicitPath) : DetectStandardInstall();
            var process = ProbeProcess();
            var windows = process["running"] as bool? == true ? ProbeWindowTitles((List<int>)process["processIds"]!) : new List<string>();
            var state = process["running"] as bool? == true ? "running"
                : install["installed"] as bool? == true ? "not-running"
                : "not-installed";

            var payload = new Dictionary<string, object?>
            {
                ["probe"] = ProbeSchema,
                ["state"] = state,
                ["install"] = install,
                ["process"] = process,
                ["windows"] = windows,
                ["capabilityNote"] = "The bridge can detect, launch and track Brawlhalla. It cannot select the bot difficulty in-game — that selection stays with the player and is recorded as requested/confirmed/verified, never assumed applied.",
            };
            Console.WriteLine(JsonSerializer.Serialize(payload));
            return 0;
        }
        catch (Exception error)
        {
            Console.WriteLine(JsonSerializer.Serialize(new Dictionary<string, object?>
            {
                ["probe"] = ProbeSchema,
                ["state"] = "error",
                ["error"] = error.Message,
            }));
            return 3;
        }
    }

    private static Dictionary<string, object?> ValidateExplicit(string path)
    {
        var full = Path.GetFullPath(path);
        var name = Path.GetFileName(full);
        var valid = File.Exists(full)
            && (name.Equals("Brawlhalla.exe", StringComparison.OrdinalIgnoreCase)
                || name.Equals("BrawlhallaSteam.exe", StringComparison.OrdinalIgnoreCase));
        return new Dictionary<string, object?>
        {
            ["installed"] = valid,
            ["path"] = valid ? full : null,
            ["source"] = "explicit-path",
            ["reason"] = valid ? null : "point at Brawlhalla.exe or BrawlhallaSteam.exe",
        };
    }

    private static Dictionary<string, object?> DetectStandardInstall()
    {
        var candidates = new List<string>();
        foreach (var root in new[] {
                    Environment.GetEnvironmentVariable("LOCALAPPDATA"),
                    Environment.GetEnvironmentVariable("ProgramFiles(x86)") ?? Environment.GetEnvironmentVariable("ProgramFiles"),
                })
        {
            if (string.IsNullOrWhiteSpace(root)) continue;
            foreach (var relative in RelativeCandidates) candidates.Add(Path.Combine(root, relative));
        }
        var steamPath = ReadSteamPathFromRegistry();
        if (!string.IsNullOrWhiteSpace(steamPath))
        {
            foreach (var relative in RelativeCandidates) candidates.Add(Path.Combine(steamPath, "steamapps", "common", relative));
        }
        var found = candidates.FirstOrDefault(File.Exists);
        return new Dictionary<string, object?>
        {
            ["installed"] = found is not null,
            ["path"] = found,
            ["source"] = found is not null ? "standard-install-search" : null,
            ["probed"] = candidates.Count,
        };
    }

    private static string? ReadSteamPathFromRegistry()
    {
        try
        {
            using var key = Microsoft.Win32.Registry.CurrentUser.OpenSubKey(@"Software\Valve\Steam");
            return key?.GetValue("SteamPath") as string;
        }
        catch
        {
            return null; // registry unavailable — standard paths still covered
        }
    }

    private static Dictionary<string, object?> ProbeProcess()
    {
        var ids = new List<int>();
        string? name = null;
        foreach (var candidate in ProcessNames)
        {
            try
            {
                foreach (var process in Process.GetProcessesByName(candidate))
                {
                    ids.Add(process.Id);
                    name ??= process.ProcessName + ".exe";
                }
            }
            catch
            {
                // process list raced with an exit — the next candidate still runs
            }
        }
        return new Dictionary<string, object?>
        {
            ["running"] = ids.Count > 0,
            ["processName"] = name,
            ["processIds"] = ids,
            ["checkedVia"] = "System.Diagnostics.Process list",
        };
    }

    private static List<string> ProbeWindowTitles(List<int> processIds)
    {
        var idSet = new HashSet<int>(processIds);
        var titles = new List<string>();
        foreach (var process in Process.GetProcesses())
        {
            if (!idSet.Contains(process.Id)) continue;
            try
            {
                if (!string.IsNullOrWhiteSpace(process.MainWindowTitle)) titles.Add(process.MainWindowTitle);
            }
            catch
            {
                // window vanished between enumeration calls — fine
            }
        }
        return titles;
    }
}
