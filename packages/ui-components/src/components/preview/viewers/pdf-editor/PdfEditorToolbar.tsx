import { AnnotationEditorType } from "pdfjs-dist";
import { Button } from ":/cunningham";
import type { EditorMode, PdfEditorControls } from "./usePdfEditor";

/* Editing tools: one button each, the active one shown pressed. */
const TOOLS: { label: string; mode: EditorMode }[] = [
  { label: "Text", mode: AnnotationEditorType.FREETEXT },
  { label: "Signature", mode: AnnotationEditorType.SIGNATURE },
];

/* Text sizes offered, in PDF points. */
const TEXT_SIZES = [8, 10, 13, 16, 20, 28];

/**
 * Toolbar of the PDF editor: the tools, the options of the active tool,
 * and the save button.
 */
export function PdfEditorToolbar({
  pdfEditor,
}: {
  pdfEditor: PdfEditorControls;
}) {
  const { editorReady, editorMode, textStyle } = pdfEditor;

  // A text read from a saved PDF can have a size off the list.
  const textSizes = [...new Set([...TEXT_SIZES, textStyle.size])].sort(
    (a, b) => a - b,
  );

  return (
    <div style={{ display: "flex", gap: 8, padding: 8 }}>
      {TOOLS.map(({ label, mode }) => (
        <Button
          key={mode}
          /*
            Cunningham's `active` prop has no style: the variant shows
            which tool is on, aria-pressed tells assistive technologies.
          */
          variant={editorMode === mode ? "primary" : "tertiary"}
          color="neutral"
          size="small"
          disabled={!editorReady}
          aria-pressed={editorMode === mode}
          onClick={() => pdfEditor.toggleMode(mode)}
        >
          {label}
        </Button>
      ))}

      {editorMode === AnnotationEditorType.FREETEXT && (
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

      {editorMode === AnnotationEditorType.SIGNATURE && (
        <Button
          variant="secondary"
          color="neutral"
          size="small"
          onClick={pdfEditor.openSignatureWindow}
        >
          New signature
        </Button>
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
