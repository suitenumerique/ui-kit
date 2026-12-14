import { test, expect } from "@playwright/experimental-ct-react";
import type { Locator, Page } from "@playwright/test";
import { TestPdfEditor } from "../helpers/mount-pdf-editor";

// 9 A4 portrait pages, without any annotation.
const PDF = "storybook/preview-files/pv_cm.pdf";
const WORKER = "/pdf.worker.mjs";

/*
  A saved annotation is placed from the box it was added in, minus that
  box's padding and border: measured on the page, the two stay within
  0.6 % of it. 1 % leaves a margin, while an annotation saved in the
  wrong place, or not turned with the page, is off by a tenth of the page
  or more.
*/
const TOLERANCE = 0.01;

/*
  pdf.js draws the pages in the browser. Alone, a test that saves takes 3
  to 4 s; with several browsers testing side by side, Firefox and WebKit
  can take ten times longer. These waits leave room for that.
*/
const PAGE_DRAWING_TIMEOUT = 15_000; // a page, or its editing layer
const SAVED_PDF_TIMEOUT = 30_000; // the saved PDF, reloaded and drawn

type Point = { x: number; y: number };
type Box = Point & { width: number; height: number };
type Rotation = 90 | 180 | 270;

const ROTATIONS: Rotation[] = [90, 180, 270];

declare global {
  interface Window {
    /* Lets go of a photo held by "Ignores a photo cancelled…". */
    releasePhoto?: () => void;
  }
}

const pdfPage = (page: Page, pageNumber = 1) =>
  page.locator(`.page[data-page-number="${pageNumber}"]`);

/*
  The drawn page, without the border pdf.js puts around each page: that
  border keeps the same size in pixels at every zoom, so measuring against
  it would shift the boxes when the zoom changes.
*/
const drawnPage = (page: Page, pageNumber = 1) =>
  pdfPage(page, pageNumber).locator(".canvasWrapper");

const drawnPageWidth = async (page: Page) =>
  (await drawnPage(page).boundingBox())!.width;

const pageShape = async (page: Page) => {
  const { width, height } = (await drawnPage(page).boundingBox())!;
  return width > height ? "landscape" : "portrait";
};

/** Rotation of the first page, as pdf.js shows it: "0", "90"… */
const pageRotation = (page: Page) => pdfPage(page).locator(".textLayer");

/** The element pdf.js scrolls: the parent of .pdfViewer. */
const viewerContainer = (page: Page) =>
  page.locator(".pdfViewer").locator("..");

/** Box of `target` on screen, as fractions of the drawn page. */
const boxOnPage = async (
  page: Page,
  target: Locator,
  pageNumber = 1,
): Promise<Box> => {
  const pageBox = (await drawnPage(page, pageNumber).boundingBox())!;
  const box = (await target.boundingBox())!;
  return {
    x: (box.x - pageBox.x) / pageBox.width,
    y: (box.y - pageBox.y) / pageBox.height,
    width: box.width / pageBox.width,
    height: box.height / pageBox.height,
  };
};

/** Where a point seen on a page turned clockwise by `rotation` is on the upright page. */
const unrotatePoint = ({ x, y }: Point, rotation: Rotation): Point => {
  switch (rotation) {
    case 90:
      return { x: y, y: 1 - x };
    case 180:
      return { x: 1 - x, y: 1 - y };
    case 270:
      return { x: 1 - y, y: x };
  }
};

/** Same for a box: its corners move, and a quarter turn swaps its sides. */
const unrotate = (box: Box, rotation: Rotation): Box => {
  const a = unrotatePoint(box, rotation);
  const b = unrotatePoint(
    { x: box.x + box.width, y: box.y + box.height },
    rotation,
  );
  return {
    x: Math.min(a.x, b.x),
    y: Math.min(a.y, b.y),
    width: Math.abs(b.x - a.x),
    height: Math.abs(b.y - a.y),
  };
};

