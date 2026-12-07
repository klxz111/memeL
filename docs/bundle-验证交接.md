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

## 未能执行（诚实边界）

1. **没有设置页的视觉截图**：当前会话没有浏览器控制工具；verification.md 禁止
   用 shell 起浏览器、找 rasterizer、画 mock 页面或假装 React/DOM 产出截图；
   mock 截图不算验证。设置页的 slot 注册/client 逻辑只做了静态校验。
2. **headless 任务没跑到模型回答**：本机无 AMD key，卡在 MISSING_CREDENTIAL
   （decisions.md 2026-12-06 已记录的阻塞）；这不影响"插件是否加载"的判定。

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

## 下一步（本阶段未做）

- codemode upstream：确认 bundle 生命周期稳定后，加
  `{"name":"dolt","url":"http://127.0.0.1:7007/mcp"}`，重启 codemode 子进程，
  再实测 `mcp__codemode__execute` 调 `dolt/query`。
- 设置页里固定 `working_branch`/`working_database` 的策略（codemode 阶段定）。
