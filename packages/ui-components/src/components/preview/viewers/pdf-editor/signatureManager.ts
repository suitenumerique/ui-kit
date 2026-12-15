import type { SignatureEditor } from "pdfjs-dist/types/src/display/editor/signature";

/*
  pdf.js needs a "signature manager" to add signatures, but pdfjs-dist
  ships none: Mozilla's is part of its own viewer (web/signature_manager.js
  in the pdf.js repository) and needs that viewer's HTML. This one opens
  our window (SignatureWindow.tsx).
*/

/**
 * Object given to PDFViewer, which calls these 4 functions.
 * `openWindow` receives each empty box (editor) pdf.js places on the page.
 */
export function createSignatureManager(
  openWindow: (editor: SignatureEditor) => void,
) {
  return {
    /* "New signature" clicked: pdf.js placed an empty box on the page. */
    getSignature({ editor }: { editor: SignatureEditor }) {
      openWindow(editor);
    },
    /*
      pdf.js crashes without this button (edit the description), but our
      description is set by code: it stays hidden. Its divider is hidden
      in PdfEditor.scss.
    */
    renderEditButton() {
      const button = document.createElement("button");
      button.className = "pdf-editor__signature-description-button";
      button.hidden = true;
      return button;
    },
    /* Firefox fills its menu here: ours is SignatureMenu.tsx. */
    loadSignatures() {},
    /* Nothing to clean up. */
    destroy() {},
  };
}
