---
name: VS Code 工具扩展 Stool
overview: 在 Stool 目录从零搭建名为 Stool 的 VS Code 扩展：Webview 三标签（进制 / 校验 / 编码）、iconv-lite 宿主编码；支持打包为 .vsix；安装后可通过底部状态栏左侧入口打开面板。
todos:
  - id: scaffold
    content: 初始化 package.json（name/displayName Stool）、tsconfig、构建脚本、extension.ts、注册命令与状态栏
    status: pending
  - id: webview-shell
    content: 实现 media/styles.css + 三标签布局与 WinForm 控件样式
    status: pending
  - id: base-tab
    content: 实现 8/16 位进制转换、位 checkbox 与三向文本同步及行清空按钮
    status: pending
  - id: checksum-tab
    content: 实现 hex/文本切换、各校验算法、CRC presets、四按钮逻辑
    status: pending
  - id: encode-pipeline
    content: 实现 encodingService（GBK/CP936/UTF-8/UTF-16LE/macroman/UTF-7）与 postMessage 实时刷新
    status: pending
  - id: vsix-packaging
    content: 配置 @vscode/vsce、vscode:prepublish、.vscodeignore，文档化生成 Stool-x.y.z.vsix 步骤
    status: pending
  - id: polish
    content: CSP、README、F5 手测与可选 CRC 向量单测
    status: pending
isProject: false
---

# VS Code 扩展 Stool：进制 / 校验 / 编码

> **详细计划**以同目录 [vs_code_工具扩展_62b389ae.plan.md](vs_code_工具扩展_62b389ae.plan.md) 为准（表格与算法细则更全）。若该中文文件名在编辑器里乱码，再用本文件（纯英文路径，UTF-8）。

## 产品标识与入口

