import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useDocumentContext } from "react-pdf";
import {
  AnnotationEditorType,
  AnnotationEditorParamsType,
  type AnnotationEditorUIManager,
  type PDFDocumentProxy,
} from "pdfjs-dist";
import {
  PDFViewer,
  EventBus,
  GenericL10n,
} from "pdfjs-dist/web/pdf_viewer.mjs";
import type { SignatureEditor } from "pdfjs-dist/types/src/display/editor/signature";
import type { SavedSignature } from "../../types";
import type { PdfViewerProps } from "../pdf-preview/pdfViewerTypes";
import { usePdfPageWidth } from "../pdf-preview/usePdfPageWidth";
import { watchAnnotationBoxes } from "./annotationBoxes";
import {
  arePagesDrawn,
  findMiddlePage,
  goToPosition,
  readPosition,
  scrollToPage,
} from "./editorPosition";
import { createSignatureManager } from "./signatureManager";
import { readSignature } from "./signatureData";

/*
  The pdf.js side of the PDF editor: creates the viewer, gives it the PDF
  and the view asked for by the preview (zoom, place), copies what pdf.js
  tells into React state, and gives the actions of the toolbar.
  PdfEditor.tsx only lays out the result.
*/

/* Values of AnnotationEditorType: NONE (0), FREETEXT (3), SIGNATURE (101)… */
export type EditorMode =
  (typeof AnnotationEditorType)[keyof typeof AnnotationEditorType];

interface UsePdfEditorOptions extends Omit<PdfViewerProps, "onClick"> {
  onClose: (bytes: Uint8Array | null) => void;
  onViewerReady?: (viewer: PDFViewer | null) => void;
}

/**
 * Takes the annotations not saved out of the PDF's memory. The PDF is also
 * the preview's, and outlives the editor: left there, they would be written
 * by the next save without being shown.
 */
const dropUnsavedAnnotations = ({ annotationStorage }: PDFDocumentProxy) => {
  for (const [key] of [...annotationStorage])
    if (key.startsWith("pdfjs_internal_editor_")) annotationStorage.remove(key);
  annotationStorage.resetModifiedIds();
};

