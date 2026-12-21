import exifr from "exifr";
import { TIME_ZONE_OFFSET } from "./config.js";
import { removeLocation } from "./removeLocation.js";

// The copy for looking at on the screen; downloads use the original.
const PHOTO_EDGE = 3000;
const PHOTO_QUALITIES = [0.88, 0.78, 0.65];
const PHOTO_MAX_BYTES = 3 * 1024 * 1024;
const THUMB_EDGE = 720; // also used for the photo blocks on the home page
const THUMB_QUALITY = 0.75;

const ORIGINAL_MAX_BYTES = 40 * 1024 * 1024; // must match MAX_ORIGINAL_BYTES in the Worker
const ORIGINAL_QUALITY = 0.95;
const CANVAS_MAX_PIXELS = 16_000_000; // iPhones return an empty picture above about 16.7 million

async function readTakenAt(file) {
  try {
    const exif = await exifr.parse(file, {
      pick: ["DateTimeOriginal", "OffsetTimeOriginal"],
      reviveValues: false,
    });
    const match = exif?.DateTimeOriginal?.match(/^(\d{4}):(\d{2}):(\d{2}) (\d{2}:\d{2}:\d{2})/);
    if (match) {
      const [, year, month, day, time] = match;
      const recorded = exif.OffsetTimeOriginal;
      const offset = /^[+-]\d{2}:\d{2}$/.test(recorded) ? recorded : TIME_ZONE_OFFSET;
      return new Date(`${year}-${month}-${day}T${time}${offset}`).toISOString();
    }
  } catch {
    // No readable camera date: fall back to the file date.
  }
  return new Date(file.lastModified).toISOString();
}

function draw(image, maxEdge) {
  const scale = Math.min(1, maxEdge / Math.max(image.naturalWidth, image.naturalHeight));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
  const context = canvas.getContext("2d");
  context.fillStyle = "#fff"; // JPEG has no transparency
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.imageSmoothingQuality = "high";
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas;
}

function toJpeg(canvas, quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Could not encode photo"))),
      "image/jpeg",
      quality,
    );
  });
}

// The full-size file for downloads, without the place where it was taken. Files that are
// not a normal JPEG are saved again as one, at full size and high quality.
export async function prepareOriginal(file) {
  if (file.size <= ORIGINAL_MAX_BYTES) {
    try {
      return await removeLocation(file);
    } catch {
      // Not a JPEG that can be cleaned safely.
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const { naturalWidth: width, naturalHeight: height } = image;
    const scale = Math.min(1, Math.sqrt(CANVAS_MAX_PIXELS / (width * height)));
    return await toJpeg(draw(image, Math.max(width, height) * scale), ORIGINAL_QUALITY);
  } catch {
    return null; // the copy for the screen is then also the download
  } finally {
    URL.revokeObjectURL(url);
  }
}

// Re-encoding also drops the GPS location that phones store inside photos.
export async function preparePhoto(file, maxEdge = PHOTO_EDGE) {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();

    const canvas = draw(image, maxEdge);
    let photo;
    for (const quality of PHOTO_QUALITIES) {
      photo = await toJpeg(canvas, quality);
      if (photo.size <= PHOTO_MAX_BYTES) break;
    }
    const thumb = await toJpeg(draw(image, THUMB_EDGE), THUMB_QUALITY);

    return {
      photo,
      thumb,
      width: canvas.width,
      height: canvas.height,
      takenAt: await readTakenAt(file),
    };
  } finally {
    URL.revokeObjectURL(url);
  }
}
