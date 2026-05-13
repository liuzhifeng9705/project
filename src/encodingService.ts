declare const require: {
  (name: string): any;
};
declare const Buffer: {
  from(value: string, encoding?: string): Uint8Array & { toString: (encoding?: string) => string };
};
declare const process: {
  platform?: string;
};

/**
 * Node child_process 动态模块（中文注释）：
 * 避免 TypeScript 因环境声明缺失而报错。
 */
const childProcess: {
  execFileSync: (file: string, args: string[], options: { encoding: "utf8"; stdio: ["ignore", "pipe", "ignore"] }) => string;
} = require("child_process");

/**
 * 编码结果行定义（中文注释）：
 * label：编码名称
 * hex：十六进制字节序列展示
 */
export interface EncodingLine {
  label: string;
  hex: string;
}

/**
 * 编码转换结果定义（中文注释）：
 * lines：多行编码展示内容
 */
export interface EncodingResult {
  lines: EncodingLine[];
}

/**
 * 可选编码模块定义（中文注释）：
 * iconv：iconv-lite 模块（可能不存在）
 * utf7：utf7 模块（可能不存在）
 */
interface OptionalCodecModules {
  iconv?: {
    encode: (text: string, encoding: string) => Uint8Array;
  };
  utf7?: {
    encode: (text: string) => string;
  };
}

/**
 * Windows 批量编码输出定义（中文注释）：
 * 各字段均为 Base64 字符串，表示对应编码字节序列。
 */
interface WindowsBatchEncodedResult {
  ansi?: string;
  oem?: string;
  utf7?: string;
  utf16le?: string;
}

/**
 * 将字节数组格式化为十六进制列表字符串。
 * @param {Uint8Array} bytes - 输入字节数组
 * @returns {string} 形如 "0xAA, 0xBB" 的字符串
 */
function bytesToHexList(bytes: Uint8Array): string {
  if (bytes.length === 0) {
    return "(empty)";
  }
  // 逐字节转 0x?? 大写十六进制，保持与旧版显示一致
  return Array.from(bytes)
    .map((value) => `0x${value.toString(16).toUpperCase().padStart(2, "0")}`)
    .join(", ");
}

/**
 * 将 Base64 字符串安全转换为 Uint8Array。
 * @param {string | undefined} value - Base64 文本
 * @returns {Uint8Array | undefined} 转换结果
 */
function decodeBase64ToBytes(value?: string): Uint8Array | undefined {
  if (!value) {
    return undefined;
  }
  try {
    return Uint8Array.from(Buffer.from(value, "base64"));
  } catch (_err) {
    return undefined;
  }
}

/**
 * 使用 UTF-8 将字符串转字节（不依赖 TextEncoder）。
 * @param {string} text - 原始文本
 * @returns {Uint8Array} UTF-8 字节
 */
function encodeUtf8Bytes(text: string): Uint8Array {
  return Uint8Array.from(Buffer.from(text, "utf8"));
}

/**
 * 按需加载可选编码模块，避免依赖缺失导致扩展激活失败。
 * @returns {OptionalCodecModules} 已成功加载的模块对象
 */
function loadOptionalCodecModules(): OptionalCodecModules {
  const modules: OptionalCodecModules = {};
  // 先尝试加载 iconv-lite，用于 GBK/CP936/UTF-16LE/macroman
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const iconv = require("iconv-lite");
    if (iconv && typeof iconv.encode === "function") {
      modules.iconv = iconv;
    }
  } catch (_err) {
    // 忽略：缺失时后续走系统编码回退
  }
  // 再尝试加载 utf7，用于 UTF-7 文本编码
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const utf7 = require("utf7");
    if (utf7 && typeof utf7.encode === "function") {
      modules.utf7 = utf7;
    }
  } catch (_err) {
    // 忽略：缺失时后续走系统编码回退
  }
  return modules;
}

const optionalCodecModules = loadOptionalCodecModules();

