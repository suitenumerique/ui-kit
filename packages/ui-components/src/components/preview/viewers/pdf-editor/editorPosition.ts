import { RenderingStates, type PDFViewer } from "pdfjs-dist/web/pdf_viewer.mjs";
import {
  START_POSITION,
  type PdfViewPosition,
} from "../pdf-preview/pdfViewerTypes";

/*
  Where the user is in the document shown by pdf.js, in the same terms as
  PdfPageViewer (see pdfViewerTypes.ts). Pages are numbered from 1.
*/

/** Place of a page on screen. */
const rectOf = (viewer: PDFViewer, page: number): DOMRect =>
  viewer.getPageView(page - 1).div.getBoundingClientRect();

/** Place at the top of the screen. `firstPage`: first page in view. */
export const readPosition = (
  viewer: PDFViewer,
  firstPage: number,
): PdfViewPosition => {
  const { container } = viewer;
  const page = rectOf(viewer, firstPage);
  const { scrollTop, scrollLeft, scrollWidth, clientWidth } = container;
  const left = scrollLeft / (scrollWidth - clientWidth || 1);
  /* The top stays the top when the pages change size: not the space above. */
  if (scrollTop === 0) return { ...START_POSITION, left };
  return {
    page: firstPage,
    pageOffset: (container.getBoundingClientRect().top - page.top) / page.height,
    left,
  };
};

export const goToPosition = (viewer: PDFViewer, position: PdfViewPosition) => {
  const { container } = viewer;
  const page = rectOf(viewer, position.page);
  const pageTop = page.top - container.getBoundingClientRect().top;
  /* Rounded: Safari drops the decimals, and the page would drift up. */
  container.scrollTop = Math.round(
    container.scrollTop + pageTop + position.pageOffset * page.height,
  );
  container.scrollLeft =
    position.left * (container.scrollWidth - container.clientWidth);
};

/**
 * Page in the middle of the screen, which is the current page in
 * PdfPageViewer. pdf.js has its own rule: the number would change with the
 * mode. `firstPage`: first page in view.
 */
export const findMiddlePage = (viewer: PDFViewer, firstPage: number) => {
  const { top, height } = viewer.container.getBoundingClientRect();
  let page = firstPage;
  while (
    page < viewer.pagesCount &&
    rectOf(viewer, page).bottom <= top + height / 2
  )
    page++;
  return page;
};

/** Whether all the pages in view are drawn. `firstPage`: the first of them. */
export const arePagesDrawn = (viewer: PDFViewer, firstPage: number) => {
  const { bottom } = viewer.container.getBoundingClientRect();
  for (
    let page = firstPage;
    page <= viewer.pagesCount && rectOf(viewer, page).top < bottom;
    page++
  ) {
    const { renderingState } = viewer.getPageView(page - 1);
    if (renderingState !== RenderingStates.FINISHED) return false;
  }
  return true;
};

/** Brings the top of a page where the one of page 1 is at the start. */
export const scrollToPage = async (viewer: PDFViewer, page: number) => {
  /* Until then, the pages above may not have their own size. */
  await viewer.pagesPromise;
  if (viewer.pagesCount < page) return; // destroyed in the meantime
  viewer.container.scrollTop =
    rectOf(viewer, page).top - rectOf(viewer, 1).top;
};
