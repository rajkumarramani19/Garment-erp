import { prepareZXingModule, readBarcodes } from "zxing-wasm/reader";
import { CODE_READER } from "./code-reader-file";

prepareZXingModule({ overrides: CODE_READER });

/** Text of every QR code and courier barcode in the picture. Shop barcodes on products (EAN, UPC) are left out. */
export async function readCodes(picture: ImageData): Promise<string[]> {
  const found = await readBarcodes(picture, { formats: ["QRCode", "Code128", "Code39", "Code93", "ITF", "Codabar", "DataMatrix", "PDF417"], tryHarder: true, maxNumberOfSymbols: 6 });
  return [...new Set(found.filter((c) => c.isValid && c.text.trim()).map((c) => c.text))];
}
