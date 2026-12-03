import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs'

const MAX_PAGES = 12

export interface PdfParseResult {
  text: string
  pages: number
}

export async function extractPdfText(buffer: Uint8Array): Promise<PdfParseResult> {
  const document = await getDocument({
    data: buffer,
    useSystemFonts: true,
    isEvalSupported: false,
    disableFontFace: true,
  }).promise

  try {
    const pageCount = Math.min(document.numPages, MAX_PAGES)
    const chunks: string[] = []

    for (let pageNumber = 1; pageNumber <= pageCount; pageNumber += 1) {
      const page = await document.getPage(pageNumber)
      const content = await page.getTextContent()
      const pageText = content.items
        .map((item) => (typeof item.str === 'string' ? item.str : ''))
        .join(' ')
      chunks.push(pageText)
    }

    const text = chunks
      .join('\n')
      .replace(/[ \t]+/g, ' ')
      .replace(/\n{3,}/g, '\n\n')
      .trim()

    return { text, pages: document.numPages }
  } finally {
    await document.destroy()
  }
}