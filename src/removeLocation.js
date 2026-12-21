import exifr from "exifr";

// Wipes the place where a photo was taken and leaves the picture itself untouched.
// Everything here throws when a file is not built as expected, so the caller can
// fall back to a re-encoded copy instead of sharing a file that was not checked.

const GPS_TAG = 0x8825;
const IFD_ENTRY = 12;
const TYPE_BYTES = [0, 1, 1, 2, 4, 8, 1, 1, 2, 4, 8, 4, 8, 4];

const textAt = (bytes, start, length) =>
  String.fromCharCode(...bytes.subarray(start, start + length));

// The GPS list has its own values elsewhere in the block; clear those and the list.
function wipeGpsList(view, start, little) {
  const count = view.getUint16(start, little);
  const bytes = new Uint8Array(view.buffer, view.byteOffset, view.byteLength);
  for (let i = 0; i < count; i++) {
    const entry = start + 2 + i * IFD_ENTRY;
    const size =
      (TYPE_BYTES[view.getUint16(entry + 2, little)] ?? 0) * view.getUint32(entry + 4, little);
    if (size > 4) {
      const value = view.getUint32(entry + 8, little);
      if (value + size > bytes.length) throw new Error("Bad GPS data");
      bytes.fill(0, value, value + size);
    }
  }
  const end = start + 2 + count * IFD_ENTRY + 4;
  if (end > bytes.length) throw new Error("Bad GPS data");
  bytes.fill(0, start, end);
}

function wipeExif(view) {
  const order = view.getUint16(0);
  if (order !== 0x4949 && order !== 0x4d4d) throw new Error("Bad EXIF");
  const little = order === 0x4949;
  const bytes = new Uint8Array(view.buffer, view.byteOffset, view.byteLength);
  const seen = new Set();
  let list = view.getUint32(4, little);
  while (list) {
    if (seen.has(list)) throw new Error("Bad EXIF");
    seen.add(list);
    let count = view.getUint16(list, little);
    for (let i = count - 1; i >= 0; i--) {
      const entry = list + 2 + i * IFD_ENTRY;
      if (view.getUint16(entry, little) !== GPS_TAG) continue;
      wipeGpsList(view, view.getUint32(entry + 8, little), little);
      // Close the gap: move the entries after it, and the link to the next list, up.
      const end = list + 2 + count * IFD_ENTRY + 4;
      bytes.copyWithin(entry, entry + IFD_ENTRY, end);
      bytes.fill(0, end - IFD_ENTRY, end);
      count--;
      view.setUint16(list, count, little);
    }
    list = view.getUint32(list + 2 + count * IFD_ENTRY, little);
  }
}

// XMP is text, so the location is overwritten with spaces to keep every length the same.
function wipeXmp(bytes) {
  const text = new TextDecoder("latin1").decode(bytes);
  const patterns = [
    /[\w-]+:GPS\w*\s*=\s*(?:"[^"]*"|'[^']*')/g,
    /<([\w-]+:GPS\w*)\b[^>]*>[\s\S]*?<\/\1\s*>/g,
  ];
  for (const pattern of patterns) {
    for (const match of text.matchAll(pattern)) {
      bytes.fill(0x20, match.index, match.index + match[0].length);
    }
  }
}

function wipeSegment(bytes, start, end) {
  if (textAt(bytes, start, 6) === "Exif\0\0") {
    wipeExif(new DataView(bytes.buffer, bytes.byteOffset + start + 6, end - start - 6));
  } else if (textAt(bytes, start, 19) === "http://ns.adobe.com") {
    wipeXmp(bytes.subarray(start, end));
  }
}

// Goes through one JPEG that begins at start, and returns where it ends.
function wipeJpeg(bytes, start) {
  if (bytes[start] !== 0xff || bytes[start + 1] !== 0xd8) throw new Error("Not a JPEG");
  let at = start + 2;
  while (at < bytes.length) {
    if (bytes[at] !== 0xff) throw new Error("Bad JPEG");
    const marker = bytes[at + 1];
    if (marker === 0xff) {
      at++; // padding
      continue;
    }
    if (marker === 0xd9) return at + 2;
    const end = at + 2 + ((bytes[at + 2] << 8) | bytes[at + 3]);
    if (!(end > at + 3 && end <= bytes.length)) throw new Error("Bad JPEG");
    if (marker === 0xe1) wipeSegment(bytes, at + 4, end);
    at = end;
    if (marker === 0xda) {
      // Picture data runs until the next real marker (not 00, a restart or padding).
      for (;;) {
        at = bytes.indexOf(0xff, at);
        if (at === -1 || at + 1 >= bytes.length) throw new Error("Unfinished JPEG");
        const next = bytes[at + 1];
        if (next !== 0 && next !== 0xff && !(next >= 0xd0 && next <= 0xd7)) break;
        at += next === 0xff ? 1 : 2;
      }
    }
  }
  throw new Error("Unfinished JPEG");
}

function nextJpeg(bytes, from) {
  for (let at = bytes.indexOf(0xff, from); at !== -1; at = bytes.indexOf(0xff, at + 1)) {
    if (bytes[at + 1] === 0xd8 && bytes[at + 2] === 0xff) return at;
  }
  return -1;
}

// Phones can add more after the picture: extra JPEGs (kept, for HDR) or a short video,
// which can hold a location of its own and is left out.
export async function removeLocation(file) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  let end = wipeJpeg(bytes, 0);
  for (let extra = nextJpeg(bytes, end); extra !== -1; extra = nextJpeg(bytes, end)) {
    if (extra - end > 64 * 1024) break;
    try {
      end = wipeJpeg(bytes, extra);
    } catch {
      break;
    }
  }
  const clean = bytes.subarray(0, end);
  if (await exifr.gps(clean).catch(() => undefined)) throw new Error("Location is still there");
  return new Blob([clean], { type: "image/jpeg" });
}
