import { useEffect, useRef, useState } from "react";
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
import type { SignatureEditor } from "pdfjs-dist/types/src/display/editor/signature";
import type { SavedSignature } from "../../types";
import { createSignatureManager } from "./signatureManager";
import { readSignature } from "./signatureData";

/*
  The pdf.js side of the PDF editor: creates the viewer, loads the PDF,
  copies what pdf.js tells into React state, and gives the actions of the
  toolbar. PdfEditor.tsx only lays out the result.
*/

/* Values of AnnotationEditorType: NONE (0), FREETEXT (3), SIGNATURE (101)… */
export type EditorMode =
  (typeof AnnotationEditorType)[keyof typeof AnnotationEditorType];

/** Size (in PDF points) and colour (#rrggbb) of the texts. */
export type TextStyle = { size: number; colour: string };

interface UsePdfEditorOptions {
  src: string;
  pdfWorkerSrc: string;
  pdfAssetsUrl: string;
  onViewerReady?: (viewer: PDFViewer | null) => void;
}

/**
 * Starts loading a PDF: from its URL, or from its bytes (a saved PDF).
 * `pdfAssetsUrl`: base URL of the fonts, cmaps… pdf.js may need.
 */
const loadPdf = (source: string | Uint8Array, pdfAssetsUrl: string) =>
  getDocument({
    /*
      pdf.js ignores `url` as soon as `data` is set (even empty). It
      transfers `data` to the worker: it gets a copy, so the saved bytes
      stay usable if the PDF is loaded again.
    */
    ...(typeof source === "string"
      ? { url: source }
      : { data: source.slice() }),
    cMapUrl: `${pdfAssetsUrl}cmaps/`,
    cMapPacked: true,
    iccUrl: `${pdfAssetsUrl}iccs/`,
    standardFontDataUrl: `${pdfAssetsUrl}standard_fonts/`,
    wasmUrl: `${pdfAssetsUrl}wasm/`,
    enableXfa: true,
  });

