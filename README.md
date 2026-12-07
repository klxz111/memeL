# memeL

Local, git-versioned memory for DeepSeek Harness — a DSH plugin bundle backed by [Dolt](https://github.com/dolthub/dolt).

Dolt is a MySQL-compatible database with Git-style version control. memeL runs one as a
local server per DSH profile and exposes it as a memory library in **Settings → memeL
记忆库**: memories, branches, commit history, and settings.

## Layout

```
bundle/        the DSH plugin package (@local/memel) — install this
dist/          packaged tarball for installing on another machine
docs/          experiment records and the install checklist
start-server.ps1   standalone launcher used during evaluation (not needed once installed)
```

`memdb/` is runtime data and is never committed.

## Install

Prerequisite: the `dolt` binary must be on `PATH`. The bundle invokes it, it does not
include it.

```
scoop install dolt        # or: winget install Dolt.Dolt / brew install dolt
```

Then, from DSH:

```
plugin_manager install_bundle target=<absolute path to bundle/>
```

or **Plugins → Add plugin** with the same directory. `application: applied` with no
memel warning means it loaded.

Open **Settings → memeL 记忆库**, turn on **Start Dolt with DSH**, save, and the server
starts with the profile.

Detailed checklist: [bundle/docs/HOME-PC-安装清单.md](bundle/docs/HOME-PC-安装清单.md).

## What the page does

| Tab | Content |
|---|---|
| Memories | every fact with tags and timestamp; search, tag filter, add, remove |
| Branches | create and switch branches for trying a different memory layout |
| History | commit log plus a working-set diff |
| Settings | start-with-DSH switch, SQL/MCP ports, data directory |

Every memory write commits to Dolt automatically, so the table and the commit history
never drift apart. Deleted memories stay recoverable from history.

## Data

Empty data directory means `<DSH home>/memel/memdb` (`~/.dsh/memel/memdb` by default),
created on first run. An explicit path is used as given. Removing the plugin or the
bundle never deletes it.

The MCP endpoint has no authentication and binds to `127.0.0.1` only.

## Using it from codemode

Dolt's built-in MCP endpoint can be proxied through the codemode plugin. In
`~/.dsh/mcp/codemode/upstreams.json`:

```json
{ "name": "dolt", "url": "http://127.0.0.1:7007/mcp" }
```

Restart DSH afterwards; the 45 Dolt tools then appear in the codemode catalog and are
callable as `tool("query", { working_branch: "main", working_database: "memdb", query })`.

## Status

Verified on DSH `0.2.2-rc.5` (Windows, Dolt 2.8.0): bundle loads in both the desktop and
headless profiles, the settings page renders, all four bridge routes return 200, and
writes commit automatically. See [docs/](docs/) for the full record.
