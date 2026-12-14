import { useEffect, useRef, useState } from "react";  
import "../pdf-preview/pdfPolyfills";  
import {  
  getDocument,  
  GlobalWorkerOptions,  
  AnnotationEditorType,
  AnnotationEditorParamsType,
  PDFDocumentProxy,
} from "pdfjs-dist";
import {  
  PDFViewer,  
  EventBus,  
  GenericL10n,
  
} from "pdfjs-dist/web/pdf_viewer.mjs";  
import {  
  DEFAULT_PDF_WORKER_SRC,  
  DEFAULT_PDF_ASSETS_URL,  
} from "../pdf-preview/pdfConsts";  
import "pdfjs-dist/web/pdf_viewer.css";
import { Button } from ":/cunningham";
import { createSignatureManager } from "./signatureManager";
import { SignatureWindow } from "./SignatureWindow";
import type { SignatureEditor } from "pdfjs-dist/types/src/display/editor/signature";

interface PdfEditorProps {
  src: string;
  pdfWorkerSrc?: string;
  pdfAssetsUrl?: string;
  /**
   * Receives the pdf.js viewer once its pages are in place, to set the view
   * from outside (see the properties below), and null when it is destroyed.
   * Saving the annotations rebuilds the viewer: it is called again.
   */
  onViewerReady?: (viewer: PDFViewer | null) => void;
}
  
/* Union of all AnnotationEditorType values: -1 | 0 | 3 | 9 | 13 | ...  */
type EditorMode =  
  (typeof AnnotationEditorType)[keyof typeof AnnotationEditorType];  
  
