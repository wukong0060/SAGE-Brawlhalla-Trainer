# GitHub import status — SAGE FORGE v9.5.2

This branch is a staged/partial import until the full source publisher has run from the complete extracted project tree.

The source publisher now preserves the Forge-authored synthetic replay fixture and the safe backend/.env.example template required by tests/setup. It still excludes user replay recordings, populated environment files, archives, secrets and caches.

The v9.5.2 launcher hotfix validates Vite's complete code-split import graph instead of applying a minimum size requirement to the 36-byte entrypoint.

For the complete source import, use PUSH-SAGE-FORGE-SOURCE.ps1 from the complete extracted project root. For a GitHub testing prerelease and optional ZIP Release asset, use PUBLISH-SAGE-FORGE-GITHUB.ps1. Both require authenticated Git for Windows/GitHub CLI. The repository source tree will not contain a ZIP archive.