export function usePdfEditor({
  src,
  pdfWorkerSrc,
  pdfAssetsUrl,
  onViewerReady,
}: UsePdfEditorOptions) {
  /* The element pdf.js draws the pages in. */
  const containerRef = useRef<HTMLDivElement>(null);
  const viewerRef = useRef<PDFViewer | null>(null);
  const eventBusRef = useRef<EventBus | null>(null);
  /*
    The loaded PDF. The viewer keeps it and asks it to draw each page again
    (scroll, zoom, rotation). Saving the annotations also goes through it.
  */
  const pdfDocumentRef = useRef<PDFDocumentProxy | null>(null);
  /* Latest onViewerReady, read by the effect without restarting it. */
  const onViewerReadyRef = useRef(onViewerReady);
  onViewerReadyRef.current = onViewerReady;

  /* The saved PDF, shown in place of `src` until another `src` comes. */
  const [savedPdf, setSavedPdf] = useState<{
    src: string;
    data: Uint8Array;
  } | null>(null);
  const savedPdfData = savedPdf?.src === src ? savedPdf.data : null;

  /* The tool buttons stay disabled until pdf.js can edit the PDF. */
  const [editorReady, setEditorReady] = useState(false);
  /* Tool on in pdf.js. NONE: the PDF is only shown. */
  const [editorMode, setEditorMode] = useState<EditorMode>(
    AnnotationEditorType.NONE,
  );
  /* Size and colour pdf.js writes the texts with. */
  const [textStyle, setTextStyle] = useState<TextStyle>({
    size: 10,
    colour: "#000000",
  });
  /* Empty box waiting for a signature. null: signature window closed. */
  const [signatureEditor, setSignatureEditor] =
    useState<SignatureEditor | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    GlobalWorkerOptions.workerSrc = pdfWorkerSrc;

    // 1. The viewer, which draws the pages in the container.
    const abortController = new AbortController();
    const eventBus = new EventBus();
    /*
      pdf.js's own texts: button titles, descriptions read by screen
      readers (e.g. the signature's)… No translation file is served:
      pdf.js uses its built-in English.
    */
    const l10n = new GenericL10n(navigator.language);
    const viewer = new PDFViewer({
      container,
      eventBus,
      l10n,
      annotationEditorMode: AnnotationEditorType.NONE,
      // @ts-expect-error pdf.js reads abortSignal, but PDFViewerOptions omits it
      abortSignal: abortController.signal,
      signatureManager: createSignatureManager((editor) =>
        setSignatureEditor(editor),
      ),
    });
    /*
      PDFViewer only writes l10n's texts in the page when it gets no l10n:
      translate() writes them in the container, and in every element
      pdf.js adds to it later (each new text box, signature…).
    */
    l10n.translate(container);
    viewerRef.current = viewer;
    eventBusRef.current = eventBus;

    // 2. What pdf.js tells, copied into React state.
    eventBus.on("pagesinit", () => {
      viewer.currentScaleValue = "page-width";
      onViewerReadyRef.current?.(viewer);
    });
    /* Created in setDocument(): pdf.js can now edit the PDF. */
    eventBus.on("annotationeditoruimanager", () => setEditorReady(true));
    /* pdf.js switches tools asynchronously: follow its actual tool. */
    eventBus.on("annotationeditormodechanged", (event: { mode: EditorMode }) =>
      setEditorMode(event.mode),
    );
    /*
      Size and colour pdf.js writes with: the defaults at start, then
      those of each text selected or created. The toolbar shows them.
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

    // 3. The PDF: the saved one if any, the original otherwise.
    const loadingTask = loadPdf(savedPdfData ?? src, pdfAssetsUrl);
    let cancelled = false;
    loadingTask.promise
      .then((pdfDocument) => {
        if (cancelled) return;
        pdfDocumentRef.current = pdfDocument;
        viewer.setDocument(pdfDocument);
      })
      .catch((error) => {
        if (!cancelled) console.error("PDF loading error:", error);
      });

    return () => {
      cancelled = true;
      onViewerReadyRef.current?.(null);
      viewerRef.current = null;
      eventBusRef.current = null;
      pdfDocumentRef.current = null;
      setEditorReady(false);
      // @ts-expect-error pdf.js accepts null to reset the viewer
      viewer.setDocument(null); // reset the view, destroy the editing tools
      abortController.abort(); // stop watching resizes and scrolls
      loadingTask.destroy(); // abort the download, stop the worker
      l10n.destroy(); // stop writing texts in the container
    };
  }, [src, pdfWorkerSrc, pdfAssetsUrl, savedPdfData]);

  /* Sends a parameter to pdf.js: create a box, or set a text's size or colour. */
  const sendParam = (type: number, value?: number | string | object) =>
    eventBusRef.current?.dispatch("switchannotationeditorparams", {
      source: viewerRef.current,
      type,
      value,
    });

  /** Turns `mode` on, or off if it is already on. */
  const toggleMode = (mode: EditorMode) => {
    const viewer = viewerRef.current;
    if (!viewer || !editorReady) return;
    const next = editorMode === mode ? AnnotationEditorType.NONE : mode;
    viewer.annotationEditorMode = { mode: next }; // an object, not a number
  };

  /** Size of the selected texts, and of the next ones. */
  const setTextSize = (size: number) => {
    setTextStyle((style) => ({ ...style, size }));
    sendParam(AnnotationEditorParamsType.FREETEXT_SIZE, size);
  };

  /** Colour of the selected texts, and of the next ones. */
  const setTextColour = (colour: string) => {
    setTextStyle((style) => ({ ...style, colour }));
    sendParam(AnnotationEditorParamsType.FREETEXT_COLOR, colour);
  };

  /**
   * pdf.js places an empty box on the page in view, then calls the
   * signature manager's getSignature(), which opens the window.
   */
  const openSignatureWindow = () =>
    sendParam(AnnotationEditorParamsType.CREATE);

  const closeSignatureWindow = () => setSignatureEditor(null);

  /**
   * Places a saved signature on the page in view. Given its drawing, pdf.js
   * fills the box itself: the signature window does not open.
   */
  const addSavedSignature = ({ src }: SavedSignature) =>
    readSignature(src)
      .then((signatureData) =>
        sendParam(AnnotationEditorParamsType.CREATE, { signatureData }),
      )
      .catch((error) => console.error("Signature loading error:", error));

  /** Writes the annotations into a new PDF, then shows it in their place. */
  const saveAnnotatedPdf = async () => {
    const bytes = await pdfDocumentRef.current?.saveDocument();
    if (bytes) setSavedPdf({ src, data: bytes });
  };

  return {
    containerRef,
    editorReady,
    editorMode,
    textStyle,
    signatureEditor,
    toggleMode,
    setTextSize,
    setTextColour,
    openSignatureWindow,
    closeSignatureWindow,
    addSavedSignature,
    saveAnnotatedPdf,
  };
}

/** Everything the toolbar needs: state and actions of the editor. */
export type PdfEditorControls = ReturnType<typeof usePdfEditor>;
