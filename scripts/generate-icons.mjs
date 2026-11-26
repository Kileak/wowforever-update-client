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

function makePng(size) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  const cx = size / 2;
  const cy = size / 2;
  const rOuter = size * 0.44;
  const rInner = size * 0.36;
  for (let y = 0; y < size; y++) {
    const rowStart = y * (size * 4 + 1);
    raw[rowStart] = 0;
    for (let x = 0; x < size; x++) {
      const idx = rowStart + 1 + x * 4;
      const dx = x + 0.5 - cx;
      const dy = y + 0.5 - cy;
      const dist = Math.hypot(dx, dy);
      let r = 16,
        g = 22,
        b = 34,
        a = 255;
      if (dist <= rOuter && dist >= rInner) {
        r = 245;
        g = 200;
        b = 82;
      } else if (dist < rInner) {
        const nx = dx / rInner;
        const ny = dy / rInner;
        const leftBar =
          Math.abs(nx + 0.35 - ny * 0.12) < 0.14 && ny > -0.45 && ny < 0.45;
        const rightBar =
          Math.abs(nx - 0.35 + ny * 0.12) < 0.14 && ny > -0.45 && ny < 0.45;
        const midLeft =
          Math.abs(nx + 0.12 + ny * 0.18) < 0.12 && ny > -0.1 && ny < 0.45;
        const midRight =
          Math.abs(nx - 0.12 - ny * 0.18) < 0.12 && ny > -0.1 && ny < 0.45;
        if (leftBar || rightBar || midLeft || midRight) {
          r = 245;
          g = 200;
          b = 82;
        } else {
          r = 22;
          g = 33;
          b = 52;
        }
      } else if (dist > size * 0.48) {
        a = 0;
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

const png32 = makePng(32);
const png128 = makePng(128);
fs.writeFileSync("src-tauri/icons/32x32.png", png32);
fs.writeFileSync("src-tauri/icons/128x128.png", png128);

const icoHeader = Buffer.alloc(6);
icoHeader.writeUInt16LE(0, 0);
icoHeader.writeUInt16LE(1, 2);
icoHeader.writeUInt16LE(1, 4);
const entry = Buffer.alloc(16);
entry[0] = 32;
entry[1] = 32;
entry[2] = 0;
entry[3] = 0;
entry.writeUInt16LE(1, 4);
entry.writeUInt16LE(32, 6);
entry.writeUInt32LE(png32.length, 8);
entry.writeUInt32LE(22, 12);
fs.writeFileSync(
  "src-tauri/icons/icon.ico",
  Buffer.concat([icoHeader, entry, png32])
);
console.log("Generated Tauri icons successfully.");
