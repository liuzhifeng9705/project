import * as vscode from "vscode";
import * as fs from "node:fs/promises";
import * as path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { convertTextEncodings } from "./encodingService";
import { getWebviewContent } from "./webviewContent";

const execFileAsync = promisify(execFile);

/**
 * Webview消息定义（中文注释）：
 * type：消息类型
 * text：字符串输入内容
 */
interface EncodeRequestMessage {
  type: "encodeText";
  text: string;
}

/**
 * Webview消息定义（中文注释）：
 * type：请求打开算法说明
 */
interface OpenSourceMessage {
  type: "openSourceInfo";
}

/**
 * Webview消息定义（中文注释）：
 * type：选择Bin文件并预览
 */
interface PickBinFileMessage {
  type: "pickBinFile";
}

/**
 * Webview消息定义（中文注释）：
 * type：选择Hex文本文件
 */
interface PickHexFileMessage {
  type: "pickHexFile";
}

/**
 * Webview消息定义（中文注释）：
 * type：将Bin文件导出为Hex文本
 * path：Bin文件路径
 */
interface ExportBinToHexTextMessage {
  type: "exportBinToHexText";
  path: string;
}

/**
 * Webview消息定义（中文注释）：
 * type：将Hex文本文件导出为Bin文件
 * path：Hex文件路径
 */
interface ExportHexToBinFileMessage {
  type: "exportHexToBinFile";
  path: string;
}

/**
 * 字模生成消息定义（中文注释）：
 * text：待生成字符（最多20）
 * fontName：字体名（默认宋体）
 * size：点阵尺寸（16/24/32）
 * mode：取模方式
 */
interface GenerateGlyphBitmapMessage {
  type: "generateGlyphBitmap";
  text: string;
  fontName: string;
  size: 16 | 24 | 32;
  mode: GlyphMode;
}

/**
 * 系统字体消息定义（中文注释）：
 * type：请求系统字体列表
 */
interface RequestSystemFontsMessage {
  type: "requestSystemFonts";
}

/**
 * 取模方式枚举（中文注释）：
 * row：逐行式
 * columnRow：列行式
 * column：逐列式
 * rowColumn：行列式
 */
type GlyphMode = "row" | "columnRow" | "column" | "rowColumn";

type WebviewRequestMessage =
  | EncodeRequestMessage
  | OpenSourceMessage
  | PickBinFileMessage
  | PickHexFileMessage
  | ExportBinToHexTextMessage
  | ExportHexToBinFileMessage
  | GenerateGlyphBitmapMessage
  | RequestSystemFontsMessage;

let panelRef: vscode.WebviewPanel | undefined;
let statusBarItemRef: vscode.StatusBarItem | undefined;

export function activate(context: vscode.ExtensionContext): void {
  const openPanelCommand = "stool.openPanel";

  const commandDisposable = vscode.commands.registerCommand(openPanelCommand, () => {
    openOrRevealPanel(context);
  });

  statusBarItemRef = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, 10000);
  statusBarItemRef.text = "$(tools) Stool";
  statusBarItemRef.tooltip = "Open Stool Tool Panel";
  statusBarItemRef.command = openPanelCommand;
  statusBarItemRef.show();

  context.subscriptions.push(commandDisposable, statusBarItemRef);
}

export function deactivate(): void {
  panelRef?.dispose();
  statusBarItemRef?.dispose();
}

