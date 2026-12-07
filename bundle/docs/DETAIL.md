# memeL

Local, git-versioned memory for DeepSeek Harness, backed by Dolt.

memeL runs a local [Dolt](https://github.com/dolthub/dolt) server as part of this DSH
profile. Dolt is a MySQL-compatible database with Git-style version control, so every
memory can be branched, diffed, time-travelled and rolled back like code.

## Before you install

The `dolt` binary must be on `PATH`. memeL starts it, it does not bundle it.

```
winget install Dolt.Dolt        # Windows
brew install dolt               # macOS
```

memeL reports a missing binary in its status line instead of failing silently.

## What you get

A **memeL memory** page in Settings with four tabs:

- **Memories** — every stored fact with its tags and timestamp. Search, filter by tag,
  add and remove. Each write commits to Dolt automatically, so the table and the commit
  history never drift apart.
- **Branches** — create and switch branches. Use one to try a different memory layout,
  then diff or merge it back.
- **History** — the commit log, plus a working-set diff on demand.
- **Settings** — start-with-DSH switch, SQL and MCP ports, data directory.

The page header always shows whether the server is running, how many memories exist,
and the active ports.

## Settings

| Field | Default | Meaning |
|---|---|---|
| Start Dolt with DSH | off | Run the local server while this profile runs. |
| SQL port | 3306 | MySQL-compatible listener. |
| MCP port | 7007 | Dolt's built-in MCP endpoint. |
| Data directory | empty | Empty means `<DSH home>/memel/memdb` (`~/.dsh/memel/memdb` by default). An explicit path is used as given. |

Saving a setting restarts the plugin, which restarts the server with the new values.

## Safety

The MCP endpoint has no authentication and binds to `127.0.0.1` only. Do not point it at
a LAN address: anyone who can reach the port reads and writes the memory database with
the server's SQL user.

## Data

Memory lives entirely in the configured Dolt repository. Removing this plugin does not
delete it, and neither does uninstalling the bundle. Back up that directory to keep or
move your memories. Because every write is a commit, deleted memories remain recoverable
from history.
