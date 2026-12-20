// @napi-rs/canvas may treat an SVG thumbnail in a PNG metadata block as
// the entire image. Feed only the decoder a copy without that block.
// The original files (and their provenance) are used intact by the browser.
import { readFileSync } from 'node:fs';
export function paintInput(file) {
  const data = readFileSync(file);
  if (data.readUInt32BE(0) !== 0x89504e47) return data;
  for (let pos = 8; pos + 12 <= data.length;) {
    const end = pos + data.readUInt32BE(pos) + 12;
    if (data.toString('ascii', pos + 4, pos + 8) === 'caBX') {
      return Buffer.concat([data.subarray(0, pos), data.subarray(end)]);
    }
    pos = end;
  }
  return data;
}
