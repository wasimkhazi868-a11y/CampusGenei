export const MAX_PDF_BYTES = 4 * 1024 * 1024; // 4 MB cap (Vercel limit is 4.5 MB)
export const MAX_CHUNKS_PER_DOCUMENT = 150;

export function isPdfMagicHeader(bytes: Uint8Array): boolean {
  if (bytes.length < 5) return false;
  // "%PDF-"
  return (
    bytes[0] === 0x25 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x44 &&
    bytes[3] === 0x46 &&
    bytes[4] === 0x2d
  );
}

export function sanitizePdfFilename(rawName: string): string {
  const baseName = rawName.split(/[\\/]/).pop() ?? "document.pdf";
  const cleaned = baseName
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .replace(/[^a-zA-Z0-9._\- ]+/g, "_")
    .replace(/\s+/g, " ")
    .trim();

  const withExt = cleaned.toLowerCase().endsWith(".pdf")
    ? cleaned
    : `${cleaned || "document"}.pdf`;

  if (withExt.toLowerCase() === "faq" || withExt.toLowerCase() === "faq.pdf") {
    return "Uploaded_FAQ.pdf";
  }

  if (withExt.length > 120) {
    const stem = withExt.slice(0, -4).slice(0, 116).trim();
    return `${stem || "document"}.pdf`;
  }

  return withExt;
}

export function splitPageIntoChunks(
  rawPageText: string,
  targetChars = 900,
  overlapChars = 150
): string[] {
  const normalized = rawPageText
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  if (!normalized) return [];
  if (normalized.length <= targetChars) return [normalized];

  const chunks: string[] = [];
  let start = 0;

  while (start < normalized.length) {
    let end = Math.min(start + targetChars, normalized.length);

    if (end < normalized.length) {
      // Prefer breaking cleanly on a paragraph, sentence, or word boundary
      const slice = normalized.slice(start, end);
      const minBreak = Math.floor(targetChars * 0.55);

      const paragraphBreak = slice.lastIndexOf("\n\n");
      const sentenceBreak = Math.max(
        slice.lastIndexOf(". "),
        slice.lastIndexOf("? "),
        slice.lastIndexOf("! ")
      );
      const lineBreak = slice.lastIndexOf("\n");
      const spaceBreak = slice.lastIndexOf(" ");

      if (paragraphBreak >= minBreak) {
        end = start + paragraphBreak;
      } else if (sentenceBreak >= minBreak) {
        end = start + sentenceBreak + 1;
      } else if (lineBreak >= minBreak) {
        end = start + lineBreak;
      } else if (spaceBreak >= minBreak) {
        end = start + spaceBreak;
      }
    }

    const piece = normalized.slice(start, end).trim();
    if (piece.length > 0) {
      chunks.push(piece);
    }

    if (end >= normalized.length) break;

    const nextStart = Math.max(end - overlapChars, start + 1);
    // Align overlap start cleanly to a word boundary when possible
    const wordAlign = normalized.indexOf(" ", nextStart);
    start =
      wordAlign !== -1 && wordAlign < end - 20 ? wordAlign + 1 : nextStart;
  }

  return chunks;
}