- **扩展名**：`package.json` 中 `name` 建议 `stool`（小写，符合 npm 规范），`displayName` 为 **「Stool」**，`description` 简要说明三合一工具。
- **命令面板**：`contributes.commands` 注册例如 **`Stool: 打开工具面板`**，`title` 与 `category`（可选 `Stool`）便于搜索。
- **底部状态栏左侧启动（需求）**：在 [`extension.ts`](src/extension.ts) 的 `activate` 中调用 [`vscode.window.createStatusBarItem`](https://code.visualstudio.com/api/references/vscode-api#window.createStatusBarItem)(`vscode.StatusBarAlignment.Left`, `priority`)。使用较高 `priority`（VS Code 文档：左对齐项 **priority 越大越靠左**）使图标/文字贴近窗口左缘；设置 `text`（如 `$(tools)` 图标 + ` Stool` 或仅「Stool」）、`tooltip`、`command` 绑定上述同一命令 ID，`show()` 常驻显示。`deactivate` 中 `dispose` 状态栏项。
- **Webview**：[`vscode.window.createWebviewPanel`](https://code.visualstudio.com/api/extension-guides/webview)；`retainContextWhenHidden` 按需开启。

## 目标与范围（功能摘要）

- **UI**：单 HTML 内三标签（进制转换 / 数据校验 / 编码转换），浅灰背景、`inset`/`outset`、系统无衬线字体，布局对齐参考图。
- **编码策略（已确认）**：**ANSI 使用 GBK（或 GB18030）**；**OEM 使用 CP936**；UTF-8、UTF-16LE（小端 Unicode）、Macintosh 用 `macroman`；UTF-7 若 `iconv-lite` 无内置则加轻量依赖或最小实现，README 注明。

## 架构与数据流

```mermaid
flowchart LR
  subgraph webview [Webview]
    UI[Tabs_UI]
    Base[BaseConversion_TS]
    Crc[CrcChecksum_TS]
  end
  subgraph host [Extension_Host]
    Ext[extension.ts]
    SB[StatusBarItem]
    Enc[encodingService.ts]
    iconv[iconv-lite]
  end
  SB -->|command| Ext
  Ext --> UI
  UI --> Base
  UI --> Crc
  UI -->|postMessage_encode| Ext
  Ext --> Enc
  Enc --> iconv
  Enc -->|hex_lines| UI
```

- **进制 + 校验**：Webview 内纯 TS/JS。
- **编码转换**：`postMessage` + 宿主 `encodingService`，`textarea` `input` 防抖后请求。

## 功能实现要点（与前一版一致）

### 1. 进制转换页

- **位宽**：8 / 16 位（`uint8` / `uint16`）；推荐 **8 位 / 16 位模式切换** 控制一组 8 个或两行 8 个复选框，位号 **7…0** / **15…8**。
- **三个文本框**：二进制、十进制、十六进制；解析后双向同步；行末「-」按参考工具做行级清空与重算。

### 2. 数据校验页

- **双击**大文本区切换 **十六进制 / 明文**；各算法与参考一致（奇偶、IntelHex、BCC、校验和 8/16/32、TCP/IP、CRC-8/16/32 下拉 preset）；计算、计算后取反、清空、查看源码。

### 3. 编码转换页

- 上只读展示区、下输入区；实时防抖；行格式 `标签: 0x.., 0x..`；一键清空。

## 生成 .vsix 安装包

- **依赖**：开发依赖 [`@vscode/vsce`](https://github.com/microsoft/vscode-vsce)（`vsce` CLI）。
- **package.json**：填写 **`publisher`**（发布/打包必填，可用个人 id）；`engines.vscode` 版本范围；`main` 指向编译产物（如 `out/extension.js`）；**`vscode:prepublish`** 脚本执行 `npm run compile`（或 webpack/esbuild 生产构建），确保打进 `.vsix` 的是 `out/`、`media/` 等运行时文件。
- **[`.vscodeignore`](.vscodeignore)**：排除 `src/**/*.ts`、测试、`*.map`、`.git` 等，减小包体并避免泄漏源码（按需保留 `media/`、`out/`、`package.json`、`LICENSE`、`README`）。
- **打包命令**：`npx vsce package`（或 `vsce package`），生成根目录 **`stool-x.y.z.vsix`**（名称随 `package.json` `version` 变化）。
- **文档**：在 [README.md](README.md) 中写明：在 VS Code / Cursor 中选择 **「从 VSIX 安装」**，选中生成的 `.vsix`；安装后左下角状态栏点击 **Stool** 打开工具。

## 工程结构（建议）

| 路径 | 职责 |
|------|------|
| [package.json](package.json) | `name`/`displayName`、`publisher`、`activationEvents`（`onCommand` + 若需 `onStartupFinished` 仅当状态栏必须极早显示时再评估，一般 `onCommand` 即可，状态栏在首次 `activate` 创建）、`contributes.commands`、`iconv-lite` |
| [src/extension.ts](src/extension.ts) | `activate`：注册命令、创建 `StatusBarItem`、打开/复用 Webview；`onDidReceiveMessage`；`dispose` |
| [src/webview/getWebviewContent.ts](src/webview/getWebviewContent.ts) | HTML + `Webview.asWebviewUri` |
| [media/styles.css](media/styles.css) | WinForm 风格 |
| [media/main.ts](media/main.ts) | 编译为 `media/main.js` |
| [media/algorithms/](media/algorithms/) | CRC、checksum |
| [src/encodingService.ts](src/encodingService.ts) | `iconv-lite` 编码 |
| [.vscodeignore](.vscodeignore) | 发布排除项 |

构建：`tsc`/`esbuild` 双输出（`src` → `out/`，`media/main.ts` → `media/main.js`）。

## 安全与验证

- Webview **CSP**；不用 `eval`。
- **手动**：F5 调试；安装 `.vsix` 验证状态栏与命令一致打开同一面板。
- **可选**：CRC / TCP 校验单元测试。

## 风险与说明

- UTF-7、老 Mac 编码用途窄，README 说明与 Windows「ANSI」差异；ANSI/OEM 已定为 **GBK + CP936**。
- Webview 强制浅色 WinForm，不随编辑器深色主题切换。