function openOrRevealPanel(context: vscode.ExtensionContext): void {
  if (panelRef) {
    panelRef.reveal(vscode.ViewColumn.One);
    return;
  }

  panelRef = vscode.window.createWebviewPanel("stoolPanel", "Stool Tool", vscode.ViewColumn.One, {
    enableScripts: true,
    retainContextWhenHidden: true,
    localResourceRoots: [vscode.Uri.joinPath(context.extensionUri, "media")]
  });

  panelRef.webview.html = getWebviewContent(panelRef.webview, context.extensionUri);

  panelRef.webview.onDidReceiveMessage((message: WebviewRequestMessage) => {
    switch (message.type) {
      case "encodeText": {
        const result = convertTextEncodings(message.text ?? "");
        panelRef?.webview.postMessage({
          type: "encodingResult",
          lines: result.lines
        });
        break;
      }
      case "openSourceInfo": {
        void showSourceInfoDocument();
        break;
      }
      case "pickBinFile": {
        void handlePickBinFile();
        break;
      }
      case "pickHexFile": {
        void handlePickHexFile();
        break;
      }
      case "exportBinToHexText": {
        void handleExportBinToHexText(message.path);
        break;
      }
      case "exportHexToBinFile": {
        void handleExportHexToBinFile(message.path);
        break;
      }
      case "generateGlyphBitmap": {
        void handleGenerateGlyphBitmap(message);
        break;
      }
      case "requestSystemFonts": {
        void handleRequestSystemFonts();
        break;
      }
      default:
        break;
    }
  });

  panelRef.onDidDispose(() => {
    panelRef = undefined;
  });
}

async function showSourceInfoDocument(): Promise<void> {
  const doc = await vscode.workspace.openTextDocument({
    content: [
      "Stool checksum notes",
      "",
      "1) BCC = XOR of all bytes",
      "2) IntelHex checksum = (-sum(bytes)) & 0xFF",
      "3) Sum-8/16/32 = sum(bytes) with bit masks",
      "4) TCP/IP checksum = 16-bit one's complement",
      "5) CRC = parameterized(width/poly/init/refin/refout/xorout)"
    ].join("\n"),
    language: "plaintext"
  });

  await vscode.window.showTextDocument(doc, {
    preview: true
  });
}

async function handlePickBinFile(): Promise<void> {
  try {
    const fileUris = await vscode.window.showOpenDialog({
      canSelectMany: false,
      canSelectFiles: true,
      canSelectFolders: false,
      openLabel: "Select BIN file",
      filters: {
        "BIN Files": ["bin", "dat"],
        "All Files": ["*"]
      }
    });
    if (!fileUris || fileUris.length === 0) {
      return;
    }
    const filePath = fileUris[0].fsPath;
    const bytes = await fs.readFile(filePath);
    panelRef?.webview.postMessage({
      type: "binFilePicked",
      path: filePath,
      preview: formatBinPreview(bytes)
    });
  } catch (error) {
    panelRef?.webview.postMessage({
      type: "operationResult",
      message: `Open BIN file failed: ${String(error)}`
    });
  }
}

async function handlePickHexFile(): Promise<void> {
  try {
    const fileUris = await vscode.window.showOpenDialog({
      canSelectMany: false,
      canSelectFiles: true,
      canSelectFolders: false,
      openLabel: "Select HEX file",
      filters: {
        "Text Files": ["txt", "hex"],
        "All Files": ["*"]
      }
    });
    if (!fileUris || fileUris.length === 0) {
      return;
    }
    panelRef?.webview.postMessage({
      type: "hexFilePicked",
      path: fileUris[0].fsPath,
      preview: await formatHexFilePreview(fileUris[0].fsPath)
    });
  } catch (error) {
    panelRef?.webview.postMessage({
      type: "operationResult",
      message: `Select HEX file failed: ${String(error)}`
    });
  }
}

async function handleExportBinToHexText(binPath: string): Promise<void> {
  if (!binPath) {
    panelRef?.webview.postMessage({
      type: "operationResult",
      message: "Please select a BIN file first."
    });
    return;
  }

  try {
    const bytes = await fs.readFile(binPath);
    const hexText = formatHexText(bytes);
    const defaultTarget = vscode.Uri.file(binPath.replace(/\.[^.]+$/, "") + ".txt");
    const target = await vscode.window.showSaveDialog({
      defaultUri: defaultTarget,
      saveLabel: "Save as text",
      filters: {
        "Text Files": ["txt"]
      }
    });
    if (!target) {
      return;
    }
    await fs.writeFile(target.fsPath, hexText, "utf8");
    panelRef?.webview.postMessage({
      type: "operationResult",
      message: `Text exported: ${target.fsPath}`
    });
  } catch (error) {
    panelRef?.webview.postMessage({
      type: "operationResult",
      message: `Export HEX text failed: ${String(error)}`
    });
  }
}

