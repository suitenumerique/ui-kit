import { useState } from "react";
import { AnnotationEditorType } from "pdfjs-dist";
import { Button } from ":/cunningham";
import type { SavedSignature } from "../../types";
import { SignatureMenu } from "./SignatureMenu";
import type { EditorMode, PdfEditorControls } from "./usePdfEditor";

const { FREETEXT, SIGNATURE } = AnnotationEditorType;

/* Text sizes offered, in PDF points. */
const TEXT_SIZES = [8, 10, 13, 16, 20, 28];

/**
 * Toolbar of the PDF editor: the tools, the options of the active tool,
 * and the save button.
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
  const { editorReady, editorMode, textStyle } = pdfEditor;
  const [signatureMenuOpen, setSignatureMenuOpen] = useState(false);
  /* pdf.js turns the tool on asynchronously: the menu waits for it. */
  const signatureMenuShown = signatureMenuOpen && editorMode === SIGNATURE;

  // A text read from a saved PDF can have a size off the list.
  const textSizes = [...new Set([...TEXT_SIZES, textStyle.size])].sort(
    (a, b) => a - b,
  );

  /*
    Look of a tool's button. Cunningham's `active` prop has no style: the
    variant shows which tool is on, aria-pressed tells assistive
    technologies.
  */
  const toolButton = (mode: EditorMode) =>
    ({
      variant: editorMode === mode ? "primary" : "tertiary",
      color: "neutral",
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
    <div style={{ display: "flex", gap: 8, padding: 8 }}>
      <Button
        {...toolButton(FREETEXT)}
        onClick={() => pdfEditor.toggleMode(FREETEXT)}
      >
        Text
      </Button>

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
          aria-haspopup="dialog"
          aria-expanded={signatureMenuShown}
          onClick={openSignatureMenu}
        >
          Signature
        </Button>
      </SignatureMenu>

      {editorMode === FREETEXT && (
        <div>
          <select
            aria-label="Font size"
            value={textStyle.size}
            onChange={(e) => pdfEditor.setTextSize(Number(e.target.value))}
          >
            {textSizes.map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
          <input
            type="color"
            aria-label="Text colour"
            value={textStyle.colour}
            onChange={(e) => pdfEditor.setTextColour(e.target.value)}
          />
        </div>
      )}

      <Button
        variant="secondary"
        color="neutral"
        size="small"
        disabled={!editorReady}
        onClick={pdfEditor.saveAnnotatedPdf}
      >
        Save Annotated PDF
      </Button>
    </div>
  );
}
