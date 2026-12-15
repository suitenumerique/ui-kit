export type RequestAccessState = undefined | "requested";

export type FilePreviewType = {
  id: string;
  size: number;
  title: string;
  mimetype: string;
  is_wopi_supported?: boolean;
  url_preview: string;
  url: string;
  isSuspicious?: boolean;
  /**
   * The user cannot open this folder. Defaults to false.
   * Do not set this for a restricted folder the user can still access.
   */
  isFolderAccessDenied?: boolean;
  /** Access request status, only used when `isFolderAccessDenied` is true. */
  requestAccessState?: RequestAccessState;
};

/** A signature the user can place again on any PDF, in the PDF editor. */
export type SavedSignature = {
  id: string;
  /** Name read by screen readers: the menu only shows the image. */
  label: string;
  /**
   * Image of the signature, as in `<img src>`: a URL or a data URL. Dark ink
   * on a transparent background, 512 px wide (pdf.js reads no more). Only its
   * shape is kept: the ink is black in the PDF.
   *
   * Formats: SVG, PNG, WebP, GIF or AVIF. Not JPEG or BMP: without
   * transparency, the menu shows a filled rectangle.
   */
  src: string;
};
