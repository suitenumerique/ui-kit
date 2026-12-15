import {
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Page } from "react-pdf";
import { AutoSizer, List } from "react-virtualized";
import type { ListRowRenderer, Index } from "react-virtualized";
import { PAGE_GAP } from "./pdfConsts";
import {
  type PdfViewerHandle,
  type PdfViewerProps,
} from "./pdfViewerTypes";
import { FALLBACK_RATIO, type PageDimensionsMap } from "./usePdfPageDimensions";
import { usePdfPageWidth } from "./usePdfPageWidth";

interface PdfPageViewerProps extends PdfViewerProps {
  numPages: number;
  pageDimensions: PageDimensionsMap;
  requestPageDimension: (page: number) => void;
  ensurePageDimensions: (pages: number[]) => Promise<PageDimensionsMap>;
}

export function PdfPageViewer({
  numPages,
  zoom,
  initialPosition,
  onPositionChange,
  onCurrentPageChange,
  onPagesDrawn,
  onLeave,
  onClick,
  pageDimensions,
  requestPageDimension,
  ensurePageDimensions,
  ref,
}: PdfPageViewerProps & { ref?: React.Ref<PdfViewerHandle> }) {
  const listRef = useRef<List>(null);
  const horizontalScrollRef = useRef<HTMLDivElement>(null);
  const prevZoomRef = useRef(zoom);
  // null until the pages are at `initialPosition`. Nothing is reported to
  // the preview before: it would take the top of the document, where the
  // list starts, for the place the user is at.
  const [scrollTop, setScrollTop] = useState<number | null>(null);
  const listHeightRef = useRef(0);
  const visiblePagesRef = useRef({ first: 1, last: 1 });
  const drawnPagesRef = useRef(new Set<number>());
  // Each scrollToPage call bumps this counter and captures its own id.
  // When a later call supersedes an earlier one, the earlier one checks
  // the counter in its async tail and bails — otherwise dimensions arriving
  // late for a stale target can clobber the user's newest jump.
  const scrollJumpIdRef = useRef(0);

  const width = usePdfPageWidth();

  // Per-page aspect ratio (height / width) from pdfjs.
  const getRatio = useCallback(
    (index: number) => {
      const d = pageDimensions.get(index + 1);
      return d ? d.h / d.w : FALLBACK_RATIO;
    },
    [pageDimensions],
  );

  const rowHeightForIndex = useCallback(
    (index: number) => {
      const h = width * getRatio(index) * zoom;
      const gap = PAGE_GAP * zoom;
      // Every row reserves a gap above the page via paddingTop. The last
      // row additionally reserves a gap below it so the final page has
      // breathing room matching the space above every other page.
      return index === numPages - 1 ? h + 2 * gap : h + gap;
    },
    [width, getRatio, zoom, numPages],
  );

  // Wrapper around rowHeightForIndex with appropriate signature for react-virtualized.
  const rowHeight = useCallback(
    ({ index }: Index) => rowHeightForIndex(index),
    [rowHeightForIndex],
  );

  // When zoom, width, pageDimensions or numPages change, row heights must be
  // recalculated because react-virtualized caches them internally.
  // On zoom change we also scale scrollTop proportionally so the user stays
  // on the same part of the document (e.g. 2x zoom → 2x scroll offset).
  useEffect(() => {
    listRef.current?.recomputeRowHeights();

    if (prevZoomRef.current !== zoom && listRef.current) {
      const ratio = zoom / prevZoomRef.current;
      const newScrollTop = Math.round((scrollTop ?? 0) * ratio);

      listRef.current.scrollToPosition(newScrollTop);
      prevZoomRef.current = zoom;
    }
  }, [zoom, width, pageDimensions, numPages]);

  // Find which row contains the vertical offset `y` by walking cumulative row
  // heights until we pass it.
  const findRowAt = useCallback(
    (y: number) => {
      let top = 0;
      let index = 0;
      while (index < numPages - 1 && top + rowHeightForIndex(index) <= y) {
        top += rowHeightForIndex(index);
        index++;
      }
      return { index, top };
    },
    [numPages, rowHeightForIndex],
  );

  // The page containing the vertical center of the viewport.
  const currentPage = useMemo(
    () =>
      scrollTop === null
        ? null
        : findRowAt(scrollTop + listHeightRef.current / 2).index + 1,
    [scrollTop, findRowAt],
  );

  useEffect(() => {
    if (currentPage !== null) onCurrentPageChange(currentPage);
  }, [currentPage]);

  const reportPosition = () => {
    const horizontalScroll = horizontalScrollRef.current;
    if (scrollTop === null || !horizontalScroll) return;
    const { index, top } = findRowAt(scrollTop);
    const { scrollLeft, scrollWidth, clientWidth } = horizontalScroll;
    onPositionChange({
      page: index + 1,
      pageOffset:
        (scrollTop - top - PAGE_GAP * zoom) / (width * getRatio(index) * zoom),
      left: scrollLeft / (scrollWidth - clientWidth || 1),
    });
  };

  useEffect(reportPosition, [scrollTop, findRowAt]);

  // Scrolls so that the top of the screen is at `pageOffset` of the page
  // (see PdfViewPosition) or, without it, just above the page and its gap.
  const scrollTo = useCallback(
    (page: number, pageOffset?: number) => {
      // Jump targets can land on a page whose predecessors haven't had their
      // dimensions fetched yet (the user never scrolled through them). Await
      // dimensions for the whole prefix before computing the offset so the
      // scroll lands on the real page, not an A4-fallback approximation. We
      // use the up-to-date map returned by ensurePageDimensions rather than
      // rowHeightForIndex because React may not have committed the state
      // update yet when the promise resolves.
      //
      // Jumps issued in quick succession (e.g. a user mashing the page input)
      // race: an earlier call's prefix may take longer than a later call's,
      // so a stale .then() could clobber the newest target. We tag each call
      // with an id and bail if a newer one has been issued.
      scrollJumpIdRef.current += 1;
      const jumpId = scrollJumpIdRef.current;

      const pages: number[] = [];
      for (let i = 1; i <= page; i++) pages.push(i);
      return ensurePageDimensions(pages).then((dimensions) => {
        if (scrollJumpIdRef.current !== jumpId) return;
        if (!listRef.current) return;
        const heightOf = (p: number) => {
          const d = dimensions.get(p);
          const ratio = d ? d.h / d.w : FALLBACK_RATIO;
          return width * ratio * zoom;
        };
        let offset = 0;
        for (let p = 1; p < page; p++) {
          offset += heightOf(p) + PAGE_GAP * zoom;
        }
        if (pageOffset !== undefined) {
          offset += PAGE_GAP * zoom + pageOffset * heightOf(page);
        }
        // Rounded: Safari drops the decimals, and the page would drift up.
        offset = Math.max(0, Math.round(offset));
        listRef.current.scrollToPosition(offset);
        // Only the first time: the list then tells its scroll itself.
        setScrollTop((prev) => prev ?? offset);
      });
    },
    [ensurePageDimensions, width, zoom],
  );

  useImperativeHandle(
    ref,
    () => ({ scrollToPage: (page) => void scrollTo(page) }),
    [scrollTo],
  );

  useEffect(() => {
    const { page, pageOffset, left } = initialPosition;
    scrollTo(page, pageOffset).then(() => {
      const horizontalScroll = horizontalScrollRef.current;
      if (!horizontalScroll) return;
      const { scrollWidth, clientWidth } = horizontalScroll;
      horizontalScroll.scrollLeft = left * (scrollWidth - clientWidth);
    });
  }, []);

  const handleScroll = useCallback(
    ({
      scrollTop: st,
      clientHeight,
    }: {
      scrollTop: number;
      clientHeight: number;
    }) => {
      listHeightRef.current = clientHeight;
      setScrollTop((prev) => (prev === null ? null : st));
    },
    [],
  );

  // Before the new viewer replaces this one: its canvases are still there.
  useLayoutEffect(() => onLeave, []);

  const handlePageDrawn = (page: number) => {
    drawnPagesRef.current.add(page);
    const { first, last } = visiblePagesRef.current;
    for (let p = first; p <= last; p++) {
      if (!drawnPagesRef.current.has(p)) return;
    }
    if (scrollTop !== null) onPagesDrawn();
  };

  const handleRowsRendered = useCallback(
    ({
      startIndex,
      stopIndex,
      overscanStartIndex,
      overscanStopIndex,
    }: {
      startIndex: number;
      stopIndex: number;
      overscanStartIndex: number;
      overscanStopIndex: number;
    }) => {
      visiblePagesRef.current = { first: startIndex + 1, last: stopIndex + 1 };
      for (let i = overscanStartIndex; i <= overscanStopIndex; i++) {
        requestPageDimension(i + 1);
      }
    },
    [requestPageDimension],
  );

  const rowRenderer: ListRowRenderer = ({ index, key, style }) => {
    const ratio = getRatio(index);
    const pageSkeleton = (
      <div
        className="pdf-preview__page-skeleton pdf-preview__page-skeleton--measured"
        style={{ height: width * ratio * zoom, width: width * zoom }}
      />
    );
    return (
      <div
        key={key}
        data-preview-backdrop="true"
        className="pdf-preview__page-container"
        style={{
          ...style,
          paddingTop: PAGE_GAP * zoom,
          paddingBottom: index === numPages - 1 ? PAGE_GAP * zoom : 0,
        }}
      >
        <Page
          pageNumber={index + 1}
          width={width}
          scale={zoom}
          loading={pageSkeleton}
          onRenderSuccess={() => handlePageDrawn(index + 1)}
          onRenderError={() => handlePageDrawn(index + 1)}
        />
      </div>
    );
  };

  return (
    <div className="pdf-preview__container" onClick={onClick}>
      <AutoSizer>
        {({ height, width: autoWidth }) => {
          // When zoomed in the page content may exceed the viewport width.
          // The wrapper div is clamped to the viewport (autoWidth) and scrolls
          // horizontally, while the List itself is sized to the full content
          // width so pages render uncropped.
          const listWidth = Math.max(autoWidth, width * zoom);
          return (
            <div
              ref={horizontalScrollRef}
              style={{
                width: autoWidth,
                height,
              }}
              className="pdf-preview__horizontal-scroll"
              onScroll={reportPosition}
            >
              <List
                ref={listRef}
                height={height}
                width={listWidth}
                rowCount={numPages}
                rowHeight={rowHeight}
                estimatedRowSize={
                  width * FALLBACK_RATIO * zoom + PAGE_GAP * zoom
                }
                overscanRowCount={3}
                onScroll={handleScroll}
                onRowsRendered={handleRowsRendered}
                rowRenderer={rowRenderer}
                style={{ outline: "none" }}
              />
            </div>
          );
        }}
      </AutoSizer>
    </div>
  );
}