const expectSameBox = (actual: Box, expected: Box) => {
  for (const key of ["x", "y", "width", "height"] as const) {
    expect(
      Math.abs(actual[key] - expected[key]),
      `${key}: ${actual[key].toFixed(4)} on the saved page, ${expected[key].toFixed(4)} expected`,
    ).toBeLessThan(TOLERANCE);
  }
};

/*
  The view is set on the pdf.js viewer, through the properties listed in
  PdfEditor, as the preview's bars will do.
*/
type View = {
  /** pagesRotation, in degrees: multiples of 90 only. */
  rotation?: number;
  /** currentScale: 1.5 = 150 %. */
  scale?: number;
  /** currentScaleValue: "page-width", "page-fit", "1.5"… */
  scaleValue?: string;
  /** currentPageNumber, from 1. */
  pageNumber?: number;
  /** container.scrollTop and scrollLeft, in pixels. */
  scrollTop?: number;
  scrollLeft?: number;
};

const setView = (page: Page, view: View) =>
  page.evaluate((view) => {
    const viewer = window.pdfViewer!;
    if (view.rotation !== undefined) viewer.pagesRotation = view.rotation;
    if (view.scale !== undefined) viewer.currentScale = view.scale;
    if (view.scaleValue !== undefined)
      viewer.currentScaleValue = view.scaleValue;
    if (view.pageNumber !== undefined)
      viewer.currentPageNumber = view.pageNumber;
    if (view.scrollTop !== undefined)
      viewer.container.scrollTop = view.scrollTop;
    if (view.scrollLeft !== undefined)
      viewer.container.scrollLeft = view.scrollLeft;
  }, view);

const getView = (page: Page) =>
  page.evaluate(() => {
    const viewer = window.pdfViewer!;
    return {
      rotation: viewer.pagesRotation,
      scale: viewer.currentScale,
      scaleValue: viewer.currentScaleValue,
      pageNumber: viewer.currentPageNumber,
      pagesCount: viewer.pagesCount,
      scrollTop: viewer.container.scrollTop,
      scrollLeft: viewer.container.scrollLeft,
    };
  });

/** Turn the pages clockwise by `rotation`. */
const rotatePages = async (page: Page, rotation: Rotation) => {
  await setView(page, { rotation });
  await expect(pageRotation(page)).toHaveAttribute(
    "data-main-rotation",
    String(rotation),
  );
};

/** Zoom in by half. Returns the width of the page before zooming. */
const zoomIn = async (page: Page) => {
  const fittedWidth = await drawnPageWidth(page);
  await setView(page, { scale: (await getView(page)).scale * 1.5 });
  await expect
    .poll(() => drawnPageWidth(page))
    .toBeGreaterThan(fittedWidth * 1.25);
  return fittedWidth;
};

/** Bring page `pageNumber` to the top of the viewer. */
const goToPage = async (page: Page, pageNumber: number) => {
  await setView(page, { pageNumber });
  await expect(drawnPage(page, pageNumber)).toBeInViewport({
    timeout: PAGE_DRAWING_TIMEOUT,
  });
};

/**
 * Save the annotations, then wait for the saved PDF to show the annotation
 * of class `annotationClass` on page `pageNumber`.
 */
const saveAnnotations = async (
  page: Page,
  annotationClass: string,
  pageNumber = 1,
) => {
  // Saving reloads and redraws the whole PDF: the test gets 3 × the time.
  test.slow();
  const viewerBefore = await page.evaluateHandle(() => window.pdfViewer);
  await page.getByRole("button", { name: "Save Annotated PDF" }).click();
  // PdfEditor builds a new viewer for the saved PDF, back on page 1.
  await page.waitForFunction(
    (before) => !!window.pdfViewer && window.pdfViewer !== before,
    viewerBefore,
  );
  if (pageNumber !== 1) await goToPage(page, pageNumber);
  // The PDF has no annotation: one on the page means the saved PDF is shown.
  const saved = pdfPage(page, pageNumber).locator(
    `.annotationLayer .${annotationClass}`,
  );
  await expect(saved).toBeAttached({ timeout: SAVED_PDF_TIMEOUT });
  return saved;
};

