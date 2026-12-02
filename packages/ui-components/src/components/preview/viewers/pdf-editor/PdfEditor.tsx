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
import { ArrowUp, ArrowDown, ArrowLeft, ArrowRight, ZoomMinus, ZoomPlus } from ":/icons";
import { IconSize } from ":/components/icon";
  
interface PdfEditorProps {  
  src: string;  
  pdfWorkerSrc?: string;  
  pdfAssetsUrl?: string;  
}  
  
/* Union of all AnnotationEditorType values: -1 | 0 | 3 | 9 | 13 | ...  */
type EditorMode =  
  (typeof AnnotationEditorType)[keyof typeof AnnotationEditorType];  
  
export function PdfEditor({  
  src,  
  pdfWorkerSrc = DEFAULT_PDF_WORKER_SRC,  
  pdfAssetsUrl = DEFAULT_PDF_ASSETS_URL,  
}: PdfEditorProps) {  
  const viewerRef = useRef<PDFViewer | null>(null);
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
  /* Buttons stay disabled until the AnnotationEditorUIManager exists  */
  const [editorReady, setEditorReady] = useState(false);
  
  useEffect(() => {  
    const container = containerRef.current;  
    if (!container) return;  
  
    GlobalWorkerOptions.workerSrc = pdfWorkerSrc;  
  
    const abortController = new AbortController();  
    const eventBus = new EventBus();  
    const pdfViewer = new PDFViewer({  
      container,  
      eventBus,  
      l10n: new GenericL10n(navigator.language),  
      annotationEditorMode: AnnotationEditorType.NONE, // explicit  
      // @ts-expect-error pdf.js reads abortSignal, but PDFViewerOptions omits it  
      abortSignal: abortController.signal,  
    });  
    viewerRef.current = pdfViewer;
    eventBusRef.current = eventBus;
  
    eventBus.on("pagesinit", () => {  
      pdfViewer.currentScaleValue = "page-width";  
    });  
  
    /* The UIManager is created inside setDocument → enable the buttons  */
    eventBus.on("annotationeditoruimanager", () => {  
      setEditorReady(true);  
    });
  
    /* Sync React state with the viewer's actual mode (async on pdf.js side)  */
    eventBus.on("annotationeditormodechanged", (evt: { mode: EditorMode }) => {  
      setEditorMode(evt.mode);  
    });
    
    eventBus.dispatch("switchannotationeditorparams", {  
      source: null,  
      type: AnnotationEditorParamsType.FREETEXT_SIZE,  // ou FREETEXT_COLOR  
      value: 13,                                        // ou "#FF0000"  
    });
  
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
      viewerRef.current = null;
      eventBusRef.current = null;
      pdfDocumentRef.current = null;
      setEditorReady(false);
      // @ts-expect-error pdf.js accepts null to reset the viewer  
      pdfViewer.setDocument(null); // reset view + destroy UIManager  
      abortController.abort();     // disconnect ResizeObserver + watchScroll  
      loadingTask.destroy();       // abort network + terminate the worker  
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
   * In STAMP mode pdf.js ignores clicks on the page: an image is added on
   * this request, which opens the file picker. Browsers only open a file
   * picker during a user gesture, so it must run in the click itself.
   */
  const addAnnotImage = () => {
    eventBusRef.current?.dispatch("switchannotationeditorparams", {
      source: viewerRef.current,
      type: AnnotationEditorParamsType.CREATE,
    });
  };
  /**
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
    { label: "Image (stamp)", mode: AnnotationEditorType.STAMP },  
  ];  
  
  const pdfViewer = viewerRef ? viewerRef.current : null;

  return (  
    <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column" }}>  
      <div style={{ display: "flex", gap: 8, padding: 8 }}>

        {/* UP / DOWN SCROLL */}
        <Button
        variant="secondary"
        size="small"
        onClick={() => {
          if (pdfViewer)
          {
            const actualScroll = pdfViewer.container.scrollTop | 0;
            pdfViewer.container.scrollTop = actualScroll - 100;
          }
        }}>
          Scroll <ArrowUp size={IconSize.SMALL} />
        </Button>
        <Button
          variant="secondary"
          size="small"
          onClick={() => {
            if (pdfViewer)
            {
              const actualScroll = pdfViewer.container.scrollTop | 0;
              pdfViewer.container.scrollTop = actualScroll + 100;
            }
          }}>
            Scroll <ArrowDown size={IconSize.SMALL} />
        </Button>

        {/* LEFT / RIGHT SCROLL : works on zoomed pages or mixed-page-sized PDFs */}
        <Button
        variant="secondary"
        size="small"
        onClick={() => {
          if (pdfViewer)
          {
            const actualScroll = pdfViewer.container.scrollLeft | 0;
            pdfViewer.container.scrollLeft = actualScroll - 100;
          }
        }}>
          Scroll <ArrowLeft size={IconSize.SMALL} />
        </Button>
        <Button
        variant="secondary"
        size="small"
        onClick={() => {
          if (pdfViewer)
          {
            const actualScroll = pdfViewer.container.scrollLeft | 0;
            pdfViewer.container.scrollLeft = actualScroll + 100;
          }
        }}>
          Scroll <ArrowRight size={IconSize.SMALL} />
        </Button>

        {/* LEFT / RIGHT ROTATION : only works by steps of 90 degrees */}
          <Button
        variant="secondary"
        size="small"
        aria-label="Rotation left"
        onClick={() => {
          if (pdfViewer)
          {
            const actualRotation = pdfViewer.pagesRotation | 0;
            pdfViewer.pagesRotation = actualRotation - 90;
          }
        }}>
          Rotation <ArrowLeft size={IconSize.SMALL} />
        </Button>
        <Button
        variant="secondary"
        size="small"
        aria-label="Rotation right"
        onClick={() => {
          if (pdfViewer)
          {
            const actualRotation = pdfViewer.pagesRotation | 0;
            pdfViewer.pagesRotation = actualRotation + 90;
          }
        }}>
          Rotation <ArrowRight size={IconSize.SMALL} />
        </Button>

        {/* ZOOM IN / OUT */}
        <Button
        variant="secondary"
        size="small"
        aria-label="Zoom out"
        onClick={() => {
          if (pdfViewer)
          {
            const actualScale = pdfViewer.currentScale;
            pdfViewer.currentScale = actualScale - 0.5;
          }
        }}>
          <ZoomMinus size={IconSize.SMALL} />
        </Button>
        <Button
        variant="secondary"
        size="small"
        aria-label="Zoom in"
        onClick={() => {
          if (pdfViewer)
          {
            const actualScale = pdfViewer.currentScale;
            pdfViewer.currentScale = actualScale + 0.5;
          }
        }}>
          <ZoomPlus size={IconSize.SMALL} />
        </Button>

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
              defaultValue={10}
              onChange={(e) =>
                setTextParam(AnnotationEditorParamsType.FREETEXT_SIZE, Number(e.target.value))
              }
            >
              {[8, 10, 13, 16, 20, 28].map((size) => (
                <option key={size} value={size}>{size}</option>
              ))}
            </select>
            <input
              type="color"
              aria-label="Text colour"
              defaultValue="#000000"
              onChange={(e) =>
                setTextParam(AnnotationEditorParamsType.FREETEXT_COLOR, e.target.value)
              }
            />
          </div>
        )}
        {/* STAMP annotation helper : button do upload an image */}
        {editorMode === AnnotationEditorType.STAMP && (
          <Button
            variant="secondary"
            color="neutral"
            size="small"
            onClick={addAnnotImage}
          >
            Add image
          </Button>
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