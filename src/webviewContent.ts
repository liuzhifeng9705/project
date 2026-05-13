import * as vscode from "vscode";

export function getWebviewContent(webview: vscode.Webview, extensionUri: vscode.Uri): string {
  const styleUri = webview.asWebviewUri(vscode.Uri.joinPath(extensionUri, "media", "styles.css"));
  const scriptUri = webview.asWebviewUri(vscode.Uri.joinPath(extensionUri, "media", "main.js"));
  const nonce = createNonce();

  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta
    http-equiv="Content-Security-Policy"
    content="default-src 'none'; img-src ${webview.cspSource}; style-src ${webview.cspSource}; script-src 'nonce-${nonce}';"
  />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Stool</title>
  <link rel="stylesheet" href="${styleUri}" />
</head>
<body>
  <div class="app">
    <div class="tab-header">
      <button class="tab-button active" data-tab="base">&#x8FDB;&#x5236;&#x8F6C;&#x6362;</button>
      <button class="tab-button" data-tab="checksum">&#x6821;&#x9A8C;&#x6570;&#x636E;</button>
      <button class="tab-button" data-tab="encoding">&#x7F16;&#x7801;&#x8F6C;&#x6362;</button>
      <button class="tab-button" data-tab="glyph">&#x5B57;&#x6A21;&#x751F;&#x6210;</button>
      <button class="tab-button" data-tab="hexbin">HEX/BIN&#x8F6C;&#x6362;</button>
    </div>

    <section class="tab-page active" id="tab-base">
      <fieldset class="group-box">
        <legend>&#x4F4D;&#x5BBD;&#x9009;&#x62E9;</legend>
        <label><input type="radio" name="bitWidth" value="8" checked /> 8&#x4F4D;</label>
        <label><input type="radio" name="bitWidth" value="16" /> 16&#x4F4D;</label>
        <label><input type="radio" name="bitWidth" value="32" /> 32&#x4F4D;</label>
      </fieldset>
      <fieldset class="group-box">
        <legend>&#x8FDB;&#x5236;&#x8F6C;&#x6362;</legend>
        <div class="bit-grid-wrapper">
          <div id="bit-index-row" class="bit-row index-row"></div>
          <div id="bit-value-row" class="bit-row value-row"></div>
        </div>
        <div class="row-inputs">
          <label>&#x4E8C;&#x8FDB;&#x5236;:</label>
          <input id="bin-input" type="text" />
          <button id="clear-bin" class="btn-3d">-</button>
        </div>
        <div class="row-inputs">
          <label>&#x5341;&#x8FDB;&#x5236;:</label>
          <input id="dec-input" type="text" />
          <button id="clear-dec" class="btn-3d">-</button>
        </div>
        <div class="row-inputs">
          <label>&#x5341;&#x516D;&#x8FDB;&#x5236;:</label>
          <input id="hex-input" type="text" />
          <button id="clear-hex" class="btn-3d">-</button>
        </div>
      </fieldset>
      <fieldset class="group-box">
        <legend>&#x8BA1;&#x7B97;&#x673A;</legend>
        <div class="row-inputs calc-row">
          <label>&#x8868;&#x8FBE;&#x5F0F;:</label>
          <input id="calc-expression" type="text" placeholder="&#x652F;&#x6301; + - * / % &amp; | ^ ~ &lt;&lt; &gt;&gt; ( ) &#x548C; 0x.. &#x6574;&#x6570;" />
          <button id="calc-eval" class="btn-3d">&#x8BA1;&#x7B97;</button>
          <button id="calc-clear" class="btn-3d">&#x6E05;&#x7A7A;</button>
        </div>
        <div class="row-inputs calc-row">
          <label>&#x7ED3;&#x679C;:</label>
          <input id="calc-result" type="text" readonly />
          <button id="calc-apply" class="btn-3d">&#x5199;&#x5165;&#x8FDB;&#x5236;</button>
          <span></span>
        </div>
        <div class="calc-keypad">
          <button class="btn-3d" data-calc="(">(</button>
          <button class="btn-3d" data-calc=")">)</button>
          <button class="btn-3d" data-calc="&lt;&lt;">&lt;&lt;</button>
          <button class="btn-3d" data-calc="&gt;&gt;">&gt;&gt;</button>
          <button class="btn-3d" data-calc="&amp;">&amp;</button>
          <button class="btn-3d" data-calc="|">|</button>
          <button class="btn-3d" data-calc="^">^</button>
          <button class="btn-3d" data-calc="~">~</button>
          <button class="btn-3d" data-calc="7">7</button>
          <button class="btn-3d" data-calc="8">8</button>
          <button class="btn-3d" data-calc="9">9</button>
          <button class="btn-3d" data-calc="/">/</button>
          <button class="btn-3d" data-calc="4">4</button>
          <button class="btn-3d" data-calc="5">5</button>
          <button class="btn-3d" data-calc="6">6</button>
          <button class="btn-3d" data-calc="*">*</button>
          <button class="btn-3d" data-calc="1">1</button>
          <button class="btn-3d" data-calc="2">2</button>
          <button class="btn-3d" data-calc="3">3</button>
          <button class="btn-3d" data-calc="-">-</button>
          <button class="btn-3d" data-calc="0">0</button>
          <button class="btn-3d" data-calc="%">%</button>
          <button class="btn-3d" data-calc="+">+</button>
          <button class="btn-3d" data-calc="back">&#x232B;</button>
        </div>
      </fieldset>
    </section>

    <section class="tab-page" id="tab-checksum">
      <fieldset class="group-box" id="checksum-input-group">
        <legend id="checksum-legend">&#x6821;&#x9A8C;&#x6570;&#x636E;[16&#x8FDB;&#x5236;]&#xFF08;&#x53CC;&#x51FB;&#x5207;&#x6362; &#x6587;&#x672C;/&#x5341;&#x516D;&#x8FDB;&#x5236; &#x6A21;&#x5F0F;&#xFF09;</legend>
        <div class="mode-line">&#x5F53;&#x524D;&#x6A21;&#x5F0F;: <strong id="checksum-mode">HEX</strong></div>
        <textarea id="checksum-input" class="large-text"></textarea>
      </fieldset>
      <fieldset class="group-box">
        <legend>&#x6821;&#x9A8C;&#x7ED3;&#x679C;</legend>
        <div class="result-layout">
          <div class="result-column full-width">
            <div class="row-inputs"><label>&#x5947;&#x6821;&#x9A8C;</label><input id="odd-parity" readonly /></div>
            <div class="row-inputs"><label>&#x5076;&#x6821;&#x9A8C;</label><input id="even-parity" readonly /></div>
            <div class="row-inputs"><label>IntelHex&#x6821;&#x9A8C;&#x548C;</label><input id="intelhex" readonly /></div>
            <div class="row-inputs"><label>BCC&#x6821;&#x9A8C;</label><input id="bcc" readonly /></div>
            <div class="row-inputs"><label>&#x6821;&#x9A8C;&#x548C;-8</label><input id="sum8" readonly /></div>
            <div class="row-inputs"><label>&#x6821;&#x9A8C;&#x548C;-16</label><input id="sum16" readonly /></div>
            <div class="row-inputs"><label>&#x6821;&#x9A8C;&#x548C;-32</label><input id="sum32" readonly /></div>
            <div class="row-inputs"><label>TCP/IP&#x6821;&#x9A8C;&#x548C;</label><input id="tcpip" readonly /></div>
            <div class="row-inputs crc-row"><label>CRC-8</label><select id="crc8-select"></select><input id="crc8-result" readonly /></div>
            <div class="row-inputs crc-row"><label>CRC-16</label><select id="crc16-select"></select><input id="crc16-result" readonly /></div>
            <div class="row-inputs crc-row"><label>CRC-32</label><select id="crc32-select"></select><input id="crc32-result" readonly /></div>
          </div>
          <div class="button-column">
            <button id="checksum-calc" class="btn-3d">&#x8BA1;&#x7B97;</button>
            <button id="checksum-invert" class="btn-3d">&#x8BA1;&#x7B97;&#x540E;&#x53D6;&#x53CD;</button>
            <button id="checksum-clear" class="btn-3d">&#x6E05;&#x7A7A;</button>
          </div>
        </div>
      </fieldset>
    </section>

    <section class="tab-page" id="tab-encoding">
      <fieldset class="group-box">
        <legend>&#x663E;&#x793A;&#x533A;&#xFF1A;</legend>
        <textarea id="encoding-output" class="large-text" readonly></textarea>
      </fieldset>
      <fieldset class="group-box">
        <legend>&#x8BF7;&#x8F93;&#x5165;&#x5B57;&#x7B26;&#x4E32;&#xFF1A;</legend>
        <textarea id="encoding-input" class="large-text"></textarea>
      </fieldset>
      <div class="row-actions">
        <button id="encoding-clear" class="btn-3d">&#x6E05;&#x7A7A;</button>
      </div>
    </section>

    <section class="tab-page" id="tab-hexbin">
      <fieldset class="group-box">
        <legend>Hex/Bin</legend>
        <div class="row-inputs file-row">
          <label>BinToHex:</label>
          <input id="bin-file-path" type="text" readonly />
          <button id="pick-bin-file" class="btn-3d">&#x9009;&#x62E9;Bin&#x6587;&#x4EF6;</button>
          <button id="bin-to-hex-text" class="btn-3d">&#x8F93;&#x51FA;&#x4E3A;&#x6587;&#x672C;</button>
        </div>
        <div class="row-inputs file-row">
          <label>HexToBin:</label>
          <input id="hex-file-path" type="text" readonly />
          <button id="pick-hex-file" class="btn-3d">&#x9009;&#x62E9;Hex&#x6587;&#x4EF6;</button>
          <button id="hex-to-bin-file" class="btn-3d">&#x8F93;&#x51FA;&#x4E3A;Bin&#x6587;&#x4EF6;</button>
        </div>
      </fieldset>
      <fieldset class="group-box">
        <legend id="file-preview-title">&#x6587;&#x4EF6;&#x9884;&#x89C8;</legend>
        <textarea id="bin-preview" class="large-text" readonly></textarea>
      </fieldset>
    </section>

    <section class="tab-page" id="tab-glyph">
      <fieldset class="group-box">
        <legend>&#x5B57;&#x6A21;&#x53C2;&#x6570;</legend>
        <div class="row-inputs glyph-row">
          <label>&#x5B57;&#x4F53;:</label>
          <select id="glyph-font-name">
            <option value="SimSun">&#x5B8B;&#x4F53;</option>
            <option value="Microsoft YaHei">&#x5FAE;&#x8F6F;&#x96C5;&#x9ED1;</option>
            <option value="SimHei">&#x9ED1;&#x4F53;</option>
            <option value="KaiTi">&#x6977;&#x4F53;</option>
            <option value="FangSong">&#x4EFF;&#x5B8B;</option>
            <option value="Arial">Arial</option>
            <option value="Arial Unicode MS">Arial Unicode MS</option>
          </select>
          <label>&#x5B57;&#x6A21;&#x5C3A;&#x5BF8;:</label>
          <select id="glyph-size">
            <option value="8">8*8</option>
            <option value="10">10*10</option>
            <option value="12">12*12</option>
            <option value="16" selected>16*16</option>
            <option value="20">20*20</option>
            <option value="24">24*24</option>
          </select>
        </div>
        <div class="glyph-mode-row">
          <span class="glyph-mode-title">&#x53D6;&#x6A21;&#x65B9;&#x5F0F;:</span>
          <label><input type="radio" name="glyph-mode" value="column" checked /> &#x9010;&#x5217;&#x5F0F;</label>
          <label><input type="radio" name="glyph-mode" value="row" /> &#x9010;&#x884C;&#x5F0F;</label>
          <label><input type="radio" name="glyph-mode" value="columnRow" /> &#x5217;&#x884C;&#x5F0F;</label>
          <label><input type="radio" name="glyph-mode" value="rowColumn" /> &#x884C;&#x5217;&#x5F0F;</label>
        </div>
        <div class="glyph-mode-row">
          <span class="glyph-mode-title">&#x4F4D;&#x5E8F;:</span>
          <label><input type="radio" name="glyph-bit-order" value="lsb" checked /> &#x9006;&#x5411;&#xFF08;&#x4F4E;&#x4F4D;&#x5728;&#x524D;&#xFF09;</label>
          <label><input type="radio" name="glyph-bit-order" value="msb" /> &#x987A;&#x5411;&#xFF08;&#x9AD8;&#x4F4D;&#x5728;&#x524D;&#xFF09;</label>
        </div>
      </fieldset>

      <fieldset class="group-box">
        <legend>&#x5F85;&#x751F;&#x6210;&#x5B57;&#x7B26;</legend>
        <textarea id="glyph-input" class="large-text"></textarea>
      </fieldset>

      <fieldset class="group-box">
        <legend>&#x6211;&#x8981;&#x7ED3;&#x679C;</legend>
        <div class="glyph-action-row">
          <button id="glyph-generate" class="btn-3d">&#x751F;&#x6210;&#x5B57;&#x6A21;</button>
          <button id="glyph-clear" class="btn-3d">&#x6E05;&#x9664;&#x6570;&#x636E;</button>
        </div>
        <textarea id="glyph-output" class="large-text" readonly></textarea>
      </fieldset>
    </section>
  </div>
  <script nonce="${nonce}" src="${scriptUri}"></script>
</body>
</html>`;
}

function createNonce(): string {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  let result = "";
  for (let i = 0; i < 32; i += 1) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}
