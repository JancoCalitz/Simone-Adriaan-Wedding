// Makes the QR codes guests scan, and a page of table cards to print. Run with: npm run qr
// The files contain the upload code, so qr-codes/ is never committed.
import { mkdir, writeFile } from "node:fs/promises";
import { createInterface } from "node:readline/promises";
import QRCode from "qrcode";

const SITE = "https://jancocalitz.github.io/Simone-Adriaan-Wedding/";
const EVENTS = ["wedding", "kitchen-tea"];
const CARDS_PER_PAGE = 4;

const prompt = createInterface({ input: process.stdin, output: process.stdout });
const code = (await prompt.question("Type the same value you used for UPLOAD_CODE: ")).trim();
prompt.close();
if (!code) {
  console.error("No code given, so nothing was made.");
  process.exit(1);
}

const uploadLink = (event) => `${SITE}#/upload?${new URLSearchParams({ event, code })}`;

function cardsPage(qrSvg) {
  const card = `<article>
      <h1>Simonè &amp; Adriaan</h1>
      <p class="date">18 · 12 · 2026</p>
      ${qrSvg}
      <p class="lead">Deel jou foto's van die dag</p>
      <p>Skandeer met jou foon se kamera</p>
      <p class="lead">Share your photos of the day</p>
      <p>Scan with your phone's camera</p>
    </article>`;
  return `<!doctype html>
<html lang="af">
  <head>
    <meta charset="utf-8" />
    <title>Table cards</title>
    <style>
      @page { size: A4; margin: 0; }
      * { box-sizing: border-box; margin: 0; }
      body { display: grid; grid-template-columns: 105mm 105mm; width: 210mm; color: #262626; font: 10pt/1.4 system-ui, sans-serif; }
      article { display: flex; flex-direction: column; align-items: center; justify-content: center; height: 148mm; padding: 8mm; border: 0.2mm dashed #bbb; text-align: center; }
      h1 { font: 400 23pt/1.2 Georgia, serif; }
      .date { margin: 1mm 0 3mm; letter-spacing: 0.1em; }
      svg { width: 62mm; height: 62mm; }
      .lead { margin-top: 3mm; font: 13pt/1.3 Georgia, serif; }
    </style>
  </head>
  <body>
    ${card.repeat(CARDS_PER_PAGE)}
  </body>
</html>
`;
}

await mkdir("qr-codes", { recursive: true });
for (const event of EVENTS) {
  const file = `qr-codes/${event}.png`;
  await QRCode.toFile(file, uploadLink(event), {
    width: 1200,
    margin: 4,
    errorCorrectionLevel: "M",
  });
  console.log(`Saved ${file}`);
}
const svg = await QRCode.toString(uploadLink("wedding"), {
  type: "svg",
  margin: 4,
  errorCorrectionLevel: "M",
});
await writeFile("qr-codes/table-cards.html", cardsPage(svg));
console.log("Saved qr-codes/table-cards.html (open it in a browser and print on A4 at 100%)");