export function usePdfEditor(options: UsePdfEditorOptions) {
  const { zoom, onClose } = options;
  /*
    The PDF loaded by the <Document> of the preview: the editor downloads
    nothing, and uses the same worker and the same assets as the viewer.
    The links to another page of the PDF go through it too.
  */
  const documentContext = useDocumentContext();
  const pdf = documentContext?.pdf || null;
  const linkService = documentContext?.linkService;
  const pageWidth = usePdfPageWidth();

  /* The element pdf.js draws the pages in. */
  const containerRef = useRef<HTMLDivElement>(null);
  const viewerRef = useRef<PDFViewer | null>(null);
  const eventBusRef = useRef<EventBus | null>(null);

  /* Where the user is in the document. */
  const positionRef = useRef(options.initialPosition);
  /* pdf.js scrolls by itself when the scale changes: not the user. */
  const isSettingViewRef = useRef(false);

  /* Latest values, read by the effects without restarting them. */
  const latestRef = useRef({ ...options, pageWidth });
  latestRef.current = { ...options, pageWidth };

  /* The tool buttons stay disabled until pdf.js can edit the PDF. */
  const [editorReady, setEditorReady] = useState(false);
  /* Tool on in pdf.js. NONE: the PDF is only shown. */
  const [editorMode, setEditorMode] = useState<EditorMode>(
    AnnotationEditorType.NONE,
  );
  /* Empty box waiting for a signature. null: signature window closed. */
  const [signatureEditor, setSignatureEditor] =
    useState<SignatureEditor | null>(null);

  /* Gives the pages the size they have in PdfPageViewer, at the same place. */
  const setView = (viewer: PDFViewer) => {
    const { zoom, pageWidth } = latestRef.current;
    const { width, scale } = viewer.getPageView(0);
    isSettingViewRef.current = true;
    viewer.currentScale = (pageWidth * zoom) / (width / scale);
    goToPosition(viewer, positionRef.current);
    isSettingViewRef.current = false;
    viewer.update();
  };

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !pdf) return;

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
      linkService,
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

    // 2. What pdf.js tells, copied into React state or told to the preview.
    eventBus.on(
      "updateviewarea",
      ({ location }: { location: { pageNumber: number } }) => {
        if (isSettingViewRef.current) return;
        const position = readPosition(viewer, location.pageNumber);
        positionRef.current = position;
        latestRef.current.onPositionChange(position);
        latestRef.current.onCurrentPageChange(
          findMiddlePage(viewer, location.pageNumber),
        );
      },
    );
    eventBus.on("pagerendered", () => {
      if (arePagesDrawn(viewer, positionRef.current.page))
        latestRef.current.onPagesDrawn();
    });
    /* Created in setDocument(): pdf.js can now edit the PDF. */
    eventBus.on(
      "annotationeditoruimanager",
      ({ uiManager }: { uiManager: AnnotationEditorUIManager }) => {
        watchAnnotationBoxes(container, uiManager, abortController.signal);
        setEditorReady(true);
      },
    );
    /* pdf.js switches tools asynchronously: follow its actual tool. */
    eventBus.on("annotationeditormodechanged", (event: { mode: EditorMode }) =>
      setEditorMode(event.mode),
    );

    // 3. The PDF, shown at the zoom and place of the preview.
    let cancelled = false;
    const showPdf = async () => {
      /*
        pdf.js gives all the pages the size of the first one, then corrects
        them one by one: the pages above our place need theirs from the start.
      */
      const pagesAbove = await Promise.all(
        Array.from({ length: positionRef.current.page - 1 }, (_, i) =>
          pdf.getPage(i + 2),
        ),
      );
      if (cancelled) return;
      /* The pages are laid out, and not drawn yet. */
      eventBus.on("pagesinit", () => {
        pagesAbove.forEach((page, i) =>
          viewer.getPageView(i + 1).setPdfPage(page),
        );
        setView(viewer);
        latestRef.current.onViewerReady?.(viewer);
      });
      viewer.setDocument(pdf);
    };
    showPdf().catch((error) => {
      if (!cancelled) console.error("PDF loading error:", error);
    });

    return () => {
      cancelled = true;
      latestRef.current.onViewerReady?.(null);
      viewerRef.current = null;
      eventBusRef.current = null;
      setEditorReady(false);
      // @ts-expect-error pdf.js accepts null to reset the viewer
      viewer.setDocument(null); // reset the view, destroy the editing tools
      dropUnsavedAnnotations(pdf);
      abortController.abort(); // stop watching resizes and scrolls
      l10n.destroy(); // stop writing texts in the container
    };
  }, [pdf, linkService]);

  /* Before the new viewer replaces this one: its canvases are still there. */
  useLayoutEffect(() => () => latestRef.current.onLeave(), []);

  /* Zoom buttons, or window resized (a phone being turned, for instance). */
  useEffect(() => {
    const viewer = viewerRef.current;
    if (viewer?.pagesCount) setView(viewer);
  }, [zoom, pageWidth]);

  /* Asks pdf.js for a signature's box, on the page in view. */
  const createBox = (value?: object) =>
    eventBusRef.current?.dispatch("switchannotationeditorparams", {
      source: viewerRef.current,
      type: AnnotationEditorParamsType.CREATE,
      value,
    });

  /** Turns `mode` on, or off if it is already on. */
  const toggleMode = (mode: EditorMode) => {
    const viewer = viewerRef.current;
    if (!viewer || !editorReady) return;
    const next = editorMode === mode ? AnnotationEditorType.NONE : mode;
    viewer.annotationEditorMode = { mode: next }; // an object, not a number
  };

  /**
   * pdf.js places an empty box on the page in view, then calls the
   * signature manager's getSignature(), which opens the window.
   */
  const openSignatureWindow = () => createBox();

  const closeSignatureWindow = () => setSignatureEditor(null);

  /**
   * Places a saved signature on the page in view. Given its drawing, pdf.js
   * fills the box itself: the signature window does not open.
   */
  const addSavedSignature = ({ src }: SavedSignature) =>
    readSignature(src)
      .then((signatureData) => createBox({ signatureData }))
      .catch((error) => console.error("Signature loading error:", error));

  /** Writes the annotations into a new PDF, given to the preview. */
  const saveAnnotatedPdf = async () => {
    if (!pdf) return;
    const isUnchanged = pdf.annotationStorage.size === 0;
    onClose(isUnchanged ? null : await pdf.saveDocument());
  };

  /** Leaves the editor, which drops the annotations (see the effect above). */
  const cancel = () => onClose(null);

  return {
    containerRef,
    scrollToPage: (page: number) => {
      if (viewerRef.current) scrollToPage(viewerRef.current, page);
    },
    editorReady,
    editorMode,
    signatureEditor,
    toggleMode,
    openSignatureWindow,
    closeSignatureWindow,
    addSavedSignature,
    saveAnnotatedPdf,
    cancel,
  };
}

/** Everything the toolbar needs: state and actions of the editor. */
export type PdfEditorControls = ReturnType<typeof usePdfEditor>;