export function PdfEditor({  
  src,  
  pdfWorkerSrc = DEFAULT_PDF_WORKER_SRC,  
  pdfAssetsUrl = DEFAULT_PDF_ASSETS_URL,
  onViewerReady,
}: PdfEditorProps) {
  const viewerRef = useRef<PDFViewer | null>(null);
  /* Latest onViewerReady, read by the effect below without restarting it. */
  const onViewerReadyRef = useRef(onViewerReady);
  onViewerReadyRef.current = onViewerReady;
  /* PDFViewer properties (setters) that change PDF appearance :
      - Zoom (numerical) : currentScale       number (e.g. 1.5 = 150 %)
      - Zoom (row/preset): currentScaleValue	string ("1.5", "page-width", "page-fit", "auto"…)
      - Page number      : currentPageNumber  number (int, 1-indexed)
      - Number of pages  : pagesCount         number (getter only)
      - Rotation         : pagesRotation      number (degrees)
      - Scroll position  -> PDFViewer's container (<div>)
  */
  const containerRef = useRef<HTMLDivElement>(null);
  /* container's property that changes PDFViewer's scroll :
      - container.scrollTop / scrollLeft (number in pixels)
  */
  const eventBusRef = useRef<EventBus | null>(null);
  const pdfDocumentRef = useRef<PDFDocumentProxy | null>(null);
  /*
    -> getDocument({ url | data }).promise provides a PDFDocumentProxy.
    -> PDFViewer receives it once (setDocument) and keeps it: each time
      a page is redrawn (scroll, zoom, rotation), the viewer asks this
      proxy to render it again.
    -> Only a new PDF (other src, saved bytes) needs a new getDocument():
      e.g. an new PDF with annotations.
  */
  const [savedPdf, setSavedPdf] = useState<{
    src: string;
    data: Uint8Array;
  } | null>(null);
  const savedPdfData = savedPdf?.src === src ? savedPdf.data : null;
  
  /* Initial state: NONE (read-only, no editing tool active)  */
  const [editorMode, setEditorMode] = useState<EditorMode>(  
    AnnotationEditorType.NONE  
  );
  /* Object to handle SIGNATURE annotation, and redraw */
  const [signatureEditor, setSignatureEditor] = useState<SignatureEditor | null>(null);
  /* Buttons stay disabled until the AnnotationEditorUIManager exists  */
  const [editorReady, setEditorReady] = useState(false);
  /*
    Size and colour of the texts, as pdf.js uses them (see the
    "annotationeditorparamschanged" event below). Shown in the toolbar.
  */
  const [textStyle, setTextStyle] = useState({ size: 10, colour: "#000000" });
  
  useEffect(() => {  
    const container = containerRef.current;  
    if (!container) return;  
  
    GlobalWorkerOptions.workerSrc = pdfWorkerSrc;  
  
    const abortController = new AbortController();
    const eventBus = new EventBus();
    /*
      pdf.js's own texts: button titles, descriptions read by screen
      readers (e.g. the signature's description)…
      No translation file is served: pdf.js uses its built-in English.
    */
    const l10n = new GenericL10n(navigator.language);
    const pdfViewer = new PDFViewer({
      container,
      eventBus,
      l10n,
      annotationEditorMode: AnnotationEditorType.NONE, // explicit
      // @ts-expect-error pdf.js reads abortSignal, but PDFViewerOptions omits it
      abortSignal: abortController.signal,
      signatureManager: createSignatureManager((editor) => setSignatureEditor(editor)),
    });
    /*
      PDFViewer only writes these texts in the page when it gets no l10n.
      translate() writes them in the container, and in every element
      pdf.js adds to it later (each new signature, text box…).
    */
    l10n.translate(container);
    viewerRef.current = pdfViewer;
    eventBusRef.current = eventBus;
  
    eventBus.on("pagesinit", () => {
      pdfViewer.currentScaleValue = "page-width";
      onViewerReadyRef.current?.(pdfViewer);
    });
  
    /* The UIManager is created inside setDocument → enable the buttons  */
    eventBus.on("annotationeditoruimanager", () => {  
      setEditorReady(true);  
    });
  
    /* Sync React state with the viewer's actual mode (async on pdf.js side)  */
    eventBus.on("annotationeditormodechanged", (evt: { mode: EditorMode }) => {  
      setEditorMode(evt.mode);  
    });
    
    /*
      pdf.js tells the size and colour it writes with: the defaults at
      start, then those of each text selected or created. The toolbar
      shows them, so it never shows other values than pdf.js uses.
    */
    eventBus.on(
      "annotationeditorparamschanged",
      ({ details }: { details: [number, unknown][] }) => {
        for (const [type, value] of details) {
          if (type === AnnotationEditorParamsType.FREETEXT_SIZE)
            setTextStyle((style) => ({ ...style, size: value as number }));
          if (type === AnnotationEditorParamsType.FREETEXT_COLOR)
            setTextStyle((style) => ({ ...style, colour: value as string }));
        }
      },
    );

    const loadingTask = getDocument({
      /*
        pdf.js ignores `url` as soon as `data` is set (even an empty array).
        It transfers `data` to the worker, so it gets a copy: the state
        must stay usable if the effect runs again.
      */
      ...(savedPdfData ? { data: savedPdfData.slice() } : { url: src }),
      cMapUrl: `${pdfAssetsUrl}cmaps/`,  
      cMapPacked: true,  
      iccUrl: `${pdfAssetsUrl}iccs/`,  
      standardFontDataUrl: `${pdfAssetsUrl}standard_fonts/`,  
      wasmUrl: `${pdfAssetsUrl}wasm/`,  
      enableXfa: true,  
    });  
    let cancelled = false;  
  
    (async () => {  
      try {  
        const pdfDocument = await loadingTask.promise;
        if (!cancelled) {
          pdfDocumentRef.current = pdfDocument;
          pdfViewer.setDocument(pdfDocument);
        }
      } catch (error) {  
        if (!cancelled)  
          console.error("PDF loading error:", error);  
      }  
    })();  
  
    return () => {  
      cancelled = true;
      onViewerReadyRef.current?.(null);
      viewerRef.current = null;
      eventBusRef.current = null;
      pdfDocumentRef.current = null;
      setEditorReady(false);
      // @ts-expect-error pdf.js accepts null to reset the viewer  
      pdfViewer.setDocument(null); // reset view + destroy UIManager  
      abortController.abort();     // disconnect ResizeObserver + watchScroll
      loadingTask.destroy();       // abort network + terminate the worker
      l10n.destroy();              // stop writing texts in the container
    };
  }, [src, pdfWorkerSrc, pdfAssetsUrl, savedPdfData]);

  /** Bake the annotations into the PDF, then reload the viewer with it. */
  const saveAnnotatedPdf = async () => {
    const bytes = await pdfDocumentRef.current?.saveDocument();
    if (bytes) setSavedPdf({ src, data: bytes });
  };
  
  /** Toggle a mode: clicking the active button again returns to NONE. */  
  const toggleMode = (mode: EditorMode) => {  
    const viewer = viewerRef.current;  
    if (!viewer || !editorReady) return;
    
    const next = editorMode === mode ? AnnotationEditorType.NONE : mode;  
    /* The setter expects an object { mode }, not a raw number  */
    viewer.annotationEditorMode = { mode: next };
  };

  /**
   * Opens the signature window: pdf.js creates an empty signature on the
   * page, then calls getSignature(), which opens the window.
   */
  const openSignatureWindow = () => {
    eventBusRef.current?.dispatch("switchannotationeditorparams", {
      source: viewerRef.current,
      type: AnnotationEditorParamsType.CREATE,
    });
  };
  /*
   * In FREETEXT mode, activate text color and size modification.
   */
  const setTextParam = (
    type:
      | typeof AnnotationEditorParamsType.FREETEXT_SIZE
      | typeof AnnotationEditorParamsType.FREETEXT_COLOR,
    value: number | string,
  ) => {
    eventBusRef.current?.dispatch("switchannotationeditorparams", {
      source: viewerRef.current,
      type,
      value,
    });
  };
  
  const buttons: { label: string; mode: EditorMode }[] = [  
    { label: "Text", mode: AnnotationEditorType.FREETEXT },  
    { label: "Signature", mode: AnnotationEditorType.SIGNATURE },  
  ];  
  
  return (  
    <div
      className="pdf-editor"
      style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column" }}
    >
      <div style={{ display: "flex", gap: 8, padding: 8 }}>
        {/* ANNOTATION BUTTONS */}
        {buttons.map(({ label, mode }) => (  
          <Button
            key={mode}
            /*
              Cunningham's `active` prop has no style: the variant shows
              which tool is on, aria-pressed tells assistive technologies
            */
            variant={editorMode === mode ? "primary" : "tertiary"}
            color="neutral"
            size="small"
            disabled={!editorReady}
            aria-pressed={editorMode === mode}
            onClick={() => toggleMode(mode)}
          >
            {label}
          </Button>
        ))}
        {/* FREETEXT annotation helper : set text color and size */}
        {editorMode === AnnotationEditorType.FREETEXT && (
          <div>
            <select
              aria-label="Font size"
              value={textStyle.size}
              onChange={(e) => {
                const size = Number(e.target.value);
                setTextStyle((style) => ({ ...style, size }));
                setTextParam(AnnotationEditorParamsType.FREETEXT_SIZE, size);
              }}
            >
              {/* A text read from a saved PDF can have a size off the list. */}
              {[...new Set([8, 10, 13, 16, 20, 28, textStyle.size])]
                .sort((a, b) => a - b)
                .map((size) => (
                  <option key={size} value={size}>{size}</option>
                ))}
            </select>
            <input
              type="color"
              aria-label="Text colour"
              value={textStyle.colour}
              onChange={(e) => {
                const colour = e.target.value;
                setTextStyle((style) => ({ ...style, colour }));
                setTextParam(AnnotationEditorParamsType.FREETEXT_COLOR, colour);
              }}
            />
          </div>
        )}
        {/* SIGNATURE annotation helper : button do upload an image */}
        
        {editorMode === AnnotationEditorType.SIGNATURE && (
          <div>
            <Button
              variant="secondary"
              color="neutral"
              size="small"
              onClick={openSignatureWindow}
            >
              New signature
            </Button>
            <SignatureWindow editor={signatureEditor} onClose={() => setSignatureEditor(null)} />
          </div>
        )}
        
        <Button
          variant="secondary"
          color="neutral"
          size="small"
          disabled={!editorReady}
          onClick={saveAnnotatedPdf}
        >
          Save Annotated PDF
        </Button>
      </div>
  
      {/* 
        pdf.js requires an absolutely positioned container: this relative
        wrapper takes the space left by the toolbar, the container fills it
      */}
      <div style={{ position: "relative", flex: 1 }}>
        <div
          ref={containerRef}
          style={{ position: "absolute", inset: 0, overflow: "auto" }}
        >
          <div className="pdfViewer" />
        </div>
      </div>
    </div>  
  );  
}