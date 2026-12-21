import { downloadZip } from "client-zip";
import { fetchImage } from "./api.js";
import { TIME_ZONE } from "./config.js";
import { isAppleMobile } from "./platform.js";

// Phones hold all of these in memory at once, so keep the number modest.
export const MAX_DOWNLOAD = 50;
const MEGABYTE = 1024 * 1024;

export function isTooLarge(photos) {
  const isPhone = window.matchMedia("(pointer: coarse)").matches;
  const total = photos.reduce((sum, photo) => sum + (photo.original_bytes ?? MEGABYTE), 0);
  return photos.length > 1 && total > (isPhone ? 200 : 500) * MEGABYTE;
}

// Example: 2026-12-18_15-30_1a2b3c4d.jpg, so files sort by time taken.
function fileName(photo) {
  const time = new Intl.DateTimeFormat("sv-SE", {
    timeZone: TIME_ZONE,
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(photo.taken_at));
  return `${time.replace(" ", "_").replace(":", "-")}_${photo.id.slice(0, 8)}.jpg`;
}

export async function fetchFiles(photos, onProgress) {
  const files = [];
  for (const photo of photos) {
    const blob = await fetchImage(photo.original_key ?? photo.object_key);
    files.push(
      new File([blob], fileName(photo), {
        type: "image/jpeg",
        lastModified: Date.parse(photo.taken_at),
      }),
    );
    onProgress(files.length);
  }
  return files;
}

function saveToDisk(blob, name) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
}

// On iPhone and iPad the share sheet is the only way into the Photos app.
// It must open right after a tap; if fetching took too long this returns
// "needs-tap" and the caller should offer a button that calls it again.
export async function saveFiles(files, { afterTap = false } = {}) {
  if (isAppleMobile() && navigator.canShare?.({ files })) {
    try {
      await navigator.share({ files });
      return "saved";
    } catch (error) {
      if (error.name === "AbortError") return "cancelled";
      if (error.name === "NotAllowedError" && !afterTap) return "needs-tap";
      // Sharing is not available here, so fall through to a normal download.
    }
  }
  if (files.length === 1) {
    saveToDisk(files[0], files[0].name);
  } else {
    const zip = downloadZip(files.map((file) => ({ input: file, name: file.name })));
    saveToDisk(await zip.blob(), "simone-adriaan-photos.zip");
  }
  return "saved";
}
