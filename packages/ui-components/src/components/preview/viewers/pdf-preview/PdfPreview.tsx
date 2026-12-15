import "./pdfPolyfills";
import {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useQuery } from "@tanstack/react-query";
import { Document, pdfjs } from "react-pdf";
import type { PDFDocumentProxy } from "pdfjs-dist";
import type { PDFViewer } from "pdfjs-dist/web/pdf_viewer.mjs";

import { Error as ErrorIcon } from ":/icons";
import { useCustomTranslations } from ":/hooks/useCustomTranslations";

import type { SavedSignature } from "../../types";
import { usePdfNavigation } from "./usePdfNavigation";
import { PdfThumbnailSidebar } from "./PdfThumbnailSidebar";
import { PdfControls } from "./PdfControls";
import { PdfPageViewer } from "./PdfPageViewer";
import {
  START_POSITION,
  type PdfViewerHandle,
  type PdfViewerProps,
  type PdfViewPosition,
} from "./pdfViewerTypes";
import { useRedirectDisclaimer } from "./useRedirectDisclaimer";
import { OutdatedBrowserPreview } from "./OutdatedBrowserPreview";
import { getPdfOptions } from "./pdfOptions";
import { createPreviousPages } from "./previousPages";
import { usePdfPageDimensions } from "./usePdfPageDimensions";
import { lazyPdf } from "./lazyPdf";
import {
  DEFAULT_PDF_ASSETS_URL,
  DEFAULT_PDF_WORKER_SRC,
  ZOOM_MAX,
  ZOOM_MIN,
  ZOOM_STEP,
} from "./pdfConsts";

// Only loaded to edit: most PDFs are only read.
const PdfEditor = lazyPdf(() =>
  import("../pdf-editor/PdfEditor").then((mod) => mod.PdfEditor),
);

interface PdfPreviewProps {
  src: string;
  onThumbailSidebarOpen?: (isOpen: boolean) => void;
  pdfWorkerSrc?: string;
  pdfAssetsUrl?: string;
  /** Shows the pages in the PDF editor. The rest of the preview stays. */
  editionMode?: boolean;
  /**
   * "Done" or "Cancel" was clicked in the PDF editor: `editionMode` goes back
   * to false.
   */
  onEditionEnd?: () => void;
  /** Signatures offered by the PDF editor. */
  savedSignatures?: SavedSignature[];
  /** The consuming app takes the signature off `savedSignatures`. */
  onHideSignature?: (id: string) => void;
  /** For the tests: the pdf.js viewer of the PDF editor (see PdfEditor). */
  onEditorViewerReady?: (viewer: PDFViewer | null) => void;
}

