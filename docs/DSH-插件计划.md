# memeL DSH 插件计划（2026-12-07）

> 依据：DSH 0.2.2-rc.5（`dsh-source.cjs env` 对齐，6 个源码主题文件 check 一致）、
> dsh-doc skill 的 `plugin-development` / `ui-plugin` / `configuration` / `host-plugin`、
> 源码地图 `03-composition.md`（取证 11/14/17/18/24）、
> 以及工位已装插件的真实实现（`dsh-free-search` 的 `plugins.bundle.config`、
> `dsh-our-free-model` 的 `settings.section`）。
>
> 本文件是计划，**不是实现**；不含 codemode upstream 配置（那是最后一步，另谈）。

## 0. 目标与边界

memeL bundle 做三件事：
1. **管理 Dolt 生命周期**：启动时拉起 `dolt sql-server`（MCP 7007 / SQL 3306，loopback），
   dispose 时优雅关闭；首次自动 init + 建 `memories` 表（复用 `start-server.ps1` 已验证的逻辑）。
2. **插件页设置面板**：让用户开关服务、改端口、看状态（运行/未运行、数据库名、分支），
   配置存进 profile（config editor），不手写 `cordis.patch.yml`。
3. **暴露记忆能力**：先把 Dolt 内置 MCP 接进 codemode（最后一步），本阶段只在计划里留位。

**不碰**：DSH 核心、预设、profile 的 `package.json`/`cordis.patch.yml`（`install_bundle` 自己做）、
`~/.dsh` 下手工建包。

## 1. 形态：Host-only + 设置页的 bundle

选 `plugins.bundle.config` 而不是 `settings.section` 作为主设置位：
- 用户要的是"这个插件的设置页面"，`plugins.bundle.config`（key = 包名）把卡片插在
  插件详情页描述与行列表之间（实测 `dsh-free-search` L4442-4453 就是这么做的），上下文最对；
- 卡片支持 `view === 'summary'` 摘要态和完整页两态，先看状态再展开配置；
- `settings.section` 留给将来"全局记忆查看器"（另一个入口），本版不做。

结构（工作区 `D:\DSHplugings\memeL-bundle\`，不放在 memeL 项目里，保持数据仓干净）：

```
memeL-bundle/
  package.json          # dsh.bundle.patch + dsh.client（同 decoration 模板）
  cordis.patch.yml      # - insert: [{id: memel, name: '@local/memel', config:{...}}]
  index.js              # Host: apply() 生命周期 + Config 声明 + 保存服务状态
  client.js             # Client: plugins.bundle.config 注册 React 设置卡
  locale/{en,zh}.json   # meta.title/description + 面板文案（sentence case 英文）
  icon.svg              # 原创，≤256KiB，留在包内
  docs/DETAIL.md        # 详情文档（≤1MiB）
```

## 2. Host 侧（index.js）

- `export function apply(ctx, config)`：
  - 校验 `config.enabled` / `sqlPort` / `mcpPort` / `dataDir`
  - `enabled && !running` → `spawn('dolt', ['sql-server', '--host','127.0.0.1',
    '--port', sqlPort, '--mcp-port', mcpPort, '--mcp-host','127.0.0.1','--mcp-user','root'],
    { cwd: dataDir })`；首次 `dolt init` + 建表（已有 `start-server.ps1` 的逻辑移植到 JS）
  - 轮询 127.0.0.1:mcpPort 的 LISTEN（或读 stderr 的 "ready"）判活，写进服务状态
  - `ctx.effect` 注册清理：dispose 时 kill 子进程、等端口释放
- `export const inject = ['configEditor']`（保存配置要用）
- `export const Config`：可配字段 `enabled`, `sqlPort`, `mcpPort`, `dataDir`（默认值写这里，
  用户在自己的 patch 层覆盖）。
- **配置保存**：UI 触发 → host 服务（通过 ctx 暴露的 action）→
  `editor.edit(ctx.fiber.entry, current => ({...current, field: value}))`（取证 17）。
  保存普通字段会重启插件 → apply 重建服务状态，这正是我们要的"改端口即重启 Dolt"。
- **服务状态给 UI**：用 host 投影或 wire.view（实践规则第 153 行：客户端要会话派生值就
  在 Host 投影上声明 `wire.view`，不让客户端自己折叠）。本版状态是进程态不是会话态，
  用一个小的 host 服务 + Client 通过 inject 取；具体取法在实现时按 `dsh-free-search` 的
  服务注册形态定。
- **密钥**：无（dolt MCP 本地无认证，绑 loopback），不需要 credentials。

## 3. Client 侧（client.js，设置卡）

仿 `dsh-free-search` L4442-4453：

```js
ctx.slots.inject('plugins.bundle.config', () =>
  ctx.slots.register(
    { name: 'plugins.bundle.config', key: '@local/memel' },
    props => props?.view === 'summary'
      ? h(MemelSummary)                 // 一行状态：Running/Port/DB
      : h(MemelSettings, { ctx })));    // 完整页：开关 + 端口 + dataDir + 保存
