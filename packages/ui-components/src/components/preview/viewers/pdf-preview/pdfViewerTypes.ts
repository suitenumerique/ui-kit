/*
  What PdfPreview shares with the two components that show the pages:
  PdfPageViewer to read, PdfEditor to edit. Both take the same props and the
  same ref, so the zoom, the place in the document, the page number and the
  thumbnails stay the same from one to the other.
*/

/**
 * Place in the document, relative to a page: the two viewers do not lay the
 * pages out at the same pixels.
 */
export interface PdfViewPosition {
  /** Page at the top of the screen, from 1. */
  page: number;
  /**
   * Part of that page above the top of the screen: 0 = none, 1 = all of it.
   * Negative in the space above the page.
   */
  pageOffset: number;
  /** Horizontal scroll: 0 = left edge, 1 = right edge. */
  left: number;
}

/** Further up than the space above page 1: the very top of the document. */
export const START_POSITION: PdfViewPosition = {
  page: 1,
  pageOffset: -1,
  left: 0,
};

export interface PdfViewerHandle {
  scrollToPage: (page: number) => void;
}

export interface PdfViewerProps {
  /** 1 = 100 %. */
  zoom: number;
  /** Where to start. Only read when the viewer appears. */
  initialPosition: PdfViewPosition;
  onPositionChange: (position: PdfViewPosition) => void;
  /** Page in the middle of the screen. */
  onCurrentPageChange: (page: number) => void;
  /** All the pages in view are drawn. Can be called several times. */
  onPagesDrawn: () => void;
  /** Just before the viewer is taken off the page: its pages still show. */
  onLeave: () => void;
  /** Click on the pages. */
  onClick: (e: React.MouseEvent<HTMLDivElement>) => void;
}
