export const DEFAULT_PDF_WORKER_SRC = "/pdf.worker.mjs";
export const DEFAULT_PDF_ASSETS_URL = "/";
// Size of the pages, the same when reading and editing: at 100 %, a page is
// BASE_WIDTH wide, or the window minus PAGE_MARGIN when it is narrower.
export const BASE_WIDTH = 800;
export const PAGE_MARGIN = 32;
// Space above each page at 100 %. Keep in sync with --page-margin in
// PdfEditor.scss.
export const PAGE_GAP = 16;
export const ZOOM_MIN = 0.5;
export const ZOOM_MAX = 3;
export const ZOOM_STEP = 0.25;
export const TRANSITION_DELAY = 300;
export const THUMBNAIL_WIDTH = 105;
export const THUMBNAIL_GAP = 12;
// Vertical space reserved for the page-number chip below each thumbnail
// (12px font + 4+4 padding + 4 margin-top + a little breathing room).
// Keep in sync with .pdf-preview__thumbnail-number in PdfPreview.scss.
export const THUMBNAIL_LABEL_SPACE = 28;
export const OPEN_DELAY = 100;