/** The viewer is rebuilt for the saved PDF: its pages are upright again. */
const expectUprightPages = (page: Page) =>
  expect(pageRotation(page)).toHaveAttribute("data-main-rotation", "0");

/** Size of a text, in points as in the PDF, and its colour as #rrggbb. */
type TextStyle = { size: number; colour: string };

/** Width of the pages of PDF, in points: the unit of font sizes in a PDF. */
const PAGE_WIDTH = 595.32;

const turnOnTextTool = async (page: Page) => {
  const textMode = page.getByRole("button", { name: "Text" });
  await textMode.click();
  await expect(textMode).toHaveAttribute("aria-pressed", "true");
};

/** Choose the size and colour of the texts in the toolbar, Text tool on. */
const chooseTextStyle = async (page: Page, { size, colour }: TextStyle) => {
  // pdf.js ignores these choices until the first page has drawn its
  // editing layer, which comes after the editing buttons are enabled.
  await expect(pdfPage(page).locator(".annotationEditorLayer")).toBeAttached();
  await page.getByLabel("Font size").selectOption(String(size));
  await page.getByLabel("Text colour").fill(colour);
};

/**
 * Click on page `pageNumber` at `at` (fractions of the page), type
 * `content` in the text box it opens and validate it. Returns the text box.
 */
const writeText = async (
  page: Page,
  at: Point,
  content: string,
  pageNumber = 1,
) => {
  const layer = pdfPage(page, pageNumber).locator(".annotationEditorLayer");
  await expect(layer).toBeVisible({ timeout: PAGE_DRAWING_TIMEOUT });
  const { width, height } = (await layer.boundingBox())!;
  await layer.click({ position: { x: width * at.x, y: height * at.y } });
  await expect(page.locator(".freeTextEditor .internal:focus")).toBeAttached();
  await page.keyboard.type(content);
  // Escape validates the text, as clicking outside the box would.
  await page.keyboard.press("Escape");

  const editor = pdfPage(page, pageNumber).locator(".freeTextEditor", {
    hasText: content,
  });
  await expect(editor.locator(".internal")).toHaveText(content);
  return editor;
};

/**
 * Turn on the Text tool, choose `style` if given, and add a text box on
 * page `pageNumber` (1 by default). Returns the text box.
 */
const addText = async (
  page: Page,
  at: Point,
  content: string,
  { style, pageNumber = 1 }: { style?: TextStyle; pageNumber?: number } = {},
) => {
  await turnOnTextTool(page);
  if (style) await chooseTextStyle(page, style);
  return writeText(page, at, content, pageNumber);
};

/** "#ff0000" → "rgb(255, 0, 0)", as the browser gives colours back. */
const rgb = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return `rgb(${r}, ${g}, ${b})`;
};

/**
 * Check the size and colour of the text in `editor`. The size is measured
 * against the width of the page, so the page must be upright.
 */
const expectTextStyle = async (
  page: Page,
  editor: Locator,
  { size, colour }: TextStyle,
) => {
  const text = editor.locator(".internal");
  await expect(text).toHaveCSS("color", rgb(colour));
  await expect
    .poll(async () => {
      const fontSize = await text.evaluate((el) =>
        parseFloat(getComputedStyle(el).fontSize),
      );
      return (fontSize / (await drawnPageWidth(page))) * PAGE_WIDTH;
    })
    .toBeCloseTo(size, 0);
};

type PhotoFile = { name: string; mimeType: string; buffer: Buffer };

const signatureWindow = (page: Page) =>
  page.getByRole("dialog", { name: "New signature" });

