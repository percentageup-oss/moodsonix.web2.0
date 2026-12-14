import fs from 'fs';
import zlib from 'zlib';
import path from 'path';

function createPNG(width, height, drawPixel) {
  // Each scanline: 1 byte filter type (0) + width * 4 bytes RGBA
  const rowSize = 1 + width * 4;
  const rawData = Buffer.alloc(rowSize * height);

  for (let y = 0; y < height; y++) {
    const rowOffset = y * rowSize;
    rawData[rowOffset] = 0; // Filter: None
    for (let x = 0; x < width; x++) {
      const pixelOffset = rowOffset + 1 + x * 4;
      const [r, g, b, a] = drawPixel(x, y, width, height);
      rawData[pixelOffset] = r;
      rawData[pixelOffset + 1] = g;
      rawData[pixelOffset + 2] = b;
      rawData[pixelOffset + 3] = a;
    }
  }

  const compressedData = zlib.deflateSync(rawData);

  // CRC32 helper
  function crc32(buf) {
    let crc = 0 ^ (-1);
    for (let i = 0; i < buf.length; i++) {
      crc = (crc >>> 8) ^ table[(crc ^ buf[i]) & 0xff];
    }
    return (crc ^ (-1)) >>> 0;
  }

  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    }
    table[i] = c;
  }

  function makeChunk(type, data) {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length, 0);
    const typeBuf = Buffer.from(type, 'ascii');
    const crcBuf = Buffer.alloc(4);
    const crcVal = crc32(Buffer.concat([typeBuf, data]));
    crcBuf.writeUInt32BE(crcVal, 0);
    return Buffer.concat([len, typeBuf, data, crcBuf]);
  }

  const header = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;  // 8-bit
  ihdr[9] = 6;  // RGBA
  ihdr[10] = 0; // Deflate
  ihdr[11] = 0; // Filter
  ihdr[12] = 0; // No interlace

  const ihdrChunk = makeChunk('IHDR', ihdr);
  const idatChunk = makeChunk('IDAT', compressedData);
  const iendChunk = makeChunk('IEND', Buffer.alloc(0));

  return Buffer.concat([header, ihdrChunk, idatChunk, iendChunk]);
}

function distToSegment(px, py, ax, ay, bx, by) {
  const vx = bx - ax;
  const vy = by - ay;
  const wx = px - ax;
  const wy = py - ay;
  const lenSq = vx * vx + vy * vy;
  const t = lenSq === 0 ? 0 : Math.max(0, Math.min(1, (wx * vx + wy * vy) / lenSq));
  const cx = ax + t * vx;
  const cy = ay + t * vy;
  return Math.hypot(px - cx, py - cy);
}