```

- `dsh.client` 段：`platform: web`, `immediately: true`, `inject: ['@deepseek-ai/dsh-client-ui-conversation']`
  （同模板；实际依赖是否够，实现时按 slot 注册需要调整）。
- 组件内样式用 React 元素内联，主题用 `--dsw-alias-*` token；不 require Harness Client 包。
- 文案走 `ctx.locale`（locale/zh.json + en.json）。
- 表单保存调用 host 暴露的动作（不是客户端直接写 profile）；失败如实显示，不谎称已存。

## 4. 展示元数据（安装前必须做完，host-plugin 清单）

- `locale/en.json`: `meta.title = "memeL"`, `meta.description = "Local Dolt-backed memory ..."`
  （英文 sentence case）；`locale/zh.json` 中文对应。
- `icon.svg`：原创极简图标（记忆节点/分支），≤256KiB，放包内。
- `docs/DETAIL.md`：说明用途、数据目录、loopback 安全边界、如何使用。
- `package.json` 导出 `./client`, `./locale/*.json`, `./icon`；`files` 含全部运行时文件。
- 本地目录安装是链接检出，`files` 不起过滤作用 → 按实际文件核对（取证 24）。

## 5. 验证（application + warnings 为准）

1. `plugin_manager install_bundle target=D:\DSHplugings\memeL-bundle` → 读 `application` / `warnings`。
   `application: applied` 且 `warnings: []` 才算装上；`restart-required` 要重启。
2. 新开会话验证（已存在会话保留启动时的插件修订）：
   - Dolt 进程随插件起/停（端口 3306/7007 状态）
   - 插件页出现 memeL 设置卡，摘要态显示状态、完整页能改配置并保存
   - 保存后插件重启、Dolt 用新端口重新监听
3. 浏览器端确认卡片可见、locale 切换、暗色主题、卸载后清理干净。
4. 不需要 smoke test 脚本；用 install_bundle 自带结果 + 端口/进程实测 + 页面观察。

## 6. 分步实施顺序

1. 建 `memeL-bundle/` 骨架（package.json / patch / locale / icon / DETAIL）— 先能装。
2. 写 Host `index.js` 生命周期 + Config + 保存动作 — 先让服务随插件起停。
3. 装一次，验证 `application` 与进程/port（不写 UI）。
4. 写 Client `client.js` 设置卡（先 summary，再完整表单）。
5. 装/重启，按 §5 验证设置页（含保存→重启链路）。
6. 全部通过后再谈 codemode upstream（加 `{"name":"dolt","url":"http://127.0.0.1:7007/mcp"}`）。

## 7. 明确留到后面的（本计划不做）

- **codemode upstream**：§6.6 之后单独做。原因：加 upstream 需重启 codemode 子进程，
  且要先确认 bundle 生命周期稳定（不然 upstream 指向一个没人管的端口）。
- 45 个 Dolt 工具里 `working_branch`/`working_database` 必填的固定策略（codemode 阶段定）。
- `settings.section` 全局记忆查看器（第二阶段）。
- 把知识库/FIXLOG 导入 Dolt 的迁移脚本（独立任务）。

## 8. 风险与对策

| 风险 | 对策 |
|---|---|
| Dolt 子进程随 DSH 退出变孤儿 | `ctx.effect` 注册 dispose 清理 + kill 进程组；验证卸载后端口释放 |
| 端口被占（3306/7007） | 启动前检查 LISTEN，报错写状态，不让插件静默失败 |
| 配置保存被更高层覆盖 | editor 拒绝时 UI 如实显示，不谎称已保存（取证 17） |
| 本地目录安装是链接检出 | 不依赖 `files` 过滤，按实际文件核对（取证 24） |
| MCP 无认证 | `--mcp-host 127.0.0.1` 写死，配置不可改成 0.0.0.0 |
| `dolt` 不在 PATH | Host 启动时检查 `dolt version`，失败给清晰状态（工位已 scoop 安装） |