const signaturePreview = (page: Page) =>
  signatureWindow(page).getByRole("img", { name: "Preview of your signature" });

const dropZone = (page: Page) =>
  signatureWindow(page).getByTestId("file-uploader-dropzone");

const addSignatureButton = (page: Page) =>
  page.getByRole("button", { name: "Add signature" });

/**
 * A PNG photo drawn by the browser: a dark stroke on white paper, or the
 * white paper alone ("blank"), where pdf.js finds no ink.
 */
const photo = async (
  page: Page,
  content: "signature" | "blank",
): Promise<PhotoFile> => ({
  name: `${content}.png`,
  mimeType: "image/png",
  buffer: Buffer.from(
    await page.evaluate((content) => {
      const canvas = document.createElement("canvas");
      canvas.width = 300;
      canvas.height = 150;
      const context = canvas.getContext("2d")!;
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, 300, 150);
      if (content === "signature") {
        context.strokeStyle = "#111111";
        context.lineWidth = 6;
        context.lineCap = "round";
        context.beginPath();
        context.moveTo(30, 100);
        context.bezierCurveTo(80, 20, 120, 140, 170, 60);
        context.bezierCurveTo(200, 20, 240, 120, 270, 70);
        context.stroke();
      }
      return canvas.toDataURL("image/png").split(",")[1];
    }, content),
    "base64",
  ),
});

/** Choose `file` in the file picker the drop zone opens. */
const choosePhoto = async (page: Page, file: PhotoFile) => {
  const fileChooser = page.waitForEvent("filechooser");
  await dropZone(page).click();
  await (await fileChooser).setFiles(file);
};

/** Drop `file` on `target`, as dragging it from the computer would. */
const dropFile = async (page: Page, target: Locator, file: PhotoFile) => {
  const dataTransfer = await page.evaluateHandle(
    ({ name, mimeType, base64 }) => {
      const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
      const transfer = new DataTransfer();
      transfer.items.add(new File([bytes], name, { type: mimeType }));
      return transfer;
    },
    {
      name: file.name,
      mimeType: file.mimeType,
      base64: file.buffer.toString("base64"),
    },
  );
  await target.dispatchEvent("dragover", { dataTransfer });
  await target.dispatchEvent("drop", { dataTransfer });
};

/**
 * Turn on the Signature tool and click "New signature": pdf.js places an
 * empty box on page `pageNumber` (the page in view), and the window opens.
 */
const openSignatureWindow = async (page: Page, pageNumber = 1) => {
  const signatureMode = page.getByRole("button", {
    name: "Signature",
    exact: true,
  });
  await signatureMode.click();
  await expect(signatureMode).toHaveAttribute("aria-pressed", "true");
  // pdf.js places the box in the editing layer of the page: wait for it.
  await expect(
    pdfPage(page, pageNumber).locator(".annotationEditorLayer"),
  ).toBeAttached({ timeout: PAGE_DRAWING_TIMEOUT });
  await page.getByRole("button", { name: "New signature" }).click();
  await expect(signatureWindow(page)).toBeVisible();
};

/**
 * Add a signature from a photo on page `pageNumber` (the page in view).
 * Returns its box on the page.
 */
const addSignature = async (page: Page, pageNumber = 1) => {
  await openSignatureWindow(page, pageNumber);
  await choosePhoto(page, await photo(page, "signature"));
  await expect(signaturePreview(page)).toBeVisible();
  await addSignatureButton(page).click();
  await expect(signatureWindow(page)).toBeHidden();

  const editor = pdfPage(page, pageNumber).locator(".signatureEditor");
  await expect(editor).toBeVisible();
  return editor;
};

test.beforeEach(async ({ mount, page }) => {
  await mount(<TestPdfEditor src={PDF} pdfWorkerSrc={WORKER} />);
  // The editing buttons are enabled once pdf.js can edit the document…
  await expect(page.getByRole("button", { name: "Text" })).toBeEnabled({
    timeout: 10000,
  });
  // …and the view can be set once the viewer has placed the pages.
  await page.waitForFunction(() => !!window.pdfViewer);
});

