import type { PDFViewer } from "pdfjs-dist/web/pdf_viewer.mjs";
import { CunninghamProvider } from "../../src/components/provider/Provider";
import { PdfEditor } from "../../src/components/preview/viewers/pdf-editor/PdfEditor";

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
*/
export const TestPdfEditor = ({
  src,
  pdfWorkerSrc,
}: {
  src: string;
  pdfWorkerSrc: string;
}) => (
  <CunninghamProvider>
    <PdfEditor
      src={src}
      pdfWorkerSrc={pdfWorkerSrc}
      onViewerReady={(viewer) => {
        window.pdfViewer = viewer;
      }}
    />
  </CunninghamProvider>
);
