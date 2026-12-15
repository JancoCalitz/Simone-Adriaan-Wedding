// Makes the QR codes guests scan. Run with: npm run qr
// The images contain the upload code, so qr-codes/ is never committed.
import { mkdir } from "node:fs/promises";
import { createInterface } from "node:readline/promises";
import QRCode from "qrcode";

const SITE = "https://jancocalitz.github.io/Simone-Adriaan-Wedding/";
const EVENTS = ["wedding", "kitchen-tea"];

const prompt = createInterface({ input: process.stdin, output: process.stdout });
const code = (await prompt.question("Type the same value you used for UPLOAD_CODE: ")).trim();
prompt.close();
if (!code) {
  console.error("No code given, so nothing was made.");
  process.exit(1);
}

await mkdir("qr-codes", { recursive: true });
for (const event of EVENTS) {
  const file = `qr-codes/${event}.png`;
  await QRCode.toFile(file, `${SITE}#/upload?${new URLSearchParams({ event, code })}`, {
    width: 1200,
    margin: 4,
    errorCorrectionLevel: "M",
  });
  console.log(`Saved ${file}`);
}