/*
  The annotation tests below set the view with these properties: checking
  them first tells a view that does not respond apart from an annotation
  saved in the wrong place.
*/
test.describe("PDF Editor view settings", () => {
  test("Opens the 9 pages upright, fitted to the width, on page 1", async ({
    page,
  }) => {
    expect(await getView(page)).toMatchObject({
      pagesCount: 9,
      rotation: 0,
      scaleValue: "page-width",
      pageNumber: 1,
    });
    await expect(page.locator(".page")).toHaveCount(9);
    await expect(drawnPage(page)).toBeInViewport();
    expect(await pageShape(page)).toBe("portrait");
  });

  test("pagesRotation turns the pages by quarter turns only", async ({
    page,
  }) => {
    await rotatePages(page, 90);
    await expect.poll(() => pageShape(page)).toBe("landscape");

    // A negative angle turns them counterclockwise: -90° is 270°.
    await setView(page, { rotation: -90 });
    await expect(pageRotation(page)).toHaveAttribute(
      "data-main-rotation",
      "270",
    );

    // Any other angle is refused, and the pages stay as they are.
    const refused = await page.evaluate(() => {
      try {
        window.pdfViewer!.pagesRotation = 45;
        return false;
      } catch {
        return true;
      }
    });
    expect(refused).toBe(true);
    expect((await getView(page)).rotation).toBe(270);

    await setView(page, { rotation: 0 });
    await expect.poll(() => pageShape(page)).toBe("portrait");
  });

  test("currentScale zooms the pages, currentScaleValue fits them again", async ({
    page,
  }) => {
    const fittedWidth = await drawnPageWidth(page);

    await setView(page, { scale: (await getView(page)).scale * 1.5 });
    await expect
      .poll(async () => (await drawnPageWidth(page)) / fittedWidth)
      .toBeCloseTo(1.5, 1);

    await setView(page, { scaleValue: "page-width" });
    await expect.poll(() => drawnPageWidth(page)).toBeCloseTo(fittedWidth, 0);

    // "page-fit" shows the whole page: its height fits in the viewer.
    await setView(page, { scaleValue: "page-fit" });
    const viewerHeight = (await viewerContainer(page).boundingBox())!.height;
    await expect
      .poll(async () => (await drawnPage(page).boundingBox())!.height)
      .toBeLessThanOrEqual(viewerHeight);
  });

  test("currentPageNumber brings a page into view", async ({ page }) => {
    await expect(drawnPage(page, 5)).not.toBeInViewport();

    await goToPage(page, 5);
    const { pageNumber, scrollTop } = await getView(page);
    expect(pageNumber).toBe(5);
    expect(scrollTop).toBeGreaterThan(0);
  });

  test("container.scrollTop and scrollLeft move the pages, sideways only when wider than the viewer", async ({
    page,
  }) => {
    await setView(page, { scrollTop: 100 });
    await expect.poll(async () => (await getView(page)).scrollTop).toBe(100);

    // Fitted to the width, the page leaves nothing to scroll sideways…
    await setView(page, { scrollLeft: 100 });
    expect((await getView(page)).scrollLeft).toBe(0);

    // …zoomed in, it does.
    await zoomIn(page);
    await setView(page, { scrollLeft: 100 });
    await expect.poll(async () => (await getView(page)).scrollLeft).toBe(100);
  });
});

