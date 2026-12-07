# memeL bundle 交付与验证交接（2026-12-07）

## 已完成

bundle 目录：`D:\DSHplugings\memeL-bundle\`

| 文件 | 作用 |
|---|---|
| `package.json` | `@local/memel` 0.1.0；`dsh.bundle.patch` + `dsh.client`（platform web, immediately） |
| `cordis.patch.yml` | `- insert` 一行挂载 `memel` 行，默认 `enabled: false` |
| `index.js` | Host：`Config`（enabled/sqlPort/mcpPort/dataDir）+ `apply()` 管 Dolt 子进程生命周期 |
| `client.js` | Client：`plugins.bundle.config` 注册设置卡（开关/端口/目录/保存） |
| `locale/{en,zh}.json` | 展示元数据 + 面板文案 |
| `icon.svg` | 原创图标，519 B |
| `docs/DETAIL.md` | 插件详情文档 |

## 已执行的验证（静态，全部通过）

- `node --check index.js` → exit 0
- `node --check client.js` → exit 0
- manifest JSON 解析、exports 齐全（`.`/`./client`/`./locale/*.json`/`./icon`）
- locale en/zh JSON 解析、字段一致
- patch YAML 结构符合取证 11（`- insert` 无 id 定位 → 追加根行）
- icon 519 B ≤ 256 KiB，包内路径
- 源码契约核对（DSH 0.2.2-rc.5）：
  - `plugins.bundle.config` 以包名为 key（`slot-contract.ts`）
  - 页面传 `form.state` / `form.mutate`（`PluginManagerPage.tsx`）
  - ops 形状 `{op:'set',path:[field],value}`（`config-form.ts` / `settings/types.ts`）
  - 声明 Config 的 bundle 自动进 config ledger → 页面 `configured=true` 才渲染
  - `ctx.provide` 存在（cordis service API）
- UX 自检（无 subagent，按 verification.md 自行执行）：可发现性/主流程/反馈/主题一致性通过

## headless 实测（2026-12-07 补做，通过）

之前误判"当前会话没有 plugin_manager"——实际工具一直在，我把它和 codemode 沙箱
里的 cf/gh 工具搞混了。纠正后完成实测：

1. `plugin_manager install_bundle target=D:\DSHplugings\memeL-bundle`：
   - 第一次 `application: failed`，诊断 `memel: Cannot read properties of undefined
     (reading 'validate')` —— Config 写成裸对象，Cordis 要求 Standard Schema。
   - 修法：`index.js` 改用 `@deepseek-ai/schemastery` 的 `Schema.object({...})`，
     `package.json` 加 peerDependencies `@deepseek-ai/schemastery`。
   - 重装（先 `remove_bundle` 再 `install_bundle`）：**`application: applied`**，
     唯一 warning 是 OFM 的 `ARTIFACT_VERIFIER_FILE_UNSAFE`（与本 bundle 无关）。
2. headless profile 实测：
   - `dsh plugin --profile headless add D:\DSHplugings\memeL-bundle` → 装包成功。
   - `--patch` overlay 加 memel 行后 `dsh --profile headless --dump-config` → memel 行出现。
   - boot 运行（Electron 运行时直接跑 `lib/bin.js`）：
     **修复前** stderr 有 `memel failed to import: ERR_MODULE_NOT_FOUND`；
     **修复后** 该错误消失，只剩 `MISSING_CREDENTIAL: amdradeon`——
     变量名是 `AMDRADEON_API_KEY`（不是 EXP_AMD_RADEON_KEY）：key 之前只在实验命令的
     进程环境里临时设过、按设计不落盘，新 shell 不会继承；headless 需带
     `amd-headless.patch.yml` 并重新设 `$env:AMDRADEON_API_KEY` 才能跑到模型。
     与 bundle 加载无关。
   - 结论：**bundle 在 headless 下成功加载激活**；Host 生命周期代码进入执行路径。

## 设置页视觉验证（2026-12-07 完成，真实截图）

**验证方法**：Win32 `SetForegroundWindow` + `mouse_event` 点击真实 DSH 窗口，`System.Drawing`
截真实屏幕，`read_image` 读图（deepseek-v4.1-flash 支持图像输入）。
不是 mock、不是 rasterizer、不是另起浏览器。

**经历过三个失败版本，每个都由截图证实**：

| 版本 | 现象 | 根因 |
|---|---|---|
| v1 | 卡片渲染但 `Data directory` 为空 | `plugins.bundle.config` **不传** `form` props（只有 `plugins.item` 传）；值全靠 fallback 硬编码 |
| v2 | 卡片完全不显示 | 改用 `plugins.row.config`，key `@local/memel#memel` 未命中该 slot |
| v3（现行） | ✅ 正常 | 自己起 bridge 路由 + `configEditor.edit` |

**最终实现（源码逐条核对，非猜测）**：
- `ctx.inject(['webServer','configEditor'], sctx => ...)` —— 与 `dsh-free-search` 同款
- `webServer.register({ kind:'exact', path, handler })` —— handler 是 Node 原生
  `(req, res)`，自己 `writeHead/end`（`dsh-host-webserver/lib/index.js` L375/L471 实证）
- `configEditor.edit(entry, change)` —— `change(current, inherited) => nextConfig`，
  **两个参数**（`dsh-config-editor/lib/index.js` L69 实证）
- ⚠️ **不能用 `settings.mutate`**：它第一个参数是 ns，且 `write()` 检查
  `isVolatilePath`，普通 Config 字段会抛 `Config field is not volatile`
  （`dsh-settings/lib/index.js` L488/L507 实证）

**截图证据**（`D:\DSHplugings\scratch\dolt-pilot-20261207\`）：
`v2-detail.png`（正确回显 dataDir + 中文文案）、`v2-saved.png`（保存后绿色「已保存，Dolt 正在重启。」）

**保存链路已坐实**：桌面 profile `cordis.patch.yml` 里 `memel.config.enabled` 从
`false` 变成 **`true`**，3306/7007 在监听。

## 已知缺陷（未修）

- **端口占用时插件启动失败**：验证时 Dolt 已被手动起的进程占用（pid 13952，15:25），
  插件重启后起不来但不报错，`state.error` 只在 bridge 的 `runtime` 字段里，UI 未显示。
  待修：卡片上显示 `runtime.running`/`runtime.error`。

## 用户侧验证步骤（请在有 plugin_manager 的会话执行）

1. `plugin_manager install_bundle target=D:\DSHplugings\memeL-bundle`
   —— 读 `application` 与 `warnings`：`application: applied` 且 `warnings: []` 才生效；
   若 `restart-required` 需重启该 profile。
2. 新开会话（已存在会话保留启动时插件修订），确认：
   - `enabled: false` 时 Dolt 不启动；在插件页把开关打开并保存 → 插件重启 →
     `dolt sql-server` 起、3306/7007 监听；再关掉 → 进程退出、端口释放。
   - 插件页打开 memeL 组合包，描述与组件行之间出现设置卡；能改端口/目录并保存。
   - 卡片 locale 随应用语言、明暗主题可读。
3. 视觉验证用已连接的 DSH Web 页面（不要另起浏览器）。
4. 发现问题在同一 bundle 修复后重装。

## codemode upstream（2026-12-07 完成并实测通过）

- `~/.dsh/mcp/codemode/upstreams.json` 加 `{"name":"dolt","url":"http://127.0.0.1:7007/mcp"}`，
  备份 `upstreams.json.bak-before-dolt-20261207-152538`，cf/gh 未动。
- 重启 DSH 后新 codemode 进程（PID 13684）读到新配置：
  `mcp__codemode__search` 的 `spec.tools` 从 46（cf 7 + gh 39）变成 **91**，
  新增 45 个 Dolt 工具（`query`、`create_dolt_commit`、`list_dolt_branches`、
  `merge_dolt_branch`、`dolt_reset_soft` 等）。
  ⚠️ 注意：Dolt 工具名是**裸名**（无 `dolt/` 前缀）——codemode 只在上游重名时加前缀；
  用 `startsWith('dolt/')` 过滤会误判为 0。
- 端到端实测（当前会话 `mcp__codemode__execute`）：
  - `tool("query", {working_branch:"main", working_database:"memdb", query:"select id,content from memories"})`
    → 返回 3 条记忆 ✅
  - `tool("list_dolt_branches", {working_branch:"main", working_database:"memdb"})`
    → 返回 main 分支 + 最新 commit ✅
- 结论：codemode upstream 完整落地，Dolt 的 git 风格记忆能力已可从 DSH 直接调用。

## 下一步（未做）

- 设置页里固定 `working_branch`/`working_database` 的策略（每个 Dolt 工具都 required）。
- 把已有的 knowledge/FIXLOG 导入 Dolt 的迁移脚本（独立任务）。
