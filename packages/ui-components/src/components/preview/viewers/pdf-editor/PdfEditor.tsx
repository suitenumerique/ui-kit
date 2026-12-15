// First import: adds the browser APIs pdf.js needs before it runs.
import "../pdf-preview/pdfPolyfills";
import { AnnotationEditorType } from "pdfjs-dist";
import type { PDFViewer } from "pdfjs-dist/web/pdf_viewer.mjs";
import "pdfjs-dist/web/pdf_viewer.css";
import {
  DEFAULT_PDF_WORKER_SRC,
  DEFAULT_PDF_ASSETS_URL,
} from "../pdf-preview/pdfConsts";
import type { SavedSignature } from "../../types";
import { usePdfEditor } from "./usePdfEditor";
import { PdfEditorToolbar } from "./PdfEditorToolbar";
import { SignatureWindow } from "./SignatureWindow";

/*
  PDF editor built on pdf.js: adds texts and signatures to a PDF, then
  saves them into a new PDF.
  - usePdfEditor.ts: the pdf.js side (viewer, loading, state, actions).
  - PdfEditorToolbar.tsx: the tools and the "Done" button, over the pages.
  - annotationBoxes.ts: the size buttons under a text, the saved annotations.
  - SignatureMenu.tsx: the saved signatures, and "New signature".
  - SignatureWindow.tsx, signatureManager.ts: a new signature, from a photo.
  - signatureData.ts: turns a saved signature into what pdf.js places.
  - PdfEditor.scss: the styles.
*/

interface PdfEditorProps {
  src: string;
  pdfWorkerSrc?: string;
  pdfAssetsUrl?: string;
  /** Signatures offered in the menu of the Signature tool. */
  savedSignatures?: SavedSignature[];
  /**
   * Called by the trash button of a signature. The app takes it off
   * `savedSignatures`: the editor deletes nothing itself.
   */
  onHideSignature?: (id: string) => void;
  /**
   * Receives the pdf.js viewer once its pages are in place, and null when
   * it is destroyed. Saving the annotations rebuilds the viewer: it is
   * called again. The view is set through these properties:
   * - `currentScale`: zoom, as a number (1.5 = 150 %).
   * - `currentScaleValue`: zoom, as "page-width", "page-fit", "auto", "1.5"…
   * - `currentPageNumber`: page shown, from 1 (`pagesCount`, read only:
   *   number of pages).
   * - `pagesRotation`: rotation, in degrees, by steps of 90 only.
   * - `container.scrollTop` / `scrollLeft`: scroll, in pixels.
   */
  onViewerReady?: (viewer: PDFViewer | null) => void;
}

export function PdfEditor({
  src,
  pdfWorkerSrc = DEFAULT_PDF_WORKER_SRC,
  pdfAssetsUrl = DEFAULT_PDF_ASSETS_URL,
  savedSignatures,
  onHideSignature,
  onViewerReady,
}: PdfEditorProps) {
  const pdfEditor = usePdfEditor({
    src,
    pdfWorkerSrc,
    pdfAssetsUrl,
    onViewerReady,
  });

  return (
    <div className="pdf-editor">
      <PdfEditorToolbar
        pdfEditor={pdfEditor}
        savedSignatures={savedSignatures}
        onHideSignature={onHideSignature}
      />

      {/* The container pdf.js scrolls, under the toolbar. */}
      <div ref={pdfEditor.containerRef} className="pdf-editor__viewer">
        <div className="pdfViewer" />
      </div>

      {/*
        Opens when pdf.js asks for a signature (see usePdfEditor.ts).
        Rendered with the Signature tool only, so it starts empty each time.
      */}
      {pdfEditor.editorMode === AnnotationEditorType.SIGNATURE && (
        <SignatureWindow
          editor={pdfEditor.signatureEditor}
          onClose={pdfEditor.closeSignatureWindow}
        />
      )}
    </div>
  );
}
