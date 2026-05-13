(function () {
  const vscode = acquireVsCodeApi();

  /**
   * CRC预设定义（中文注释）：
   * name：下拉展示名称
   * width：位宽
   * poly/init/xorout：参数
   * refin/refout：输入输出反射
   */
  const crcPresets = {
    crc8: [
      { name: "0x31-International", width: 8, poly: 0x31, init: 0x00, refin: true, refout: true, xorout: 0x00 },
      { name: "0x07-CRC-8", width: 8, poly: 0x07, init: 0x00, refin: false, refout: false, xorout: 0x00 }
    ],
    crc16: [
      { name: "0x8005-US Standard", width: 16, poly: 0x8005, init: 0x0000, refin: true, refout: true, xorout: 0x0000 },
      { name: "0x1021-CCITT", width: 16, poly: 0x1021, init: 0xffff, refin: false, refout: false, xorout: 0x0000 }
    ],
    crc32: [
      { name: "0x04C11DB7-File Check", width: 32, poly: 0x04c11db7, init: 0xffffffff, refin: true, refout: true, xorout: 0xffffffff },
      { name: "0x1EDC6F41-CRC32C", width: 32, poly: 0x1edc6f41, init: 0xffffffff, refin: true, refout: true, xorout: 0xffffffff }
    ]
  };

  const state = {
    bitWidth: 8,
    value: 0,
    checksumIsHexMode: true,
    lastChecksumResults: null
  };

  const elements = {
    tabButtons: document.querySelectorAll(".tab-button"),
    tabPages: document.querySelectorAll(".tab-page"),
    bitIndexRow: document.getElementById("bit-index-row"),
    bitValueRow: document.getElementById("bit-value-row"),
    bitWidthRadios: document.querySelectorAll("input[name='bitWidth']"),
    binInput: document.getElementById("bin-input"),
    decInput: document.getElementById("dec-input"),
    hexInput: document.getElementById("hex-input"),
    clearBin: document.getElementById("clear-bin"),
    clearDec: document.getElementById("clear-dec"),
    clearHex: document.getElementById("clear-hex"),
    checksumInput: document.getElementById("checksum-input"),
    checksumInputGroup: document.getElementById("checksum-input-group"),
    checksumLegend: document.getElementById("checksum-legend"),
    checksumMode: document.getElementById("checksum-mode"),
    oddParity: document.getElementById("odd-parity"),
    evenParity: document.getElementById("even-parity"),
    intelhex: document.getElementById("intelhex"),
    bcc: document.getElementById("bcc"),
    sum8: document.getElementById("sum8"),
    sum16: document.getElementById("sum16"),
    sum32: document.getElementById("sum32"),
    tcpip: document.getElementById("tcpip"),
    crc8Select: document.getElementById("crc8-select"),
    crc16Select: document.getElementById("crc16-select"),
    crc32Select: document.getElementById("crc32-select"),
    crc8Result: document.getElementById("crc8-result"),
    crc16Result: document.getElementById("crc16-result"),
    crc32Result: document.getElementById("crc32-result"),
    checksumCalc: document.getElementById("checksum-calc"),
    checksumInvert: document.getElementById("checksum-invert"),
    checksumClear: document.getElementById("checksum-clear"),
    encodingInput: document.getElementById("encoding-input"),
    encodingOutput: document.getElementById("encoding-output"),
    encodingClear: document.getElementById("encoding-clear"),
    binFilePath: document.getElementById("bin-file-path"),
    hexFilePath: document.getElementById("hex-file-path"),
    pickBinFile: document.getElementById("pick-bin-file"),
    pickHexFile: document.getElementById("pick-hex-file"),
    binToHexText: document.getElementById("bin-to-hex-text"),
    hexToBinFile: document.getElementById("hex-to-bin-file"),
    binPreview: document.getElementById("bin-preview"),
    filePreviewTitle: document.getElementById("file-preview-title"),
    glyphFontName: document.getElementById("glyph-font-name"),
    glyphSize: document.getElementById("glyph-size"),
    glyphModeRadios: document.querySelectorAll("input[name='glyph-mode']"),
    glyphBitOrderRadios: document.querySelectorAll("input[name='glyph-bit-order']"),
    glyphInput: document.getElementById("glyph-input"),
    glyphOutput: document.getElementById("glyph-output"),
    glyphGenerate: document.getElementById("glyph-generate"),
    glyphClear: document.getElementById("glyph-clear")
  };

  setupTabs();
  setupBaseConversion();
  setupChecksum();
  setupEncoding();
  setupHexBin();
  setupGlyphGenerator();
  renderBase();

  function setupTabs() {
    elements.tabButtons.forEach((button) => {
      button.addEventListener("click", () => {
        const tab = button.getAttribute("data-tab");
        elements.tabButtons.forEach((x) => x.classList.toggle("active", x === button));
        elements.tabPages.forEach((page) => page.classList.toggle("active", page.id === `tab-${tab}`));
      });
    });
  }

  function setupBaseConversion() {
    elements.bitWidthRadios.forEach((radio) => {
      radio.addEventListener("change", () => {
        state.bitWidth = Number(radio.value);
        state.value = clampValueByBitWidth(state.value, state.bitWidth);
        renderBase();
      });
    });

    elements.binInput.addEventListener("keydown", (e) => commitOnEnter(e, () => applyTextValue("bin")));
    elements.decInput.addEventListener("keydown", (e) => commitOnEnter(e, () => applyTextValue("dec")));
    elements.hexInput.addEventListener("keydown", (e) => commitOnEnter(e, () => applyTextValue("hex")));
    elements.binInput.addEventListener("blur", () => applyTextValue("bin"));
    elements.decInput.addEventListener("blur", () => applyTextValue("dec"));
    elements.hexInput.addEventListener("blur", () => applyTextValue("hex"));

    elements.clearBin.addEventListener("click", () => {
      state.value = 0;
      renderBase();
    });
    elements.clearDec.addEventListener("click", () => {
      state.value = 0;
      renderBase();
    });
    elements.clearHex.addEventListener("click", () => {
      state.value = 0;
      renderBase();
    });
  }

  function renderBase() {
    renderBitCheckboxes();
    const bitWidth = state.bitWidth;
    const max = getMaxByBitWidth(bitWidth);
    const value = Math.max(0, Math.min(max, state.value));
    elements.binInput.value = value.toString(2).padStart(bitWidth, "0");
    elements.decInput.value = `${value}`;
    elements.hexInput.value = value.toString(16).toUpperCase().padStart(bitWidth / 4, "0");
  }

  function renderBitCheckboxes() {
    const bitWidth = state.bitWidth;
    elements.bitIndexRow.innerHTML = "";
    elements.bitValueRow.innerHTML = "";
    // 统一按 32 位密度布局：8/16/32 位都使用固定 26px 单元并居中
    elements.bitIndexRow.style.gridTemplateColumns = `repeat(${bitWidth}, 26px)`;
    elements.bitValueRow.style.gridTemplateColumns = `repeat(${bitWidth}, 26px)`;
    for (let i = bitWidth - 1; i >= 0; i -= 1) {
      const span = document.createElement("span");
      span.textContent = `${i}`;
      elements.bitIndexRow.appendChild(span);
      const box = document.createElement("input");
      box.type = "checkbox";
      box.checked = (((BigInt(state.value) >> BigInt(i)) & 1n) === 1n);
      box.addEventListener("change", () => {
        let valueBig = BigInt(state.value);
        if (box.checked) {
          valueBig |= 1n << BigInt(i);
        } else {
          valueBig &= ~(1n << BigInt(i));
        }
        state.value = clampValueByBitWidth(Number(valueBig), state.bitWidth);
        renderBase();
      });
      elements.bitValueRow.appendChild(box);
    }
  }

  function applyTextValue(type) {
    let nextValue = state.value;
    if (type === "bin") {
      const text = elements.binInput.value.replace(/\s+/g, "");
      if (!/^[01]+$/.test(text)) {
        renderBase();
        return;
      }
      nextValue = parseInt(text, 2);
    }
    if (type === "dec") {
      const text = elements.decInput.value.trim();
      if (!/^\d+$/.test(text)) {
        renderBase();
        return;
      }
      nextValue = parseInt(text, 10);
    }
    if (type === "hex") {
      const text = elements.hexInput.value.trim().replace(/^0x/i, "");
      if (!/^[0-9a-fA-F]+$/.test(text)) {
        renderBase();
        return;
      }
      nextValue = parseInt(text, 16);
    }
    state.value = clampValueByBitWidth(nextValue, state.bitWidth);
    renderBase();
  }

  function getMaxByBitWidth(bitWidth) {
    return bitWidth === 32 ? 0xFFFFFFFF : (Math.pow(2, bitWidth) - 1);
  }

  function clampValueByBitWidth(value, bitWidth) {
    const max = getMaxByBitWidth(bitWidth);
    if (!Number.isFinite(value)) {
      return 0;
    }
    return Math.max(0, Math.min(max, Math.floor(value)));
  }

  function setupChecksum() {
    fillCrcSelect(elements.crc8Select, crcPresets.crc8);
    fillCrcSelect(elements.crc16Select, crcPresets.crc16);
    fillCrcSelect(elements.crc32Select, crcPresets.crc32);

    const toggleMode = () => {
      state.checksumIsHexMode = !state.checksumIsHexMode;
      applyChecksumModeUI();
    };

    elements.checksumInput.addEventListener("dblclick", toggleMode);
    elements.checksumInputGroup.addEventListener("dblclick", toggleMode);
    elements.checksumLegend.addEventListener("dblclick", toggleMode);
    applyChecksumModeUI();

    elements.checksumCalc.addEventListener("click", () => calculateChecksums(false));
    elements.checksumInvert.addEventListener("click", () => calculateChecksums(true));
    elements.checksumClear.addEventListener("click", clearChecksumFields);
  }

  function fillCrcSelect(select, options) {
    options.forEach((item, idx) => {
      const option = document.createElement("option");
      option.value = String(idx);
      option.textContent = item.name;
      select.appendChild(option);
    });
  }

  function clearChecksumFields() {
    elements.checksumInput.value = "";
    [
      elements.oddParity,
      elements.evenParity,
      elements.intelhex,
      elements.bcc,
      elements.sum8,
      elements.sum16,
      elements.sum32,
      elements.tcpip,
      elements.crc8Result,
      elements.crc16Result,
      elements.crc32Result
    ].forEach((x) => {
      x.value = "";
    });
    state.lastChecksumResults = null;
  }

  function calculateChecksums(invert) {
    let bytes;
    try {
      bytes = getInputBytes(elements.checksumInput.value, state.checksumIsHexMode);
    } catch (error) {
      alert(error.message);
      return;
    }

    const sum = bytes.reduce((acc, v) => acc + v, 0) >>> 0;
    const xor = bytes.reduce((acc, v) => acc ^ v, 0);
    const onesCount = bytes.reduce((acc, value) => acc + popcount(value), 0);
    const oddParityBit = onesCount % 2 === 0 ? 1 : 0;
    const evenParityBit = onesCount % 2 === 0 ? 0 : 1;
    const intelHex = (-sum) & 0xff;
    const sum8 = sum & 0xff;
    const sum16 = sum & 0xffff;
    const sum32 = sum >>> 0;
    const tcpip = tcpIpChecksum(bytes);
    const crc8 = computeCrc(bytes, crcPresets.crc8[Number(elements.crc8Select.value)]);
    const crc16 = computeCrc(bytes, crcPresets.crc16[Number(elements.crc16Select.value)]);
    const crc32 = computeCrc(bytes, crcPresets.crc32[Number(elements.crc32Select.value)]);

    const results = { oddParityBit, evenParityBit, intelHex, xor, sum8, sum16, sum32, tcpip, crc8, crc16, crc32 };
    state.lastChecksumResults = results;

    const display = invert ? invertResults(results) : results;
    renderChecksumResults(display);
  }

  function invertResults(results) {
    return {
      oddParityBit: results.oddParityBit ^ 0x1,
      evenParityBit: results.evenParityBit ^ 0x1,
      intelHex: (~results.intelHex) & 0xff,
      xor: (~results.xor) & 0xff,
      sum8: (~results.sum8) & 0xff,
      sum16: (~results.sum16) & 0xffff,
      sum32: (~results.sum32) >>> 0,
      tcpip: (~results.tcpip) & 0xffff,
      crc8: (~results.crc8) & 0xff,
      crc16: (~results.crc16) & 0xffff,
      crc32: (~results.crc32) >>> 0
    };
  }

  function renderChecksumResults(results) {
    elements.oddParity.value = `0x${results.oddParityBit.toString(16).toUpperCase()}`;
    elements.evenParity.value = `0x${results.evenParityBit.toString(16).toUpperCase()}`;
    elements.intelhex.value = toHex(results.intelHex, 2);
    elements.bcc.value = toHex(results.xor, 2);
    elements.sum8.value = toHex(results.sum8, 2);
    elements.sum16.value = toHex(results.sum16, 4);
    elements.sum32.value = toHex(results.sum32, 8);
    elements.tcpip.value = toHex(results.tcpip, 4);
    elements.crc8Result.value = toHex(results.crc8, 2);
    elements.crc16Result.value = toHex(results.crc16, 4);
    elements.crc32Result.value = toHex(results.crc32, 8);
  }

  function getInputBytes(input, isHexMode) {
    if (!input.trim()) {
      return new Uint8Array();
    }
    if (!isHexMode) {
      return new TextEncoder().encode(input);
    }
    const cleaned = input.replace(/0x/gi, "").replace(/[\s,]/g, "");
    if (cleaned.length % 2 !== 0) {
      throw new Error("HEX mode requires an even number of digits.");
    }
    if (!/^[0-9a-fA-F]*$/.test(cleaned)) {
      throw new Error("HEX mode contains invalid characters.");
    }
    const out = [];
    for (let i = 0; i < cleaned.length; i += 2) {
      out.push(parseInt(cleaned.slice(i, i + 2), 16));
    }
    return new Uint8Array(out);
  }

  function applyChecksumModeUI() {
    const modeText = state.checksumIsHexMode ? "HEX" : "TEXT";
    elements.checksumMode.textContent = modeText;
    elements.checksumInput.placeholder = `Mode: ${modeText}`;
  }

  function tcpIpChecksum(bytes) {
    let sum = 0;
    for (let i = 0; i < bytes.length; i += 2) {
      const hi = bytes[i];
      const lo = i + 1 < bytes.length ? bytes[i + 1] : 0;
      const word = (hi << 8) | lo;
      sum += word;
      while (sum > 0xffff) {
        sum = (sum & 0xffff) + (sum >>> 16);
      }
    }
    return (~sum) & 0xffff;
  }

  function popcount(x) {
    let v = x;
    let c = 0;
    while (v) {
      c += v & 1;
      v >>>= 1;
    }
    return c;
  }

  function reflectBits(value, width) {
    let reflected = 0;
    for (let i = 0; i < width; i += 1) {
      if ((value >> i) & 1) {
        reflected |= 1 << (width - 1 - i);
      }
    }
    return reflected >>> 0;
  }

  function computeCrc(bytes, preset) {
    const topBit = 1 << (preset.width - 1);
    const mask = preset.width === 32 ? 0xffffffff : (1 << preset.width) - 1;
    let crc = preset.init >>> 0;

    for (const b of bytes) {
      let data = b;
      if (preset.refin) {
        data = reflectBits(data, 8);
      }
      crc ^= (data << (preset.width - 8)) & mask;
      for (let i = 0; i < 8; i += 1) {
        if (crc & topBit) {
          crc = ((crc << 1) ^ preset.poly) & mask;
        } else {
          crc = (crc << 1) & mask;
        }
      }
    }

    if (preset.refout) {
      crc = reflectBits(crc, preset.width) & mask;
    }
    crc = (crc ^ preset.xorout) & mask;
    return crc >>> 0;
  }

  function toHex(value, width) {
    return `0x${(value >>> 0).toString(16).toUpperCase().padStart(width, "0")}`;
  }

  /**
   * 绑定编码转换输入事件（带防抖），避免高频输入造成宿主阻塞。
   * @returns {void} 无返回值
   */
  function setupEncoding() {
    const pushEncodingRequest = () => {
      vscode.postMessage({
        type: "encodeText",
        text: elements.encodingInput.value
      });
    };

    let encodingDebounceTimer = 0;
    const scheduleEncodingRequest = () => {
      // 输入高频变化时，只保留最后一次请求，降低消息风暴与卡顿
      if (encodingDebounceTimer) {
        clearTimeout(encodingDebounceTimer);
      }
      encodingDebounceTimer = setTimeout(() => {
        pushEncodingRequest();
      }, 120);
    };

    // 实时刷新：输入事件统一走防抖触发（中文注释）
    elements.encodingInput.addEventListener("input", scheduleEncodingRequest);
    elements.encodingInput.addEventListener("paste", () => {
      setTimeout(scheduleEncodingRequest, 0);
    });

    // 打开页面即计算一次，保证显示区与输入区同步（中文注释）
    pushEncodingRequest();

    elements.encodingClear.addEventListener("click", () => {
      elements.encodingInput.value = "";
      elements.encodingOutput.value = "";
      vscode.postMessage({ type: "encodeText", text: "" });
    });
  }

  function setupHexBin() {
    elements.pickBinFile.addEventListener("click", () => {
      vscode.postMessage({ type: "pickBinFile" });
    });
    elements.pickHexFile.addEventListener("click", () => {
      vscode.postMessage({ type: "pickHexFile" });
    });
    elements.binToHexText.addEventListener("click", () => {
      vscode.postMessage({
        type: "exportBinToHexText",
        path: elements.binFilePath.value.trim()
      });
    });
    elements.hexToBinFile.addEventListener("click", () => {
      vscode.postMessage({
        type: "exportHexToBinFile",
        path: elements.hexFilePath.value.trim()
      });
    });
  }

  /**
   * 绑定字模生成功能的按钮与输入事件。
   * @returns {void} 无返回值
   */
  function setupGlyphGenerator() {
    elements.glyphGenerate.addEventListener("click", () => {
      const text = (elements.glyphInput.value || "").trim();
      if (!text) {
        alert("请输入要生成字模的字符。");
        return;
      }
      try {
        // 固定方阵尺寸：宽/高/字号统一取同一个下拉值
        const glyphSize = Number(elements.glyphSize.value || 16);
        elements.glyphOutput.value = "Generating glyph data...";
        const content = generateGlyphOutputLocal(
          text,
          (elements.glyphFontName.value || "SimSun").trim() || "SimSun",
          glyphSize,
          glyphSize,
          glyphSize,
          getSelectedGlyphMode(),
          getSelectedGlyphBitOrder()
        );
        elements.glyphOutput.value = content;
      } catch (error) {
        const msg = `Glyph generation failed: ${String(error)}`;
        elements.glyphOutput.value = msg;
        alert(msg);
      }
    });

    elements.glyphClear.addEventListener("click", () => {
      elements.glyphInput.value = "";
      elements.glyphOutput.value = "";
    });
  }

  /**
   * 读取当前选中的字模取模方式单选值。
   * @returns {string} row | column | columnRow | rowColumn
   */
  function getSelectedGlyphMode() {
    let mode = "column";
    // 遍历单选，取已勾选项的 value
    elements.glyphModeRadios.forEach((radio) => {
      if (radio.checked) {
        mode = radio.value;
      }
    });
    return mode;
  }

  /**
   * 读取字模位序单选值。
   * @returns {"lsb"|"msb"} lsb=逆向低位在前，msb=顺向高位在前
   */
  function getSelectedGlyphBitOrder() {
    let bitOrder = "lsb";
    // 遍历位序单选，取当前勾选项
    elements.glyphBitOrderRadios.forEach((radio) => {
      if (radio.checked) {
        bitOrder = radio.value;
      }
    });
    return (bitOrder === "msb") ? "msb" : "lsb";
  }

  /**
   * 在 Webview 内本地生成字模 C 数组文本。
   * 取模方式：row 逐行式；column 逐列式；columnRow 列行式；rowColumn 行列式（统一低位在前）。
   * @param {string} text — 待生成字符
   * @param {string} fontName — 字体名
   * @param {number} width — 字宽像素
   * @param {number} height — 字高像素
   * @param {number} fontSize — 字号
   * @param {string} mode — 取模方式
   * @param {"lsb"|"msb"} bitOrder — 位序：lsb 逆向，msb 顺向
   * @returns {string} C 格式十六进制输出
   */
  function generateGlyphOutputLocal(text, fontName, width, height, fontSize, mode, bitOrder) {
    const chars = Array.from(text);
    // 逐字渲染点阵并打包为字节
    const entries = chars.map((ch, index) => {
      const matrix = renderGlyphMatrixByCanvas(ch, fontName, width, height, fontSize);
      const bytes = packGlyphMatrixToBytes(matrix, mode, bitOrder);
      return { ch, index, bytes };
    });
    return formatGlyphEntriesAsC(entries);
  }

  /**
   * 用离屏 Canvas 绘制单字并二值化为点阵。
   * @param {string} ch — 单个字符
   * @param {string} fontName — 字体族名
   * @param {number} width — 画布宽（像素）
   * @param {number} height — 画布高（像素）
   * @param {number} fontSize — CSS 字号
   * @returns {boolean[][]} matrix[y][x]，true 为亮（白）像素
   */
  function renderGlyphMatrixByCanvas(ch, fontName, width, height, fontSize) {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) {
      throw new Error("Canvas context unavailable");
    }
    // 黑底白字绘制后读像素，按亮度阈值得到布尔矩阵
    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, width, height);
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = "#FFFFFF";
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.font = `${fontSize}px "${fontName}", "SimSun", "Arial Unicode MS", sans-serif`;
    ctx.fillText(ch, 0, 0);

    const data = ctx.getImageData(0, 0, width, height).data;
    const matrix = [];
    for (let y = 0; y < height; y += 1) {
      const row = [];
      for (let x = 0; x < width; x += 1) {
        const idx = (y * width + x) * 4;
        const luminance = data[idx] + data[idx + 1] + data[idx + 2];
        row.push(luminance >= 192);
      }
      matrix.push(row);
    }
    return matrix;
  }

  /**
   * 将 0/1 位序列按「低位在前」每 8 位组成一字节，不足 8 位末尾补 0。
   * @param {number[]} bits — 每位 0 或 1，bits[i] 为第 i 个采样点
   * @returns {number[]} 0–255 字节数组
   */
  function bitsToBytesLsbFirst(bits) {
    const bytes = [];
    // 每 8 点一组：第 0 点为 bit0，第 7 点为 bit7；最后一组不足 8 点用 0 填满
    for (let i = 0; i < bits.length; i += 8) {
      let value = 0;
      for (let b = 0; b < 8; b += 1) {
        value |= ((bits[i + b] || 0) << b);
      }
      bytes.push(value & 0xff);
    }
    return bytes;
  }

  /**
   * 将 0/1 位序列按「高位在前」每 8 位组成一字节，不足 8 位末尾补 0。
   * @param {number[]} bits — 每位 0 或 1，bits[i] 为第 i 个采样点
   * @returns {number[]} 0–255 字节数组
   */
  function bitsToBytesMsbFirst(bits) {
    const bytes = [];
    // 每 8 点一组：第 0 点放入 bit7，再依次到 bit0；最后一组不足补 0
    for (let i = 0; i < bits.length; i += 8) {
      let value = 0;
      for (let b = 0; b < 8; b += 1) {
        value = (value << 1) | (bits[i + b] || 0);
      }
      bytes.push(value & 0xff);
    }
    return bytes;
  }

  /**
   * 按取模方式将二维点阵展开为位序列再打包为字节（中文注释）。
   * @param {boolean[][]} matrix — matrix[y][x]，true 表示点亮
   * @param {string} mode — row | column | columnRow | rowColumn
   * @param {"lsb"|"msb"} bitOrder — 位序：lsb 逆向，msb 顺向
   * @returns {number[]} 字模字节
   */
  function packGlyphMatrixToBytes(matrix, mode, bitOrder) {
    const height = matrix.length;
    const width = matrix[0]?.length || 0;
    const bits = [];
    const pushPoint = (x, y) => bits.push(matrix[y][x] ? 1 : 0);

    // 按模式将像素顺序压入 bits
    switch (mode) {
      case "row":
        for (let y = 0; y < height; y += 1) {
          for (let x = 0; x < width; x += 1) {
            pushPoint(x, y);
          }
        }
        break;
      case "column":
        for (let x = 0; x < width; x += 1) {
          for (let y = 0; y < height; y += 1) {
            pushPoint(x, y);
          }
        }
        break;
      case "columnRow":
        for (let xBlock = 0; xBlock < width; xBlock += 8) {
          for (let y = 0; y < height; y += 1) {
            for (let x = xBlock; x < Math.min(width, xBlock + 8); x += 1) {
              pushPoint(x, y);
            }
          }
        }
        break;
      case "rowColumn":
        for (let yBlock = 0; yBlock < height; yBlock += 8) {
          for (let x = 0; x < width; x += 1) {
            for (let y = yBlock; y < Math.min(height, yBlock + 8); y += 1) {
              pushPoint(x, y);
            }
          }
        }
        break;
      default:
        break;
    }

    // 根据位序参数决定每字节内的装配方向（仅改变位权，不改变采样顺序）
    return (bitOrder === "msb") ? bitsToBytesMsbFirst(bits) : bitsToBytesLsbFirst(bits);
  }

  /**
   * 将多条字模条目格式化为 C 语言十六进制数组字面量文本。
   * @param {{ ch: string, index: number, bytes: number[] }[]} entries — 字模条目
   * @returns {string} 多行 C 风格输出
   */
  function formatGlyphEntriesAsC(entries) {
    const lines = [];
    // 每条：每行最多 16 个 0x..，末尾注释标明字符与序号
    entries.forEach((entry) => {
      const hexBytes = entry.bytes.map((v) => `0x${v.toString(16).toUpperCase().padStart(2, "0")}`);
      for (let i = 0; i < hexBytes.length; i += 16) {
        lines.push(`${hexBytes.slice(i, i + 16).join(",")},`);
      }
      lines.push(`/*"${entry.ch}",${entry.index}*/`);
      lines.push("");
    });
    return lines.join("\n");
  }

  window.addEventListener("message", (event) => {
    const message = event.data;
    if (message.type === "encodingResult") {
      const lines = Array.isArray(message.lines) ? message.lines : [];
      elements.encodingOutput.value = lines.map((line) => `${line.label}:\n${line.hex}`).join("\n\n");
      fitEncodingOutputHeight();
      return;
    }

    if (message.type === "binFilePicked") {
      elements.binFilePath.value = message.path || "";
      elements.binPreview.value = message.preview || "";
      elements.filePreviewTitle.textContent = "BIN File Preview";
      return;
    }

    if (message.type === "hexFilePicked") {
      elements.hexFilePath.value = message.path || "";
      elements.binPreview.value = message.preview || "";
      elements.filePreviewTitle.textContent = "HEX File Preview";
      return;
    }

    if (message.type === "operationResult") {
      if (/glyph|字模/i.test(message.message || "")) {
        elements.glyphOutput.value = message.message || "";
      }
      alert(message.message || "Done.");
      return;
    }

    // glyphResult/systemFonts 不再使用：字模生成改为前端本地Canvas实时生成（中文注释）
  });

  function commitOnEnter(e, fn) {
    if (e.key === "Enter") {
      e.preventDefault();
      fn();
    }
  }

  function fitEncodingOutputHeight() {
    elements.encodingOutput.style.height = "auto";
    const nextHeight = Math.max(320, elements.encodingOutput.scrollHeight + 8);
    elements.encodingOutput.style.height = `${nextHeight}px`;
  }
})();