async function handleExportHexToBinFile(hexPath: string): Promise<void> {
  if (!hexPath) {
    panelRef?.webview.postMessage({
      type: "operationResult",
      message: "Please select a HEX file first."
    });
    return;
  }

  try {
    const hexText = await fs.readFile(hexPath, "utf8");
    const bytes = parseHexText(hexText);
    const defaultTarget = vscode.Uri.file(path.join(path.dirname(hexPath), `${path.basename(hexPath, path.extname(hexPath))}.bin`));
    const target = await vscode.window.showSaveDialog({
      defaultUri: defaultTarget,
      saveLabel: "Save as BIN file",
      filters: {
        "Bin Files": ["bin"]
      }
    });
    if (!target) {
      return;
    }
    await fs.writeFile(target.fsPath, bytes);
    panelRef?.webview.postMessage({
      type: "operationResult",
      message: `BIN file exported: ${target.fsPath}`
    });
  } catch (error) {
    panelRef?.webview.postMessage({
      type: "operationResult",
      message: `Export BIN file failed: ${String(error)}`
    });
  }
}

function formatHexText(bytes: Buffer): string {
  const lines: string[] = [];
  for (let i = 0; i < bytes.length; i += 16) {
    const row = bytes.subarray(i, i + 16);
    const hex = Array.from(row).map((v) => v.toString(16).toUpperCase().padStart(2, "0")).join(" ");
    lines.push(hex);
  }
  return lines.join("\n");
}

function formatBinPreview(bytes: Buffer): string {
  const total = bytes.length;
  const previewLimit = Math.min(total, 2048);
  const lines: string[] = [`File size: ${total} bytes`, ""];
  for (let i = 0; i < previewLimit; i += 16) {
    const row = bytes.subarray(i, i + 16);
    const addr = i.toString(16).toUpperCase().padStart(8, "0");
    const hex = Array.from(row).map((v) => v.toString(16).toUpperCase().padStart(2, "0")).join(" ");
    const ascii = Array.from(row).map((v) => (v >= 32 && v <= 126 ? String.fromCharCode(v) : ".")).join("");
    lines.push(`${addr}  ${hex.padEnd(47, " ")}  ${ascii}`);
  }
  if (total > previewLimit) {
    lines.push("");
    lines.push(`... showing first ${previewLimit} bytes only`);
  }
  return lines.join("\n");
}

async function formatHexFilePreview(filePath: string): Promise<string> {
  const text = await fs.readFile(filePath, "utf8");
  const normalized = text.replace(/\r\n/g, "\n");
  const lines = normalized.split("\n");
  const maxLines = 200;
  const visible = lines.slice(0, maxLines);
  const result = [`File preview: ${filePath}`, ""];
  result.push(...visible);
  if (lines.length > maxLines) {
    result.push("");
    result.push(`... showing first ${maxLines} lines only`);
  }
  return result.join("\n");
}

function parseHexText(text: string): Buffer {
  const cleaned = text.replace(/0x/gi, "").replace(/[\s,]/g, "");
  if (cleaned.length === 0) {
    return Buffer.alloc(0);
  }
  if (!/^[0-9A-Fa-f]+$/.test(cleaned)) {
    throw new Error("HEX file contains invalid characters.");
  }
  if (cleaned.length % 2 !== 0) {
    throw new Error("HEX file length must be even.");
  }
  const out = Buffer.alloc(cleaned.length / 2);
  for (let i = 0; i < cleaned.length; i += 2) {
    out[i / 2] = Number.parseInt(cleaned.slice(i, i + 2), 16);
  }
  return out;
}

