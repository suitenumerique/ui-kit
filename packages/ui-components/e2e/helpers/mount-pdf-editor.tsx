import { useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { PDFViewer } from "pdfjs-dist/web/pdf_viewer.mjs";
import { CunninghamProvider } from "../../src/components/provider/Provider";
import { PdfPreview } from "../../src/components/preview/viewers/pdf-preview/PdfPreview";
import type { SavedSignature } from "../../src/components/preview/types";

declare global {
  interface Window {
    /* pdf.js viewer of the mounted editor. null: none ready yet. */
    pdfViewer: PDFViewer | null;
  }
}

/*
  PdfEditor where it lives: in PdfPreview, which loads the PDF. "Done" does
  not leave the edition mode, unlike in FilePreview: the tests see the saved
  annotations in the editor.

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
  const [queryClient] = useState(() => new QueryClient());
  return (
    <QueryClientProvider client={queryClient}>
      <CunninghamProvider>
        <div style={{ position: "fixed", inset: 0 }}>
          <PdfPreview
            editionMode
            src={src}
            pdfWorkerSrc={pdfWorkerSrc}
            savedSignatures={signatures}
            onHideSignature={
              canHideSignatures
                ? (id) =>
                    setSignatures((list) => list.filter((s) => s.id !== id))
                : undefined
            }
            onEditorViewerReady={(viewer) => {
              window.pdfViewer = viewer;
            }}
          />
        </div>
      </CunninghamProvider>
    </QueryClientProvider>
  );
};
