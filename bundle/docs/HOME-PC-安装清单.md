# memeL — HOME-PC 安装清单

> 本文件给另一台机器（HOME-PC）直接安装用。工件在 `memeL-bundle/`，与数据仓 `memeL/` 分开。

## 前置：必须在 PATH 上有 dolt

插件不打包 dolt，只调用它。装之前先确认：

```powershell
dolt version
```

没有就装（二选一）：

```powershell
scoop install dolt           # 或
winget install Dolt.Dolt
```

> 工位实测 v2.8.0 可用。macOS: `brew install dolt`。

## 安装

在 DSH 里：**插件 → 添加插件 → 输入本地目录** `memeL-bundle` 的路径，或

```
plugin_manager install_bundle target=<memeL-bundle 绝对路径>
```

`application: applied` 且 `warnings` 里没有 memel 相关项才算成功。

## 首次启用

1. 打开 **设置 → memeL 记忆库**
2. 打开「随 DSH 启动 Dolt」，点「保存」
3. 插件重启，Dolt 起来，页头变 `运行中`

**数据目录默认空 = `<DSH home>/memel/memdb`**（`~/.dsh/memel/memdb`），首次自动建库建表，无需手填路径。要与工位共用同一份记忆，把它改成本机上的同一路径即可。

## 可移植性检查结论（工位实测）

| 项 | 结果 |
|---|---|
| 硬编码机器路径（`D:/DSHplugings`、`C:/Users`…） | 0 处 |
| `dataDir` 默认值 | 空 → 运行时解析 `dshHomePath('memel','memdb')` |
| 跨机验证 | 改成空后重装，自动建到 `~/.dsh/memel/memdb` 并正常起服务 |
| peer 依赖 | `@deepseek-ai/schemastery`、`@deepseek-ai/dsh-home-paths`，均由 DSH 安装目录提供 |
| headless 加载 | 无 module/import 报错 |
| JS 语法 | `index.js` / `client.js` 均通过 `node --check` |
| 清单字段 | exports / files / dsh.bundle.patch / dsh.client 齐全 |
| icon / DETAIL | 519 B / 2.2 KB，均在限制内 |
| 端口冲突 | 检测到会显示 `port <n> already in use`，不静默失败 |
| 四个路由 | `/memel/config`、`/memories`、`/branches`、`/commits` 全部 200 |

## 本机特有、换机不需要动的

- 端口 3306 / 7007：若 HOME-PC 上已被 MySQL 或其他服务占用，改这两个值再保存。
- codemode upstream 的 `{"name":"dolt","url":"http://127.0.0.1:7007/mcp"}` 在
  `~/.dsh/mcp/codemode/upstreams.json`，属于 codemode 配置，不在本 bundle 内；
  换机需要单独加，且端口要与本插件的 MCP 端口一致。

## 卸载

```
plugin_manager remove_bundle target=@local/memel
```

数据不会被删。要彻底清除再手动删数据目录。