export function PdfPreview({
  src,
  onThumbailSidebarOpen,
  pdfWorkerSrc = DEFAULT_PDF_WORKER_SRC,
  pdfAssetsUrl = DEFAULT_PDF_ASSETS_URL,
  editionMode = false,
  onEditionEnd,
  savedSignatures,
  onHideSignature,
  onEditorViewerReady,
}: PdfPreviewProps) {
  // Set the worker source once per render — pdfjs reads this when loading
  // the next document. Last-write-wins if multiple consumers configure it.
  pdfjs.GlobalWorkerOptions.workerSrc = pdfWorkerSrc;

  // react-pdf reloads the document whenever the options object identity
  // changes, so it must stay stable across renders.
  const pdfOptions = useMemo(() => getPdfOptions(pdfAssetsUrl), [pdfAssetsUrl]);

  const { t } = useCustomTranslations();
  const [numPages, setNumPages] = useState<number>(1);
  const [documentError, setDocumentError] = useState<
    "generic" | "outdated" | null
  >(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const viewerRef = useRef<PdfViewerHandle>(null);
  const { handlePdfClick } = useRedirectDisclaimer();

  // Where the user is, for the next viewer to start there. A ref, as it
  // changes at each scroll and shows nothing. Another document starts over.
  const positionRef = useRef({ src, position: START_POSITION });
  if (positionRef.current.src !== src) {
    positionRef.current = { src, position: START_POSITION };
  }
  const handlePositionChange = useCallback((position: PdfViewPosition) => {
    positionRef.current.position = position;
  }, []);

  // Only when the mode changes: another document has other pages.
  const [previousPages] = useState(createPreviousPages);
  const modeRef = useRef(editionMode);
  modeRef.current = editionMode;
  // Holds the pages and the thumbnails, which are all blank for a moment when
  // the annotations are saved.
  const documentRef = useRef<HTMLDivElement>(null);
  const isSavingRef = useRef(false);
  const handleLeave = () => {
    if (modeRef.current !== editionMode && documentRef.current)
      previousPages.keep(documentRef.current, isSavingRef.current);
    isSavingRef.current = false;
  };

  // The PDF with its annotations, shown in place of `src` once they are saved.
  const [savedPdf, setSavedPdf] = useState<{ src: string; file: File } | null>(
    null,
  );

  const [zoom, setZoom] = useState(1);
  const { pageDimensions, requestPageDimension, ensurePageDimensions, setPdf } =
    usePdfPageDimensions();

  const zoomIn = useCallback(() => {
    setZoom((prev) => Math.min(ZOOM_MAX, prev + ZOOM_STEP));
  }, []);
  const zoomOut = useCallback(() => {
    setZoom((prev) => Math.max(ZOOM_MIN, prev - ZOOM_STEP));
  }, []);
  const zoomReset = useCallback(() => {
    setZoom(1);
  }, []);
  const toggleSidebar = useCallback(() => {
    setIsSidebarOpen((prev) => {
      onThumbailSidebarOpen?.(!prev);
      return !prev;
    });
  }, []);

  const scrollToPage = useCallback((page: number) => {
    viewerRef.current?.scrollToPage(page);
  }, []);

  const {
    goToPage,
    pageInputValue,
    setPageInputValue,
    handlePageInputChange,
    handlePageInputSubmit,
    handlePageInputKeyDown,
    onItemClick,
  } = usePdfNavigation({ numPages, currentPage, scrollToPage });

  useEffect(() => {
    setPageInputValue(String(currentPage));
  }, [currentPage, setPageInputValue]);

  const { data: file, error } = useQuery<File, Error>({
    queryKey: ["pdf", src],
    queryFn: async ({ signal }) => {
      const response = await fetch(src, {
        credentials: "include",
        signal,
      });

      if (!response.ok) {
        throw new Error(`Failed to fetch PDF: ${response.status}`);
      }

      const blob = await response.blob();
      const filename = src.split("/").pop() || "document.pdf";
      return new File([blob], filename, { type: "application/pdf" });
    },
    staleTime: Infinity,
  });

  const onDocumentLoadSuccess = useCallback(
    (pdf: PDFDocumentProxy) => {
      setNumPages(pdf.numPages);
      setPdf(pdf);
    },
    [setPdf],
  );

  // <Document> loads the new PDF: both viewers and the thumbnails show it.
  const handleEditorClose = (bytes: Uint8Array | null) => {
    if (bytes) {
      isSavingRef.current = true;
      const name = file?.name ?? "document.pdf";
      const type = "application/pdf";
      setSavedPdf({ src, file: new File([bytes as BlobPart], name, { type }) });
    }
    onEditionEnd?.();
  };

  const handleDocumentError = useCallback((error: Error) => {
    const pdfErrors = [
      "InvalidPDFException",
      "FormatError",
      "PasswordException",
      "ResponseException",
    ];
    console.log(error);
    setDocumentError(pdfErrors.includes(error.name) ? "generic" : "outdated");
  }, []);

  console.log(error);

  if (error?.message || documentError === "generic") {
    return (
      <div className="file-preview-unsupported" data-preview-backdrop="true">
        <div className="file-preview-unsupported__icon">
          <ErrorIcon size={48} aria-hidden />
        </div>
        <p className="file-preview-unsupported__title">
          {t("components.filePreview.error.title")}
        </p>
        <p className="file-preview-unsupported__description">
          {t("components.filePreview.error.description")}
        </p>
      </div>
    );
  }

  if (documentError === "outdated") {
    return <OutdatedBrowserPreview />;
  }

  const loadingSkeleton = (
    <div className="pdf-preview__container-skeleton">
      <div className="pdf-preview__page-skeleton" />
    </div>
  );

  const viewerProps: PdfViewerProps = {
    zoom,
    initialPosition: positionRef.current.position,
    onPositionChange: handlePositionChange,
    onCurrentPageChange: setCurrentPage,
    onPagesDrawn: previousPages.clear,
    onLeave: handleLeave,
    onClick: handlePdfClick,
  };

  return (
    <div className="pdf-preview">
      <div className="pdf-preview__body" data-preview-backdrop="true">
        {file ? (
          <Document
            inputRef={documentRef}
            file={savedPdf?.src === src ? savedPdf.file : file}
            onLoadSuccess={onDocumentLoadSuccess}
            onItemClick={onItemClick}
            options={pdfOptions}
            loading={loadingSkeleton}
            onLoadError={handleDocumentError}
          >
            <PdfThumbnailSidebar
              numPages={numPages}
              currentPage={currentPage}
              goToPage={goToPage}
              isOpen={isSidebarOpen}
              pageDimensions={pageDimensions}
              requestPageDimension={requestPageDimension}
            />
            {/*
              Around both viewers, not only the editor: during the transition
              of FilePreview, the pages then stay on screen while the code of
              the editor loads.
            */}
            <Suspense fallback={loadingSkeleton}>
              {editionMode ? (
                <PdfEditor
                  ref={viewerRef}
                  {...viewerProps}
                  onClose={handleEditorClose}
                  savedSignatures={savedSignatures}
                  onHideSignature={onHideSignature}
                  onViewerReady={onEditorViewerReady}
                />
              ) : (
                <PdfPageViewer
                  ref={viewerRef}
                  {...viewerProps}
                  numPages={numPages}
                  pageDimensions={pageDimensions}
                  requestPageDimension={requestPageDimension}
                  ensurePageDimensions={ensurePageDimensions}
                />
              )}
            </Suspense>
          </Document>
        ) : (
          loadingSkeleton
        )}
        <div
          ref={previousPages.layerRef}
          className="pdf-preview__previous-pages"
          aria-hidden
          inert
        />
      </div>
      <PdfControls
        numPages={numPages}
        pageInputValue={pageInputValue}
        onToggleSidebar={toggleSidebar}
        onPageInputChange={handlePageInputChange}
        onPageInputSubmit={handlePageInputSubmit}
        onPageInputKeyDown={handlePageInputKeyDown}
        onZoomIn={zoomIn}
        onZoomReset={zoomReset}
        onZoomOut={zoomOut}
      />
    </div>
  );
}

export default PdfPreview;
