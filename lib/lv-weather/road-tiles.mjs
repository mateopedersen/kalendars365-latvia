// The published LVC map tiles contain inline camera images. Skip them without
// decoding or retaining the image bytes. Only point features are needed here.
const utf8 = new TextDecoder();
class Cursor {
  constructor(bytes) {
    this.bytes = bytes;
    this.view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
    this.pos = 0;
  }
  get left() { return this.bytes.length - this.pos; }
  int() {
    let n = 0, scale = 1;
    for (let i = 0; i < 10 && this.left > 0; i++) {
      const x = this.bytes[this.pos++];
      n += (x & 127) * scale;
      if (x < 128) return n;
      scale *= 128;
    }
    throw Error('Invalid vector tile integer');
  }
  take(n) {
    if (n > this.left || n < 0) throw Error('Truncated vector tile');
    const start = this.pos;
    this.pos += n;
    return this.bytes.subarray(start, this.pos);
  }
  fields(read) {
    while (this.left > 0) {
      const tag = this.int(), key = Math.floor(tag / 8), type = tag % 8;
      let value;
      if (type === 0) value = this.int();
      else if (type === 2) value = this.take(this.int());
      else if (type === 1) { value = this.view.getFloat64(this.pos, true); this.pos += 8; }
      else if (type === 5) { value = this.view.getFloat32(this.pos, true); this.pos += 4; }
      else throw Error('Unsupported wire type');
      read(key, value);
    }
  }
}
const signed = n => n % 2 === 0 ? n / 2 : -(n + 1) / 2;
function tileValue(bytes) {
  if (bytes.length > 512) return null;
  let out = null;
  new Cursor(bytes).fields((k, v) => {
    if (k === 1) out = utf8.decode(v);
    else if (k === 6) out = signed(v);
    else if (k >= 2 && k <= 7) out = v;
  });
  return out;
}
export function readStations(bytes, x, y, z = 6, lines = false) {
  const rows = [];
  new Cursor(bytes).fields((field, layer) => {
    if (field !== 3) return;
    const keys = [], vals = [], features = [];
    let extent = 4096, name;
    new Cursor(layer).fields((k, v) => {
      if (k === 1) name = utf8.decode(v);
      if (k === 2) features.push(v);
      if (k === 3) keys.push(utf8.decode(v));
      if (k === 4) vals.push(tileValue(v));
      if (k === 5) extent = v;
    });
    if (name !== (lines?'public.kafkamessages_uvismessage':'public.kafkamessages_cms') || !extent) return;
    for (const f of features) {
      const row = Object.create(null);
      let point = false;
      new Cursor(f).fields((k, v) => {
        if (k === 2) {
          const tags = new Cursor(v);
          while (tags.left) {
            const label = keys[tags.int()], val = vals[tags.int()];
            if (label && label !== 'file_field') row[label] = val;
          }
        }
        if (k === 3) point = v === 1;
        if (k === 4 && !lines) {
          const shape = new Cursor(v);
          if (shape.int() !== 9) return;
          const a = x + signed(shape.int()) / extent, b = y + signed(shape.int()) / extent;
          row.lon = a / (2 ** z) * 360 - 180;
          row.lat = Math.atan(Math.sinh(Math.PI * (1 - 2 * b / (2 ** z)))) * 180 / Math.PI;
        }
      });
      if (lines || (point && Number.isFinite(row.lat) && Number.isFinite(row.lon))) rows.push(row);
    }
  });
  return rows;
}
