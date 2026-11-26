import fs from "node:fs";
import zlib from "node:zlib";

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const t = Buffer.from(type, "ascii");
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([t, data])), 0);
  return Buffer.concat([len, t, data, crc]);
}

function makeBestFriendsIcon(size) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  const cx = size / 2;
  const cy = size / 2;

  for (let y = 0; y < size; y++) {
    const rowStart = y * (size * 4 + 1);
    raw[rowStart] = 0;
    for (let x = 0; x < size; x++) {
      const idx = rowStart + 1 + x * 4;
      const nx = (x + 0.5 - cx) / (size / 2);
      const ny = (y + 0.5 - cy) / (size / 2);
      const dist = Math.hypot(nx, ny);

      // Dark navy gradient background with rounded border
      let r = Math.round(18 + (1 - (ny + 1) * 0.5) * 18);
      let g = Math.round(26 + (1 - (ny + 1) * 0.5) * 24);
      let b = Math.round(42 + (1 - (ny + 1) * 0.5) * 32);
      let a = 255;

      // Subtle gold circular medallion frame
      if (dist > 0.80 && dist < 0.90) {
        r = 240;
        g = 192;
        b = 72;
      } else if (dist >= 0.90) {
        r = 14;
        g = 20;
        b = 32;
      }

      // Two stylized companion silhouettes + golden star/heart emblem between them
      const leftHead = Math.hypot(nx + 0.25, ny + 0.16) < 0.16;
      const rightHead = Math.hypot(nx - 0.25, ny + 0.16) < 0.16;
      const leftBody =
        ny > 0.04 &&
        ny < 0.54 &&
        Math.hypot((nx + 0.26) / 0.27, (ny - 0.48) / 0.42) < 1.0;
      const rightBody =
        ny > 0.04 &&
        ny < 0.54 &&
        Math.hypot((nx - 0.26) / 0.27, (ny - 0.48) / 0.42) < 1.0;

      // Small golden star above center
      const sx = nx;
      const sy = ny + 0.46;
      const star =
        (Math.abs(sx) < 0.05 && Math.abs(sy) < 0.14) ||
        (Math.abs(sy) < 0.05 && Math.abs(sx) < 0.14) ||
        Math.hypot(sx, sy) < 0.08;

      if (leftHead || rightHead || leftBody || rightBody) {
        r = 245;
        g = 200;
        b = 82;
      }
      if (star) {
        r = 255;
        g = 232;
        b = 148;
      }

      raw[idx] = r;
      raw[idx + 1] = g;
      raw[idx + 2] = b;
      raw[idx + 3] = a;
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([
    sig,
    chunk("IHDR", ihdr),
    chunk("IDAT", zlib.deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

fs.writeFileSync("catalog-repo/icons/best-friends.png", makeBestFriendsIcon(128));
console.log("Generated catalog-repo/icons/best-friends.png");
