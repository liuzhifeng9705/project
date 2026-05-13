# Stool

For Chinese documentation, see `README.zh-CN.md`.

Stool is a VS Code extension with four core tools:

- Base conversion (8/16-bit binary, decimal, hexadecimal sync)
- Checksum calculator (Parity, BCC, IntelHex, Sum-8/16/32, TCP/IP, CRC-8/16/32)
- Text encoding converter (ANSI/GBK, OEM/CP936, UTF-7, UTF-8, UTF-16LE, Macintosh)
- Glyph generator (16/24/32 bitmap size, four scan modes, no character count limit)

Also includes a HEX/BIN utility page:

- Open BIN file and view hex preview
- Convert BIN file to HEX text file
- Convert HEX text file to BIN file

## Usage

1. Click the left-bottom status bar item **`$(tools) Stool`**.
2. Or run command `Stool: Open Stool Tool Panel`.

## Build VSIX

```bash
npm install
npm run compile
npx vsce package
```

Output file: `stool-x.y.z.vsix` (version from `package.json`).

## Install from VSIX

- Open Extensions view
- Click `...` in the top-right corner
- Choose **Install from VSIX...**
- Select the generated `.vsix` file