/**
 * 在 Windows 下调用一次 PowerShell 批量完成多编码转换，避免每种编码启动一次进程。
 * @param {string} text - 原始输入文本
 * @returns {WindowsBatchEncodedResult | undefined} 批量编码结果
 */
function encodeByWindowsBatch(text: string): WindowsBatchEncodedResult | undefined {
  if (process.platform !== "win32") {
    return undefined;
  }
  // 使用 Base64 传参，避免命令行转义与中文乱码
  const textB64 = Buffer.from(text, "utf8").toString("base64");
  // 在同一次 PowerShell 中计算 ANSI/OEM/UTF7/UTF16LE/Macintosh 并 JSON 输出
  const command = `$ErrorActionPreference='Stop';` +
    `$text=[System.Text.Encoding]::UTF8.GetString([System.Convert]::FromBase64String('${textB64}'));` +
    `$map=@{ansi=936;oem=936;utf7=65000;utf16le=1200};` +
    `$result=@{};` +
    `foreach($k in $map.Keys){` +
    `  try{` +
    `    $enc=[System.Text.Encoding]::GetEncoding([int]$map[$k]);` +
    `    $result[$k]=[System.Convert]::ToBase64String($enc.GetBytes($text));` +
    `  } catch {` +
    `    $result[$k]='';` +
    `  }` +
    `};` +
    `$result | ConvertTo-Json -Compress`;
  try {
    const stdout = childProcess.execFileSync(
      "powershell.exe",
      ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-Command", command],
      { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }
    ).trim();
    if (!stdout) {
      return undefined;
    }
    return JSON.parse(stdout) as WindowsBatchEncodedResult;
  } catch (_err) {
    return undefined;
  }
}

/**
/**
 * 统一执行编码转换，优先本地模块，缺失时走 Windows 批量回退。
 * @param {string} text - 原始输入文本
 * @returns {EncodingResult} 多编码十六进制展示结果
 */
export function convertTextEncodings(text: string): EncodingResult {
  const utf8 = encodeUtf8Bytes(text);
  // 先尝试使用 JS 编码模块，速度更快
  const ansiByLib = optionalCodecModules.iconv ? optionalCodecModules.iconv.encode(text, "gbk") : undefined;
  const oemByLib = optionalCodecModules.iconv ? optionalCodecModules.iconv.encode(text, "cp936") : undefined;
  const utf16leByLib = optionalCodecModules.iconv ? optionalCodecModules.iconv.encode(text, "utf16le") : undefined;
  const utf7ByLib = optionalCodecModules.utf7
    ? Uint8Array.from(Buffer.from(optionalCodecModules.utf7.encode(text), "ascii"))
    : undefined;

  // 任一关键编码缺失时，走一次 Windows 批量编码回退
  const needWindowsFallback = !ansiByLib || !oemByLib || !utf16leByLib || !utf7ByLib;
  const windowsBatch = needWindowsFallback ? encodeByWindowsBatch(text) : undefined;

  // 组装最终结果：优先模块结果，再用 Windows 批量结果，最后兜底 UTF-8
  const ansi = ansiByLib || decodeBase64ToBytes(windowsBatch?.ansi) || utf8;
  const oem = oemByLib || decodeBase64ToBytes(windowsBatch?.oem) || utf8;
  const utf16le = utf16leByLib || decodeBase64ToBytes(windowsBatch?.utf16le) || utf8;
  const utf7 = utf7ByLib || decodeBase64ToBytes(windowsBatch?.utf7) || utf8;

  return {
    lines: [
      { label: "ANSI (GBK)", hex: bytesToHexList(ansi) },
      { label: "OEM (CP936)", hex: bytesToHexList(oem) },
      { label: "UTF-7", hex: bytesToHexList(utf7) },
      { label: "UTF-8", hex: bytesToHexList(utf8) },
      { label: "Unicode (UTF-16 LE)", hex: bytesToHexList(utf16le) }
    ]
  };
}
