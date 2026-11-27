# dsh-frontend-d2c-chain

[English](README.md) | 中文

把 MasterGo 设计稿按「转码 → 交互 → 接口 → 自测 → 改 bug」五段交付成 Vue3 页面的 DeepSeek Harness 插件。

它不是一个自动生成器，而是一套**约束**：把这五个环节里容易被跳过的步骤（读结构化 DSL 而不是照着截图手写、组件库优先、接口按 Swagger 逐个对齐、自测要有截图证据、改 bug 先列清单再动手）写成 Agent 必须遵守的规范，并在你触发对应阶段时把规范原文投给它。

## 它提供什么

| 类型 | 名称 | 说明 |
|---|---|---|
| 技能 | `frontend-d2c-chain` | 五段完整规范。模型会按需自动加载，也可以直接 `/frontend-d2c-chain` 手动调起 |
| 命令 | `/d2c` | ① 转码：MasterGo 设计稿 → Vue3 页面骨架 |
| 命令 | `/d2c-interact` | ② 交互：原型 + PRD → 交互逻辑与校验 |
| 命令 | `/d2c-api` | ③ 接口：Swagger → api 层 + 页面调用 |
| 命令 | `/d2c-test` | ④ 自测：原型 + PRD → 逐条自测报告 |
| 命令 | `/d2c-bug` | ⑤ 改 bug：禅道 → 改动清单 → 修复 → 状态流转 |
| 命令 | `/d2c-flow` | 按 ①②③④ 顺序走完整流程（⑤ 独立触发） |
| MCP | `mcp__mastergo__*` | 24 个工具，读设计稿。`get_frontend_code` 是①转码的结构化数据来源 |
| MCP | `mcp__chrome-devtools__*` | 29 个工具，供 ②④⑤ 读原型/PRD、自测页面、操作禅道 |

## 五段规范各自要求什么

**① 转码** —— 必须调 `get_frontend_code` 拿结构化 DSL（图层树 + 节点属性），禁止只截个图就凭图手写；`frontendFramework` 显式指定 `vue`，不写 TypeScript；组件库优先，不自造原生 button/table/dialog；颜色/字号/间距/圆角严格按 DSL 精确值还原，有设计变量时用 `var()`；切图导出到 `assets/images|icons` 并输出「图片清单」，标注过大（>200KB）、损坏、0 字节、尺寸异常、命名不规范；最后对比设计稿截图逐项检查，发现偏差直接改源码。

**② 交互** —— 读原型 URL 和 PRD URL，列出交互清单，按 PRD 用组件库补规则，先写 mock 并标 `// TODO: 调用 xxx 接口`。

**③ 接口** —— 先看现有 `api/` 目录布局并复用，再严格按 Swagger/OpenAPI 一个接口一个函数，统一拆 `{ code, msg, data }`，替换 mock，补 loading/error/empty 三态，最后输出接口清单表。

**④ 自测** —— 用浏览器读原型和 PRD，用 chrome-devtools 打开本地开发服务器，逐条判定「通过/不通过」并附截图证据；核对 Network 请求与 Swagger 是否一致、Console 有无报错、视觉与设计稿有无差异，产出结构化报告。

**⑤ 改 bug** —— 给禅道链接和负责人姓名，筛出该负责人的 bug，读详情，**先列改动清单，不直接改代码**，等你确认后再最小化改动，自测 + 回归，最后把 bug 状态改为「已确认」。

## 安装

**方式一：插件管理器（推荐）**

**Plugins → Add plugin**，填包名 `dsh-frontend-d2c-chain`（发布 npm 后可用），或选本地目录。

**方式二：命令行**

```sh
dsh plugin --profile web add dsh-frontend-d2c-chain
```

装完在 **Plugins** 页面启用，然后**新开一个会话**（已有会话不会重新组合插件）。

## 使用前需要配好什么

这一节是重点 —— 不配的话插件能装但用不了。

### 1. MasterGo 桌面客户端（必需，①转码用）

插件通过 MasterGo 客户端的**本地桥接**（`mgmcp`）读设计稿，不直连 MasterGo 服务器。

