declare module 'pdfjs-dist/legacy/build/pdf.mjs' {
  export interface PDFTextItem {
    str?: string
  }

  export interface PDFPageProxy {
    getTextContent(): Promise<{ items: PDFTextItem[] }>
  }

  export interface PDFDocumentProxy {
    numPages: number
    getPage(pageNumber: number): Promise<PDFPageProxy>
    destroy(): Promise<void>
  }

  export function getDocument(params: {
    data: Uint8Array
    useSystemFonts?: boolean
    isEvalSupported?: boolean
    disableFontFace?: boolean
  }): { promise: Promise<PDFDocumentProxy> }
}