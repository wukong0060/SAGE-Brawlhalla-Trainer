# GitHub import status — v9.5.1

This branch is a staged GitHub import, not yet the complete application source tree.

## Published directly in this commit
- Windows setup/build/launch PowerShell script.
- Double-click CMD launcher and Windows quick-start.
- Prompt coverage status and source-path audit.
- Repository README and this import-status note.

## Still to be transferred
The complete local v9.5.1 source tree contains 576 eligible files (15 MB before excluding caches). The GitHub connector available to this session accepts text contents and Git objects, but has no folder-sync or local-path upload operation. The container's shell also has no GitHub credentials/network route, so a direct local git push cannot be executed from this environment.

To complete the import without storing a ZIP in the repository:
1. Extract the complete v9.5.1 project source directory.
2. Put/run PUSH-SAGE-FORGE-SOURCE.ps1 from that source root.
3. Ensure Git for Windows is authenticated to GitHub and git config user.name / user.email are set.
4. The script copies normal project files to this feature branch, excludes secrets/caches/build outputs/ZIPs/replays, commits and pushes; it does not force-push or modify main.

Until that step completes, the repository branch is intentionally labelled as staged/partial and must not be treated as a complete buildable app.