interface GlyphEntry {
  ch: string;
  index: number;
  bytes: number[];
}

async function handleGenerateGlyphBitmap(message: GenerateGlyphBitmapMessage): Promise<void> {
  try {
    const chars = Array.from((message.text ?? "").trim());
    if (chars.length === 0) {
      panelRef?.webview.postMessage({ type: "operationResult", message: "Please input characters for glyph generation." });
      return;
    }
    if (![16, 24, 32].includes(message.size)) {
      panelRef?.webview.postMessage({ type: "operationResult", message: "字宽仅支持16/24/32。" });
      return;
    }

    const entries: GlyphEntry[] = [];
    for (let i = 0; i < chars.length; i += 1) {
      const matrix = await renderGlyphMatrixWithSystemFont(chars[i], message.fontName || "宋体", message.size);
      const bytes = packGlyphMatrixToBytes(matrix, message.mode);
      entries.push({
        ch: chars[i],
        index: i,
        bytes
      });
    }

    panelRef?.webview.postMessage({
      type: "glyphResult",
      content: formatGlyphEntriesAsC(entries)
    });
  } catch (error) {
    panelRef?.webview.postMessage({
      type: "operationResult",
      message: `Glyph generation failed: ${String(error)}`
    });
  }
}

async function renderGlyphMatrixWithSystemFont(ch: string, fontName: string, size: 16 | 24 | 32): Promise<boolean[][]> {
  const charB64 = Buffer.from(ch, "utf8").toString("base64");
  const fontB64 = Buffer.from(fontName, "utf8").toString("base64");
  const script = [
    "$ErrorActionPreference='Stop'",
    "$char=[System.Text.Encoding]::UTF8.GetString([System.Convert]::FromBase64String('" + charB64 + "'))",
    "$font=[System.Text.Encoding]::UTF8.GetString([System.Convert]::FromBase64String('" + fontB64 + "'))",
    "$size=" + String(size),
    "Add-Type -AssemblyName System.Drawing",
    "$bmp=New-Object System.Drawing.Bitmap($size,$size)",
    "$g=[System.Drawing.Graphics]::FromImage($bmp)",
    "$g.Clear([System.Drawing.Color]::Black)",
    "$g.TextRenderingHint=[System.Drawing.Text.TextRenderingHint]::SingleBitPerPixelGridFit",
    "$f=New-Object System.Drawing.Font($font,$size,[System.Drawing.FontStyle]::Regular,[System.Drawing.GraphicsUnit]::Pixel)",
    "$fmt=New-Object System.Drawing.StringFormat",
    "$fmt.Alignment=[System.Drawing.StringAlignment]::Center",
    "$fmt.LineAlignment=[System.Drawing.StringAlignment]::Center",
    "$rect=New-Object System.Drawing.RectangleF(0,0,$size,$size)",
    "$g.DrawString($char,$f,[System.Drawing.Brushes]::White,$rect,$fmt)",
    "$rows=@()",
    "for($y=0;$y -lt $size;$y++){",
    "  $line=''",
    "  for($x=0;$x -lt $size;$x++){",
    "    $p=$bmp.GetPixel($x,$y)",
    "    if(($p.R + $p.G + $p.B) -gt 16){$line+='1'} else {$line+='0'}",
    "  }",
    "  $rows += $line",
    "}",
    "$g.Dispose();$bmp.Dispose();$f.Dispose();$fmt.Dispose()",
    "$rows | ConvertTo-Json -Compress"
  ].join(";");

  const { stdout } = await execFileAsync("powershell", ["-NoProfile", "-Command", script], {
    windowsHide: true,
    maxBuffer: 1024 * 1024
  });
  const rows = JSON.parse(stdout.trim()) as string[] | string;
  const normalizedRows = Array.isArray(rows) ? rows : [rows];
  if (normalizedRows.length !== size) {
    throw new Error("系统字体渲染输出尺寸异常。");
  }
  return normalizedRows.map((row) => Array.from(row).map((bit) => bit === "1"));
}

