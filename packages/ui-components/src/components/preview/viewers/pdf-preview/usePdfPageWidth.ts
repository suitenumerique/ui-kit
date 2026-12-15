import { BASE_WIDTH, PAGE_MARGIN } from "./pdfConsts";
import { useDebouncedResize } from "./useDebouncedResize";

/** Width of a page at 100 %, in pixels. Follows the width of the window. */
export const usePdfPageWidth = () => {
  const { width } = useDebouncedResize();
  return Math.min(BASE_WIDTH, width - PAGE_MARGIN);
};
