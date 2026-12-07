# Dolt 真实试用评估（2026-12-07）

> 目的：不做插件，先把 Dolt 当本地记忆库真实用一遍，判断手感与坑。
> 环境：dolt 2.8.0（scoop 单二进制，无 Docker），`start-server.ps1` 起服务，数据 `memdb/`（gitignore）。

## 结论（先说）

**好用，而且恰好补上"开发阶段"最需要的一块**：把记忆当代码仓库管——
branch 隔离、commit 快照、diff、逐格血缘、一键回滚，全是 git 手感。
MCP 端点开箱即用，45 个工具，codemode 协议天然兼容。

代价只有一个：**MCP 每次调用必须带 `working_branch` + `working_database`**（required），
模型得固定这两个值，或由上层包一层默认。

## 实测清单（全部通过）

### CLI（git 风格）
- `dolt init` → `create table memories` → `insert` → `dolt add` → `dolt commit` ✅
- `dolt checkout -b experiment` 隔离写：main 不变，`as of 'experiment'` 能查到分支数据 ✅
- `dolt_history_memories` 逐格血缘、`dolt diff main experiment` ✅
- tag 过滤用普通 SQL：`where tags like '%ofm%'` ✅（无需向量库）
- ⚠️ 每个 dolt CLI 命令必须在有 `.dolt` 的目录里跑（工作目录不能是仓库根），
  `start-server.ps1` 的 init 段已处理。

### MCP 服务
- `dolt sql-server --mcp-port 7007 --mcp-host 127.0.0.1 --mcp-user root` 直接起，自带 MCP ✅
- 源码佐证：`go/cmd/dolt/commands/sqlserver/mcp.go` L169 用 `mark3labs/mcp-go` 的
  `NewStreamableHTTPServer`；内置工具集 `PrimitiveToolSetV1`（45 个工具）
- 握手：HTTP 200、`application/json`、`protocolVersion 2024-11-05`、`mcp-session-id` ✅
- `tools/list` 45 个：SQL CRUD + branch/commit/diff/merge/reset/remote/push/pull/test ✅
- `tools/call query`：
  ```json
  {"name":"query","arguments":{
    "working_branch":"main","working_database":"memdb",
    "query":"select id,content from memories order by id"}}
  ```
  → 返回 markdown 表格文本 ✅
- `database` 名 = 数据目录名（`memdb`），不是表名；`list_databases` 返回 `information_schema/memdb/mysql`

### 坑
1. **MCP endpoint 无认证**：源码 L182–185 三条 warning 明说本地专用。
   `start-server.ps1` 已绑死 `127.0.0.1`，**绝不绑 0.0.0.0**。
2. **`--mcp-user` 必填**：`validateAndPrepareMCP` L52–54，给了 `--mcp-port` 必须给 user。
3. **PowerShell 的 `mcp-session-id` header 是 `String[]`**：
   必须 `[string]($r.Headers['mcp-session-id'] | Select-Object -First 1)`，否则后续调用
   "Invalid session ID"。这是实测踩出来的。
4. **每个 MCP 工具都 required `working_branch` + `working_database`**：
   漏了报 `rpc error: code = InvalidArgument desc = working_branch not defined`。
   这是 Dolt 的设计（把 git 语义顶到参数层），不是 bug。
5. **向量检索是 alpha**：v1.47 起 `VECTOR INDEX`、v1.59 起 `VECTOR(N)` 列，
   但官方明说性能未达标、向量存 JSON 数组。开发期先用 SQL `LIKE`/FTS，不依赖它。

## 对 codemode 的兼容性判断

| codemode `httpRpc` | Dolt MCP |
|---|---|
| `Accept: application/json, text/event-stream` | ✅ 返回 application/json |
| `parseSse()` + JSON 双分支 | ✅ 走 JSON 分支 |
| `mcp-session-id` 会话保持 | ✅ 返回并需要 |
| `protocolVersion 2024-11-05` | ✅ 完全匹配 |
| 自定义 headers | ✅（本地无需认证） |

结论：**加 upstream 即可，不用改 codemode 代码**：
```json
{ "name": "dolt", "url": "http://127.0.0.1:7007/mcp" }
```
唯一未做：重启 codemode 后在 DSH 里实调一次——会打断当前会话，未擅自执行。

## 下一步（未做）

- [ ] 重启 DSH 后把 dolt upstream 加进 `upstreams.json`，实测 `mcp__codemode__execute`
- [ ] 用一阵后判断：固定 working_branch/database 的包一层是否必要
- [ ] 若手感成立，再谈 `memeL` bundle 生命周期封装