test.describe("PDF Editor annotations", () => {
  test.describe("Text", () => {
    for (const rotation of ROTATIONS) {
      test(`Turns a text added on a page rotated by ${rotation}° with the page once saved`, async ({
        page,
      }) => {
        await rotatePages(page, rotation);
        const editor = await addText(page, { x: 0.3, y: 0.2 }, "Rotated note");
        const inserted = await boxOnPage(page, editor);

        const saved = await saveAnnotations(page, "freeTextAnnotation");
        await expect(saved).toHaveText("Rotated note");

        await expectUprightPages(page);
        // The text stays where it was on the page, turned with it.
        expectSameBox(
          await boxOnPage(page, saved),
          unrotate(inserted, rotation),
        );
        // pdf.js saves the text with the rotation it was typed in, and shows
        // it turned back by as much on the upright page.
        await expect(saved).toHaveAttribute(
          "data-main-rotation",
          String((360 - rotation) % 360),
        );
      });
    }

    test("Keeps the place and size of a text added on a zoomed page once saved", async ({
      page,
    }) => {
      const fittedWidth = await zoomIn(page);
      const editor = await addText(page, { x: 0.2, y: 0.1 }, "Zoomed note");
      const inserted = await boxOnPage(page, editor);

      const saved = await saveAnnotations(page, "freeTextAnnotation");
      await expect(saved).toHaveText("Zoomed note");

      // The saved PDF opens fitted to the width again…
      await expect.poll(() => drawnPageWidth(page)).toBeCloseTo(fittedWidth, 0);
      // …and the text takes the same share of the page as when it was typed.
      expectSameBox(await boxOnPage(page, saved), inserted);
    });

    test("Keeps a text added on page 3 on page 3 once saved", async ({
      page,
    }) => {
      await goToPage(page, 3);
      const editor = await addText(page, { x: 0.3, y: 0.2 }, "Page 3 note", {
        pageNumber: 3,
      });
      const inserted = await boxOnPage(page, editor, 3);

      const saved = await saveAnnotations(page, "freeTextAnnotation", 3);
      await expect(saved).toHaveText("Page 3 note");
      expectSameBox(await boxOnPage(page, saved, 3), inserted);
      await expect(
        pdfPage(page, 1).locator(".annotationLayer .freeTextAnnotation"),
      ).toHaveCount(0);
    });

    test("Writes a new text in the size and colour chosen in the toolbar, and keeps them once saved", async ({
      page,
    }) => {
      const style = { size: 20, colour: "#ff0000" };
      const editor = await addText(page, { x: 0.3, y: 0.2 }, "Styled note", {
        style,
      });
      await expectTextStyle(page, editor, style);

      const saved = await saveAnnotations(page, "freeTextAnnotation");
      await expect(saved).toHaveText("Styled note");

      // With the Text tool on again, pdf.js turns the saved text back into
      // a text box, in the size and colour read from the saved PDF.
      await turnOnTextTool(page);
      const reopened = pdfPage(page).locator(".freeTextEditor", {
        hasText: "Styled note",
      });
      await expectTextStyle(page, reopened, style);
    });

    test("Gives the selected text, and the next ones, the size and colour chosen in the toolbar", async ({
      page,
    }) => {
      const first = await addText(page, { x: 0.3, y: 0.2 }, "First note");
      // Before any choice, the text is written as the toolbar shows…
      await expect(page.getByLabel("Font size")).toHaveValue("10");
      await expect(page.getByLabel("Text colour")).toHaveValue("#000000");
      await expectTextStyle(page, first, { size: 10, colour: "#000000" });

      // …a choice changes the text still selected once validated…
      const style = { size: 28, colour: "#0000ff" };
      await expect(first).toHaveClass(/selectedEditor/);
      await chooseTextStyle(page, style);
      await expectTextStyle(page, first, style);

      // …and the next texts are written in the same style.
      const second = await writeText(page, { x: 0.3, y: 0.5 }, "Second note");
      await expectTextStyle(page, second, style);
    });

    test("Still shows the size and colour of the next text after switching tools", async ({
      page,
    }) => {
      const style = { size: 28, colour: "#0000ff" };
      await turnOnTextTool(page);
      await chooseTextStyle(page, style);

      // Signature tool on, then Text again: the toolbar is drawn anew…
      const signatureMode = page.getByRole("button", {
        name: "Signature",
        exact: true,
      });
      await signatureMode.click();
      await expect(signatureMode).toHaveAttribute("aria-pressed", "true");
      await turnOnTextTool(page);

      // …and still shows the style the next text is written in.
      await expect(page.getByLabel("Font size")).toHaveValue("28");
      await expect(page.getByLabel("Text colour")).toHaveValue("#0000ff");
      const text = await writeText(page, { x: 0.3, y: 0.2 }, "After switch");
      await expectTextStyle(page, text, style);
    });

    test("Shows the size and colour of the text selected", async ({ page }) => {
      const first = await addText(page, { x: 0.3, y: 0.2 }, "Default note");
      const second = await writeText(page, { x: 0.3, y: 0.5 }, "Styled note");
      // The second text, still selected, takes this style.
      await chooseTextStyle(page, { size: 28, colour: "#ff0000" });

      await first.click();
      await expect(first).toHaveClass(/selectedEditor/);
      await expect(page.getByLabel("Font size")).toHaveValue("10");
      await expect(page.getByLabel("Text colour")).toHaveValue("#000000");

      await second.click();
      await expect(second).toHaveClass(/selectedEditor/);
      await expect(page.getByLabel("Font size")).toHaveValue("28");
      await expect(page.getByLabel("Text colour")).toHaveValue("#ff0000");
    });
  });

  test.describe("Signature", () => {
    test("New signature opens the window, with an empty box hidden on the page", async ({
      page,
    }) => {
      await openSignatureWindow(page);

      const box = pdfPage(page).locator(".signatureEditor");
      await expect(box).toHaveCount(1);
      await expect(box).toBeHidden();
      await expect(dropZone(page)).toBeVisible();
      await expect(addSignatureButton(page)).toBeDisabled();
    });

    const closings: Record<string, (page: Page) => Promise<void>> = {
      "The Cancel button": (page) =>
        signatureWindow(page).getByRole("button", { name: "Cancel" }).click(),
      "The close button": (page) =>
        signatureWindow(page).getByRole("button", { name: "Close" }).click(),
      "The Escape key": (page) => page.keyboard.press("Escape"),
    };
    for (const [closing, close] of Object.entries(closings)) {
      test(`${closing} closes the window and removes the empty box`, async ({
        page,
      }) => {
        await openSignatureWindow(page);
        await choosePhoto(page, await photo(page, "signature"));
        await expect(signaturePreview(page)).toBeVisible();

        await close(page);
        await expect(signatureWindow(page)).toBeHidden();
        await expect(pdfPage(page).locator(".signatureEditor")).toHaveCount(0);

        // The window opens empty for the next signature.
        await page.getByRole("button", { name: "New signature" }).click();
        await expect(dropZone(page)).toBeVisible();
        await expect(signaturePreview(page)).toBeHidden();
        await expect(addSignatureButton(page)).toBeDisabled();
      });
    }

    test("Adds the signature from a photo, described for screen readers, and keeps it once saved", async ({
      page,
    }) => {
      const editor = await addSignature(page);
      await expect(editor).toHaveAttribute(
        "aria-description",
        /Signé par Prénom Nom/,
      );

      const saved = await saveAnnotations(page, "stampAnnotation");
      // In the saved PDF, the description is the image's alternative text.
      await expect(saved).toHaveAttribute("role", "img");
      await expect(saved).toHaveAccessibleName("Signé par Prénom Nom");
    });

    test("Refuses a file that is not an image, and a photo without ink", async ({
      page,
    }) => {
      await openSignatureWindow(page);

      await choosePhoto(page, {
        name: "notes.txt",
        mimeType: "text/plain",
        buffer: Buffer.from("Not an image"),
      });
      await expect(
        signatureWindow(page).getByText("This image cannot be read."),
      ).toBeVisible();
      await expect(addSignatureButton(page)).toBeDisabled();

      await choosePhoto(page, await photo(page, "blank"));
      await expect(
        signatureWindow(page).getByText("No signature found in this image."),
      ).toBeVisible();
      await expect(addSignatureButton(page)).toBeDisabled();
    });

    test("Reset brings back the drop zone", async ({ page }) => {
      await openSignatureWindow(page);
      await choosePhoto(page, await photo(page, "signature"));
      await expect(signaturePreview(page)).toBeVisible();
      await expect(addSignatureButton(page)).toBeEnabled();

      await signatureWindow(page)
        .getByRole("button", { name: "Reset" })
        .click();
      await expect(signaturePreview(page)).toBeHidden();
      await expect(dropZone(page)).toBeVisible();
      await expect(addSignatureButton(page)).toBeDisabled();
    });

    test("Ignores a photo cancelled while it is being processed", async ({
      page,
    }) => {
      await openSignatureWindow(page);
      // Hold the reading of the photo until the test lets it go.
      await page.evaluate(() => {
        const read = window.createImageBitmap.bind(window);
        window.createImageBitmap = (image: ImageBitmapSource) =>
          new Promise<ImageBitmap>((resolve) => {
            window.releasePhoto = () => resolve(read(image));
          });
      });
      await choosePhoto(page, await photo(page, "signature"));
      await expect(
        signatureWindow(page).getByText("Processing your signature…"),
      ).toBeVisible();

      // Cancel of the processing zone, not the window's.
      await signatureWindow(page)
        .locator(".pdf-editor-signature__box")
        .getByRole("button", { name: "Cancel" })
        .click();
      await expect(dropZone(page)).toBeVisible();

      // The photo is read after all: the window must not show it.
      await page.evaluate(() => window.releasePhoto!());
      await page.waitForTimeout(500);
      await expect(signaturePreview(page)).toBeHidden();
      await expect(addSignatureButton(page)).toBeDisabled();
    });

    test("A photo dropped on the window does not land in the PDF", async ({
      page,
    }) => {
      await openSignatureWindow(page);
      const file = await photo(page, "signature");

      // Dropped outside the drop zone (on the title), then in it…
      await dropFile(
        page,
        signatureWindow(page).getByRole("heading", { name: "New signature" }),
        file,
      );
      await dropFile(page, dropZone(page), file);
      // …only the drop zone takes it…
      await expect(signaturePreview(page)).toBeVisible();
      // …and pdf.js, which pastes any image dropped in the page as an
      // image annotation, never gets it.
      await expect(page.locator(".stampEditor")).toHaveCount(0);
    });

    test("Places the new signature on the page in view", async ({ page }) => {
      await goToPage(page, 3);
      await addSignature(page, 3);
      await expect(pdfPage(page, 1).locator(".signatureEditor")).toHaveCount(0);
    });

    for (const rotation of ROTATIONS) {
      test(`Turns a signature added on a page rotated by ${rotation}° with the page once saved`, async ({
        page,
      }) => {
        await rotatePages(page, rotation);
        const editor = await addSignature(page);
        const inserted = await boxOnPage(page, editor);

        const saved = await saveAnnotations(page, "stampAnnotation");
        await expectUprightPages(page);
        expectSameBox(
          await boxOnPage(page, saved),
          unrotate(inserted, rotation),
        );
      });
    }

    test("Keeps the place and size of a signature added on a zoomed page once saved", async ({
      page,
    }) => {
      const fittedWidth = await zoomIn(page);
      const editor = await addSignature(page);
      const inserted = await boxOnPage(page, editor);

      const saved = await saveAnnotations(page, "stampAnnotation");
      await expect.poll(() => drawnPageWidth(page)).toBeCloseTo(fittedWidth, 0);
      expectSameBox(await boxOnPage(page, saved), inserted);
    });
  });
});