// Draw Moodsonix 2.0 brand icon: #070A08/#0E1411 surface + neon green (#3DFF8F -> #9EFF75) M + sound-wave wings
function brandPixel(x, y, w, h, isMaskable = false) {
  const cx = w / 2;
  const cy = h / 2;
  const scale = w / 512;

  // Gradient background #0E1411 (14,20,17) -> #070A08 (7,10,8)
  const diag = Math.max(0, Math.min(1, (x / w + y / h) * 0.5));
  let bgR = 14 - 7 * diag;
  let bgG = 20 - 10 * diag;
  let bgB = 17 - 9 * diag;

  // Subtle green radial glow behind logo mark
  const distNorm = Math.hypot(x - cx, y - cy) / (w * 0.52);
  const glowAmt = Math.max(0, 1 - distNorm);
  bgR += glowAmt * glowAmt * 10;
  bgG += glowAmt * glowAmt * 32;
  bgB += glowAmt * glowAmt * 18;

  // Scale inner artwork inside safe zone for maskable icons
  const safeScale = isMaskable ? 0.78 : 1.0;
  const sx = cx + (x - cx) / safeScale;
  const sy = cy + (y - cy) / safeScale;

  // Faint outer ring (#3DFF8F at ~14% opacity)
  const sDist = Math.hypot(sx - cx, sy - cy);
  const ringDiff = Math.abs(sDist - 196 * scale);
  if (ringDiff < 2.2 * scale) {
    const ringAlpha = 0.14 * Math.max(0, 1 - ringDiff / (2.2 * scale));
    bgR = bgR * (1 - ringAlpha) + 61 * ringAlpha;
    bgG = bgG * (1 - ringAlpha) + 255 * ringAlpha;
    bgB = bgB * (1 - ringAlpha) + 143 * ringAlpha;
  }

  // Signed distance to Moodsonix M + sound-wave wings (normalized to 512x512)
  const leftWing = distToSegment(sx, sy, 118 * scale, 230 * scale, 118 * scale, 282 * scale) - 14 * scale;
  const rightWing = distToSegment(sx, sy, 394 * scale, 230 * scale, 394 * scale, 282 * scale) - 14 * scale;
  const mLeftStem = distToSegment(sx, sy, 182 * scale, 154 * scale, 182 * scale, 368 * scale) - 18 * scale;
  const mRightStem = distToSegment(sx, sy, 330 * scale, 154 * scale, 330 * scale, 368 * scale) - 18 * scale;
  const mLeftArm = distToSegment(sx, sy, 182 * scale, 154 * scale, 256 * scale, 228 * scale) - 18 * scale;
  const mRightArm = distToSegment(sx, sy, 330 * scale, 154 * scale, 256 * scale, 228 * scale) - 18 * scale;

  const sdf = Math.min(leftWing, rightWing, mLeftStem, mRightStem, mLeftArm, mRightArm);

  // Soft outer neon bloom around the M + wings
  if (sdf > 0 && sdf < 22 * scale) {
    const bloom = Math.pow(1 - sdf / (22 * scale), 2) * 0.24;
    bgR = bgR * (1 - bloom) + 61 * bloom;
    bgG = bgG * (1 - bloom) + 255 * bloom;
    bgB = bgB * (1 - bloom) + 143 * bloom;
  }

  // Crisp anti-aliased edge for the logo fill (#3DFF8F bottom-left -> #9EFF75 top-right)
  const aa = Math.max(0.75, 1.2 * scale);
  if (sdf < aa) {
    const coverage = sdf <= -aa ? 1 : Math.max(0, Math.min(1, 0.5 - sdf / (2 * aa)));
    const gradT = Math.max(0, Math.min(1, (sx / w + (1 - sy / h)) * 0.5));
    const fgR = 61 + (158 - 61) * gradT;
    const fgG = 255;
    const fgB = 143 + (117 - 143) * gradT;
    bgR = bgR * (1 - coverage) + fgR * coverage;
    bgG = bgG * (1 - coverage) + fgG * coverage;
    bgB = bgB * (1 - coverage) + fgB * coverage;
  }

  return [
    Math.max(0, Math.min(255, Math.round(bgR))),
    Math.max(0, Math.min(255, Math.round(bgG))),
    Math.max(0, Math.min(255, Math.round(bgB))),
    255
  ];
}

const publicDir = path.resolve('public');
if (!fs.existsSync(publicDir)) fs.mkdirSync(publicDir, { recursive: true });

fs.writeFileSync(path.join(publicDir, 'pwa-192x192.png'), createPNG(192, 192, (x, y, w, h) => brandPixel(x, y, w, h, false)));
fs.writeFileSync(path.join(publicDir, 'pwa-512x512.png'), createPNG(512, 512, (x, y, w, h) => brandPixel(x, y, w, h, false)));
fs.writeFileSync(path.join(publicDir, 'pwa-maskable-192x192.png'), createPNG(192, 192, (x, y, w, h) => brandPixel(x, y, w, h, true)));
fs.writeFileSync(path.join(publicDir, 'pwa-maskable-512x512.png'), createPNG(512, 512, (x, y, w, h) => brandPixel(x, y, w, h, true)));
fs.writeFileSync(path.join(publicDir, 'apple-touch-icon.png'), createPNG(180, 180, (x, y, w, h) => brandPixel(x, y, w, h, false)));
fs.writeFileSync(path.join(publicDir, 'favicon.ico'), createPNG(32, 32, (x, y, w, h) => brandPixel(x, y, w, h, false)));

console.log('Successfully generated PWA icon assets!');
