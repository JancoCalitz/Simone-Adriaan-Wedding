import exifr from "exifr";
import { TIME_ZONE_OFFSET } from "./config.js";

// These are the only photos of the day, so keep enough detail to print.
const PHOTO_EDGE = 3000;
const PHOTO_QUALITIES = [0.88, 0.78, 0.65];
const PHOTO_MAX_BYTES = 3 * 1024 * 1024;
const THUMB_EDGE = 720; // also used for the photo blocks on the home page
const THUMB_QUALITY = 0.75;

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
