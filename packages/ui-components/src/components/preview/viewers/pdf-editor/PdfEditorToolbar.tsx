import { useState } from "react";
import { AnnotationEditorType } from "pdfjs-dist";
import { Button } from ":/cunningham";
import { IconSize } from ":/components/icon";
import { FormatText, Signature } from ":/icons";
import type { SavedSignature } from "../../types";
import { SignatureMenu } from "./SignatureMenu";
import type { EditorMode, PdfEditorControls } from "./usePdfEditor";

const { FREETEXT, SIGNATURE } = AnnotationEditorType;

/**
 * Toolbar of the PDF editor, floating over the pages: the tools in the
 * middle, "Done" on the right, which saves the annotations. The options of
 * an annotation are under it, on the page (see annotationBoxes.ts).
 */
export function PdfEditorToolbar({
  pdfEditor,
  savedSignatures = [],
  onHideSignature,
}: {
  pdfEditor: PdfEditorControls;
  savedSignatures?: SavedSignature[];
  onHideSignature?: (id: string) => void;
}) {
  const { editorReady, editorMode } = pdfEditor;
  const [signatureMenuOpen, setSignatureMenuOpen] = useState(false);
  /* pdf.js turns the tool on asynchronously: the menu waits for it. */
  const signatureMenuShown = signatureMenuOpen && editorMode === SIGNATURE;

  /*
    Look of a tool's button. Cunningham's `active` prop has no style: the
    variant shows which tool is on, aria-pressed tells assistive
    technologies.
  */
  const toolButton = (mode: EditorMode) =>
    ({
      variant: editorMode === mode ? "secondary" : "tertiary",
      color: "brand",
      size: "small",
      disabled: !editorReady,
      "aria-pressed": editorMode === mode,
    }) as const;

  /* Signature opens its menu every time, turning the tool on if needed. */
  const openSignatureMenu = () => {
    if (editorMode !== SIGNATURE) pdfEditor.toggleMode(SIGNATURE);
    setSignatureMenuOpen(true);
  };

  return (
    <div className="pdf-editor__toolbar">
      <div className="pdf-editor__tools">
        <Button
          {...toolButton(FREETEXT)}
          icon={<FormatText size={IconSize.SMALL} aria-hidden />}
          onClick={() => pdfEditor.toggleMode(FREETEXT)}
        >
          Text
        </Button>

        <div className="pdf-editor__tools-separator" />

        <SignatureMenu
          isOpen={signatureMenuShown}
          onOpenChange={setSignatureMenuOpen}
          signatures={savedSignatures}
          onSelect={pdfEditor.addSavedSignature}
          onHide={onHideSignature}
          onNew={pdfEditor.openSignatureWindow}
        >
          <Button
            {...toolButton(SIGNATURE)}
            icon={<Signature size={IconSize.SMALL} aria-hidden />}
            aria-haspopup="dialog"
            aria-expanded={signatureMenuShown}
            onClick={openSignatureMenu}
          >
            Signature
          </Button>
        </SignatureMenu>
      </div>

      <Button
        className="pdf-editor__done"
        disabled={!editorReady}
        onClick={pdfEditor.saveAnnotatedPdf}
      >
        Done
      </Button>
    </div>
  );
}