- 装 MasterGo 桌面客户端并**保持运行**
- 确认本地桥接在跑，默认监听 `127.0.0.1:30678`
- 验证：启用插件后问 Agent「MasterGo MCP 版本」，能返回 `1.0.33` 就通了

端口不是 30678 时，用环境变量覆盖（不用改插件文件）：

```sh
export DSH_MASTERGO_MCP_URL=http://127.0.0.1:你的端口
```

> 读真实设计稿需要 MasterGo **团队版 + 团队项目**权限，个人版可能读不到节点数据。这是 MasterGo 侧的限制，不是插件的问题。

### 2. 本机 Chrome（必需，②④⑤ 用）

浏览器工具靠 `chrome-devtools-mcp` 拉起无头 Chrome。

- 装 Google Chrome
- 首次运行会下载 `chrome-devtools-mcp@1.9.0`，需要能访问 npm（国内走 `registry.npmmirror.com` 即可）
- 默认以 `--headless=true --isolated` 启动：无头、用独立的临时配置目录，**不复用你日常 Chrome 的登录态和 cookie**
- 在**受限容器**里（Docker、CI 等）Chrome 自带沙箱可能初始化失败。这时手动给它加参数：编辑已装插件的 `cordis.patch.yml`，在 `chrome-devtools-mcp` 那行的 `args` 末尾加 `- '--chromeArg=--no-sandbox'`。默认不加，因为关沙箱等于放宽浏览器进程权限。

**内网系统需要登录怎么办**

②④⑤ 阶段要读的原型、PRD、禅道如果要求登录，隔离模式下的浏览器是未登录状态，会读到登录页。两种处理：

1. 去掉 `--isolated` 和 `--headless=true` 两行，重启 DSH —— 会弹出可见窗口并复用默认配置，你自己在里面登录一次（推荐，账号密码不经过插件）
2. 把目标系统做成免登录的分享链接或只读令牌

不要把账号密码写进插件的 `args` 或环境变量。

### 3. 前端项目本身

技能假设你的项目是：

- **Vue 3 + JavaScript**（`<script setup>`，不用 TypeScript）
- 后台管理用 **Element Plus**，移动端 H5 用 **Vant**
- 状态管理 **Pinia**（只在必要时）
- 请求 **axios**，接口统一 `{ code, msg, data }` 包装

技术栈不同的项目也能用，但①③两段的规范会部分不适用，Agent 可能照规范写而你需要手动纠正。

### 4. 各阶段额外需要的材料

| 阶段 | 你需要准备 |
|---|---|
| ① 转码 | MasterGo 设计稿链接（或节点 ID） |
| ② 交互 | 原型 URL + PRD URL（能公网/内网访问） |
| ③ 接口 | Swagger/OpenAPI 地址或本地文件路径 |
| ④ 自测 | 原型 + PRD + 本地已启动的开发服务器地址 |
| ⑤ 改 bug | 禅道链接 + 负责人姓名 |

禅道和原型系统如果在内网，Agent 的浏览器要能访问到（同一网络内即可）。

## 用法

装好后直接用自然语言，或打斜杠命令：

```
/d2c https://mastergo.com/file/xxx?nodeId=45:678
```

```
/d2c-api https://your-api.com/swagger.json
```

```
/d2c-flow   设计稿链接  原型地址  PRD地址  Swagger地址
```

不写命令也行 —— 说「把这个设计稿转成 Vue 页面」「按 PRD 自测一下」「看看禅道上我的 bug」都会自动触发对应阶段。

## 关掉它会怎样

插件、技能、6 个命令、两个 MCP 服务（`mcp__mastergo__*`、`mcp__chrome-devtools__*`）一并移除。你的项目文件和已生成的代码不受影响。

## 注意事项

- 插件会拉起两个子进程（MasterGo 桥接、无头 Chrome），并让 Agent 能读取你指定的设计稿、原型、PRD、Swagger 和禅道页面。**只在你信任的 Agent 会话里启用。**
- ②④⑤ 阶段会驱动真实浏览器访问你给的 URL。
- ⑤ 改 bug 阶段规范要求先出改动清单等你确认，但它终究是给模型的指令，不是硬性拦截 —— 关键操作还是自己看一眼。

## License

MIT
