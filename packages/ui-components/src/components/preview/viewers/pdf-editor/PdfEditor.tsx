import { useImperativeHandle, type CSSProperties, type Ref } from "react";
import { AnnotationEditorType } from "pdfjs-dist";
import type { PDFViewer } from "pdfjs-dist/web/pdf_viewer.mjs";
import "pdfjs-dist/web/pdf_viewer.css";
import type { SavedSignature } from "../../types";
import type {
  PdfViewerHandle,
  PdfViewerProps,
} from "../pdf-preview/pdfViewerTypes";
import { usePdfEditor } from "./usePdfEditor";
import { PdfEditorToolbar } from "./PdfEditorToolbar";
import { SignatureWindow } from "./SignatureWindow";

/*
  PDF editor built on pdf.js: adds texts and signatures to a PDF, then
  saves them into a new PDF. It takes the place of PdfPageViewer in
  PdfPreview: same props, same ref, and same PDF, the one loaded by the
  <Document> around them.
  - usePdfEditor.ts: the pdf.js side (viewer, state, actions).
  - editorPosition.ts: where the user is in the document.
  - PdfEditorToolbar.tsx: the tools, "Cancel" and "Done", over the pages.
  - annotationBoxes.ts: the size buttons under a text, the saved annotations.
  - SignatureMenu.tsx: the saved signatures, and "New signature".
  - SignatureWindow.tsx, signatureManager.ts: a new signature, from a photo.
  - signatureData.ts: turns a saved signature into what pdf.js places.
  - PdfEditor.scss: the styles.
*/

interface PdfEditorProps extends PdfViewerProps {
  /**
   * "Done" or "Cancel" is clicked. Receives the PDF with its annotations, or
   * null when there is nothing to save.
   */
  onClose: (bytes: Uint8Array | null) => void;
  /** Signatures offered in the menu of the Signature tool. */
  savedSignatures?: SavedSignature[];
  /**
   * Called by the trash button of a signature. The app takes it off
   * `savedSignatures`: the editor deletes nothing itself.
   */
  onHideSignature?: (id: string) => void;
  /**
   * For the tests. Receives the pdf.js viewer once its pages are in place,
   * and null when it is destroyed.
   */
  onViewerReady?: (viewer: PDFViewer | null) => void;
}

export function PdfEditor({
  savedSignatures,
  onHideSignature,
  onClick,
  ref,
  ...viewProps
}: PdfEditorProps & { ref?: Ref<PdfViewerHandle> }) {
  const pdfEditor = usePdfEditor(viewProps);
  const { scrollToPage } = pdfEditor;

  useImperativeHandle(ref, () => ({ scrollToPage }));

  return (
    <div
      className="pdf-preview__container pdf-editor"
      /* The space between the pages follows the zoom (see PdfEditor.scss). */
      style={{ "--pdf-editor-zoom": viewProps.zoom } as CSSProperties}
    >
      <PdfEditorToolbar
        pdfEditor={pdfEditor}
        savedSignatures={savedSignatures}
        onHideSignature={onHideSignature}
      />

      {/* The container pdf.js scrolls, under the toolbar. */}
      <div
        ref={pdfEditor.containerRef}
        className="pdf-editor__viewer"
        onClick={onClick}
      >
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
