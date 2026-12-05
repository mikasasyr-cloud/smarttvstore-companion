import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PNG } from 'pngjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

function ensureDir(dirPath) {
  fs.mkdirSync(dirPath, { recursive: true });
}

function copySqlWasm() {
  const src = path.join(rootDir, 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm');
  const destDir = path.join(rootDir, 'public', 'wasm');
  const dest = path.join(destDir, 'sql-wasm.wasm');
  if (!fs.existsSync(src)) {
    throw new Error(`Missing sql-wasm.wasm at ${src}. Run npm install first.`);
  }
  ensureDir(destDir);
  fs.copyFileSync(src, dest);
}

function resizePngBilinear(srcPng, targetSize) {
  const dst = new PNG({ width: targetSize, height: targetSize });
  const scaleX = srcPng.width / targetSize;
  const scaleY = srcPng.height / targetSize;

  for (let y = 0; y < targetSize; y++) {
    const sy = (y + 0.5) * scaleY - 0.5;
    const y0 = Math.max(0, Math.min(srcPng.height - 1, Math.floor(sy)));
    const y1 = Math.max(0, Math.min(srcPng.height - 1, y0 + 1));
    const fy = Math.max(0, sy - y0);

    for (let x = 0; x < targetSize; x++) {
      const sx = (x + 0.5) * scaleX - 0.5;
      const x0 = Math.max(0, Math.min(srcPng.width - 1, Math.floor(sx)));
      const x1 = Math.max(0, Math.min(srcPng.width - 1, x0 + 1));
      const fx = Math.max(0, sx - x0);
      const dstIdx = (y * targetSize + x) * 4;

      for (let c = 0; c < 4; c++) {
        const p00 = srcPng.data[(y0 * srcPng.width + x0) * 4 + c];
        const p10 = srcPng.data[(y0 * srcPng.width + x1) * 4 + c];
        const p01 = srcPng.data[(y1 * srcPng.width + x0) * 4 + c];
        const p11 = srcPng.data[(y1 * srcPng.width + x1) * 4 + c];
        const top = p00 + (p10 - p00) * fx;
        const bottom = p01 + (p11 - p01) * fx;
        dst.data[dstIdx + c] = Math.round(top + (bottom - top) * fy);
      }
    }
  }
  return dst;
}

function generateIcons() {
  const srcIconPath = path.join(rootDir, 'assets', 'app-icon.png');
  const outDir = path.join(rootDir, 'public', 'icons');
  if (!fs.existsSync(srcIconPath)) {
    throw new Error(`Missing source icon at ${srcIconPath}`);
  }
  ensureDir(outDir);

  const srcBuffer = fs.readFileSync(srcIconPath);
  const srcPng = PNG.sync.read(srcBuffer);

  const targets = [
    { name: 'apple-touch-icon.png', size: 180 },
    { name: 'icon-192.png', size: 192 },
    { name: 'icon-512.png', size: 512 },
  ];

  for (const target of targets) {
    const outPath = path.join(outDir, target.name);
    if (srcPng.width === target.size && srcPng.height === target.size) {
      fs.writeFileSync(outPath, srcBuffer);
    } else {
      const resized = resizePngBilinear(srcPng, target.size);
      fs.writeFileSync(outPath, PNG.sync.write(resized));
    }
  }
}

copySqlWasm();
generateIcons();
console.log('Prepared sql-wasm.wasm and PWA PNG icons.');
