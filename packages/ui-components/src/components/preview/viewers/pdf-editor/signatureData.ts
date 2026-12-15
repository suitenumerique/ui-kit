import { SignatureExtractor } from "pdfjs-dist";

/*
  What every signature has in common, new or saved, and the reading of the
  saved ones.
*/

/** Height on the page, in PDF points (≈ 1.4 cm), as in Firefox. */
export const SIGNATURE_HEIGHT = 40;
/** Alternative text written in the PDF, for screen readers. */
export const SIGNATURE_DESCRIPTION = "Signé par Prénom Nom";
/** Id of the signature in pdf.js's own storage, which we do not use. */
export const NOT_SAVED = null;

/**
 * Turns the image of a saved signature (SVG, PNG…) into the `signatureData`
 * pdf.js places on a page. Fails if the image has no ink or cannot be read.
 */
export const readSignature = async (src: string) => {
  // process() reads pixels: the image is first drawn into a bitmap. It goes
  // through <img>, as createImageBitmap() refuses SVG files.
  const image = new Image();
  image.src = src;
  await image.decode();
  const bitmap = await createImageBitmap(image);

  // The size of the page (here the image's) only matters for `outline`,
  // which pdf.js computes again for the actual page.
  const drawing = SignatureExtractor.process(
    bitmap,
    bitmap.width,
    bitmap.height,
    0, // rotation
    0, // margin
  );
  if (!drawing) throw new Error("No signature found in this image.");

  const { newCurves, width, height, areContours } = drawing;
  return {
    lines: { curves: newCurves.map((points) => ({ points })), width, height },
    areContours,
    mustSmooth: false, // process() already did it
    heightInPage: SIGNATURE_HEIGHT,
    description: SIGNATURE_DESCRIPTION,
    uuid: NOT_SAVED,
  };
};