async function handleRequestSystemFonts(): Promise<void> {
  try {
    const script = [
      "$ErrorActionPreference='Stop'",
      "[Console]::OutputEncoding=[System.Text.Encoding]::UTF8",
      "Add-Type -AssemblyName System.Drawing",
      "$f=New-Object System.Drawing.Text.InstalledFontCollection",
      "$names=$f.Families | ForEach-Object { [Convert]::ToBase64String([System.Text.Encoding]::UTF8.GetBytes($_.Name)) }",
      "$names | ConvertTo-Json -Compress"
    ].join(";");
    const { stdout } = await execFileAsync("powershell", ["-NoProfile", "-Command", script], {
      windowsHide: true,
      maxBuffer: 1024 * 1024
    });
    const parsed = JSON.parse(stdout.trim()) as string[] | string;
    const encodedNames = Array.isArray(parsed) ? parsed : [parsed];
    const fonts = encodedNames
      .map((b64) => {
        try {
          return Buffer.from(String(b64), "base64").toString("utf8");
        } catch {
          return "";
        }
      })
      .filter((name) => name.length > 0);
    panelRef?.webview.postMessage({
      type: "systemFonts",
      fonts
    });
  } catch (_error) {
    panelRef?.webview.postMessage({
      type: "systemFonts",
      fonts: ["宋体", "SimSun", "Microsoft YaHei", "微软雅黑", "SimHei", "黑体"]
    });
  }
}

function packGlyphMatrixToBytes(matrix: boolean[][], mode: GlyphMode): number[] {
  const size = matrix.length;
  const bits: number[] = [];

  const pushPoint = (x: number, y: number): void => {
    bits.push(matrix[y][x] ? 1 : 0);
  };

  switch (mode) {
    case "row":
      for (let y = 0; y < size; y += 1) {
        for (let x = 0; x < size; x += 1) {
          pushPoint(x, y);
        }
      }
      break;
    case "column":
      for (let x = 0; x < size; x += 1) {
        for (let y = 0; y < size; y += 1) {
          pushPoint(x, y);
        }
      }
      break;
    case "columnRow":
      for (let xBlock = 0; xBlock < size; xBlock += 8) {
        for (let y = 0; y < size; y += 1) {
          for (let x = xBlock; x < Math.min(size, xBlock + 8); x += 1) {
            pushPoint(x, y);
          }
        }
      }
      break;
    case "rowColumn":
      for (let yBlock = 0; yBlock < size; yBlock += 8) {
        for (let x = 0; x < size; x += 1) {
          for (let y = yBlock; y < Math.min(size, yBlock + 8); y += 1) {
            pushPoint(x, y);
          }
        }
      }
      break;
    default:
      break;
  }

  const bytes: number[] = [];
  for (let i = 0; i < bits.length; i += 8) {
    let value = 0;
    for (let b = 0; b < 8; b += 1) {
      value = (value << 1) | (bits[i + b] ?? 0);
    }
    bytes.push(value);
  }
  return bytes;
}

function formatGlyphEntriesAsC(entries: GlyphEntry[]): string {
  const lines: string[] = [];
  for (const entry of entries) {
    const hexBytes = entry.bytes.map((v) => `0x${v.toString(16).toUpperCase().padStart(2, "0")}`);
    for (let i = 0; i < hexBytes.length; i += 16) {
      lines.push(`${hexBytes.slice(i, i + 16).join(",")},`);
    }
    lines.push(`/*"${entry.ch}",${entry.index}*/`);
    lines.push("");
  }
  return lines.join("\n");
}
