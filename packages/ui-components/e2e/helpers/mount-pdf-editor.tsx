import { useState } from "react";
import type { PDFViewer } from "pdfjs-dist/web/pdf_viewer.mjs";
import { CunninghamProvider } from "../../src/components/provider/Provider";
import { PdfEditor } from "../../src/components/preview/viewers/pdf-editor/PdfEditor";
import type { SavedSignature } from "../../src/components/preview/types";

declare global {
  interface Window {
    /* Viewer of the mounted PdfEditor. null: none ready yet. */
    pdfViewer: PDFViewer | null;
  }
}

/*
  Playwright CT only sends data from the test to the browser: the viewer
  cannot be handed back to the test. This wrapper runs in the browser and
  puts it in window.pdfViewer, where page.evaluate() can set the view.
  CunninghamProvider: the signature window needs it (Modal, FileUploader).
  As an app would, it takes the hidden signatures off the list.
*/
export const TestPdfEditor = ({
  src,
  pdfWorkerSrc,
  savedSignatures = [],
  canHideSignatures = true,
}: {
  src: string;
  pdfWorkerSrc: string;
  savedSignatures?: SavedSignature[];
  /* false: the app gives no onHideSignature. */
  canHideSignatures?: boolean;
}) => {
  const [signatures, setSignatures] = useState(savedSignatures);
  return (
    <CunninghamProvider>
      <PdfEditor
        src={src}
        pdfWorkerSrc={pdfWorkerSrc}
        savedSignatures={signatures}
        onHideSignature={
          canHideSignatures
            ? (id) => setSignatures((list) => list.filter((s) => s.id !== id))
            : undefined
        }
        onViewerReady={(viewer) => {
          window.pdfViewer = viewer;
        }}
      />
    </CunninghamProvider>
  );
};
