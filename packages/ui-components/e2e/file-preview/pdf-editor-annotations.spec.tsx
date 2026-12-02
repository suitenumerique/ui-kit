import { test, expect } from "@playwright/experimental-ct-react";
import type { Locator, Page } from "@playwright/test";
import { PdfEditor } from "../../src/components/preview/viewers/pdf-editor/PdfEditor";

// 9 A4 portrait pages, without any annotation.
const PDF = "storybook/preview-files/pv_cm.pdf";
const WORKER = "/pdf.worker.mjs";

/*
  An 80 × 40 PNG, red on its left half and blue on its right half. Wider
  than tall, it shows a quarter turn; with two colours, a half turn too.
*/
const IMAGE = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAFAAAAAoCAIAAADmAupWAAAAR0lEQVR42u3PMQ0AAAgDMKRMCv4vJOECniY10JrkRXpelLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCw8K0FB2IQ0/90aFUAAAAASUVORK5CYII=",
  "base64",
);

/*
  A saved annotation is placed from the box it was added in, minus that
  box's padding and border: measured on the page, the two stay within
  0.6 % of it. 1 % leaves a margin, while an annotation saved in the
  wrong place, or not turned with the page, is off by a tenth of the page
  or more.
*/
const TOLERANCE = 0.01;

type Point = { x: number; y: number };
type Box = Point & { width: number; height: number };
type Rotation = 90 | 180 | 270;

const ROTATIONS: Rotation[] = [90, 180, 270];

const firstPage = (page: Page) => page.locator('.page[data-page-number="1"]');

/*
  The drawn page, without the border pdf.js puts around each page: that
  border keeps the same size in pixels at every zoom, so measuring against
  it would shift the boxes when the zoom changes.
*/
const drawnPage = (page: Page) => firstPage(page).locator(".canvasWrapper");

const drawnPageWidth = async (page: Page) =>
  (await drawnPage(page).boundingBox())!.width;

const pageShape = async (page: Page) => {
  const { width, height } = (await drawnPage(page).boundingBox())!;
  return width > height ? "landscape" : "portrait";
};

/** Rotation of the first page, as pdf.js shows it: "0", "90"… */
const pageRotation = (page: Page) => firstPage(page).locator(".textLayer");

/** Scroll position of the element pdf.js scrolls: the parent of .pdfViewer. */
const scrollPosition = (page: Page) =>
  page
    .locator(".pdfViewer")
    .locator("..")
    .evaluate((el) => ({ top: el.scrollTop, left: el.scrollLeft }));

/** Box of `target` on screen, as fractions of the drawn first page. */
const boxOnPage = async (page: Page, target: Locator): Promise<Box> => {
  const pageBox = (await drawnPage(page).boundingBox())!;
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

/** Turn the pages clockwise by `rotation` with the toolbar buttons. */
const rotatePages = async (page: Page, rotation: Rotation) => {
  const buttons = {
    90: ["Rotation right"],
    180: ["Rotation right", "Rotation right"],
    270: ["Rotation left"],
  }[rotation];
  for (const name of buttons) {
    await page.getByRole("button", { name }).click();
  }
  await expect(pageRotation(page)).toHaveAttribute(
    "data-main-rotation",
    String(rotation),
  );
};

/** Zoom in twice. Returns the width of the page before zooming. */
const zoomIn = async (page: Page) => {
  const fittedWidth = await drawnPageWidth(page);
  const zoomInButton = page.getByRole("button", { name: "Zoom in" });
  await zoomInButton.click();
  await zoomInButton.click();
  await expect
    .poll(() => drawnPageWidth(page))
    .toBeGreaterThan(fittedWidth * 1.5);
  return fittedWidth;
};

/**
 * Add a text box on the first page, at `at` (fractions of the page), and
 * validate it. Returns the text box.
 */
const addText = async (page: Page, at: Point, content: string) => {
  const textMode = page.getByRole("button", { name: "Text" });
  await textMode.click();
  await expect(textMode).toHaveAttribute("aria-pressed", "true");

  const layer = firstPage(page).locator(".annotationEditorLayer");
  const { width, height } = (await layer.boundingBox())!;
  await layer.click({ position: { x: width * at.x, y: height * at.y } });
  const textInput = page.locator(".freeTextEditor .internal");
  await expect(textInput).toBeFocused();
  await page.keyboard.type(content);
  // Escape validates the text, as clicking outside the box would.
  await page.keyboard.press("Escape");
  await expect(textInput).toHaveText(content);

  return page.locator(".freeTextEditor");
};

/** Add IMAGE through the file picker. Returns the image box. */
const addImage = async (page: Page) => {
  const imageMode = page.getByRole("button", { name: "Image (stamp)" });
  await imageMode.click();
  await expect(imageMode).toHaveAttribute("aria-pressed", "true");

  const fileChooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Add image" }).click();
  await (
    await fileChooser
  ).setFiles({ name: "stamp.png", mimeType: "image/png", buffer: IMAGE });

  // pdf.js puts the image in the middle of the visible part of the pages:
  // with the first page in view, it lands on it.
  const editor = firstPage(page).locator(".stampEditor");
  await expect(editor.locator("canvas")).toBeVisible();
  return editor;
};

/** The middle of the red and blue halves of IMAGE, shown in `box`. */
const imageHalves = (box: Box) => ({
  red: { x: box.x + box.width / 4, y: box.y + box.height / 2 },
  blue: { x: box.x + (box.width * 3) / 4, y: box.y + box.height / 2 },
});

/** Colour of the drawn first page at `point`: "red", "blue" or its rgb value. */
const colourAt = (page: Page, { x, y }: Point) =>
  drawnPage(page)
    .locator("canvas")
    .first()
    .evaluate(
      (canvas: HTMLCanvasElement, [x, y]) => {
        const [r, g, b] = canvas
          .getContext("2d")!
          .getImageData(
            Math.floor(x * canvas.width),
            Math.floor(y * canvas.height),
            1,
            1,
          ).data;
        if (r > 150 && b < 100) return "red";
        if (b > 150 && r < 100) return "blue";
        return `rgb(${r}, ${g}, ${b})`;
      },
      [x, y],
    );

/** Save the annotations and wait for the saved PDF to show one of them. */
const saveAnnotations = async (page: Page, annotationClass: string) => {
  await page.getByRole("button", { name: "Save Annotated PDF" }).click();
  // The PDF has no annotation: one on the page means the saved PDF is shown.
  const saved = firstPage(page).locator(`.annotationLayer .${annotationClass}`);
  await expect(saved).toBeAttached({ timeout: 10000 });
  return saved;
};

/** The viewer is rebuilt for the saved PDF: its pages are upright again. */
const expectUprightPages = (page: Page) =>
  expect(pageRotation(page)).toHaveAttribute("data-main-rotation", "0");

test.beforeEach(async ({ mount, page }) => {
  await mount(<PdfEditor src={PDF} pdfWorkerSrc={WORKER} />);
  // The editing buttons are enabled once pdf.js can edit the document.
  await expect(page.getByRole("button", { name: "Text" })).toBeEnabled({
    timeout: 10000,
  });
});

/*
  The annotation tests below rotate and zoom the pages with these
  controls: checking them first tells a broken control apart from an
  annotation saved in the wrong place.
*/
test.describe("PDF Editor view controls", () => {
  test("Rotation right turns the pages clockwise, back upright after four turns", async ({
    page,
  }) => {
    await expect(pageRotation(page)).toHaveAttribute("data-main-rotation", "0");
    expect(await pageShape(page)).toBe("portrait");

    const rotateRight = page.getByRole("button", { name: "Rotation right" });
    await rotateRight.click();
    await expect(pageRotation(page)).toHaveAttribute("data-main-rotation", "90");
    await expect.poll(() => pageShape(page)).toBe("landscape");

    for (const rotation of ["180", "270", "0"]) {
      await rotateRight.click();
      await expect(pageRotation(page)).toHaveAttribute(
        "data-main-rotation",
        rotation,
      );
    }
    await expect.poll(() => pageShape(page)).toBe("portrait");
  });

  test("Rotation left turns the pages counterclockwise", async ({ page }) => {
    await page.getByRole("button", { name: "Rotation left" }).click();

    await expect(pageRotation(page)).toHaveAttribute("data-main-rotation", "270");
    await expect.poll(() => pageShape(page)).toBe("landscape");
  });

  test("Zoom in enlarges the pages, zoom out brings them back", async ({
    page,
  }) => {
    const fittedWidth = await drawnPageWidth(page);

    await page.getByRole("button", { name: "Zoom in" }).click();
    await expect
      .poll(() => drawnPageWidth(page))
      .toBeGreaterThan(fittedWidth * 1.2);

    await page.getByRole("button", { name: "Zoom out" }).click();
    await expect.poll(() => drawnPageWidth(page)).toBeCloseTo(fittedWidth, 0);
  });

  test("Scroll down and up move the pages by 100 px", async ({ page }) => {
    const { top } = await scrollPosition(page);

    await page.getByRole("button", { name: "Scroll down" }).click();
    await expect
      .poll(async () => (await scrollPosition(page)).top)
      .toBe(top + 100);

    await page.getByRole("button", { name: "Scroll up" }).click();
    await expect.poll(async () => (await scrollPosition(page)).top).toBe(top);
  });

  test("Scroll right and left only move a page wider than the viewer", async ({
    page,
  }) => {
    const scrollRight = page.getByRole("button", { name: "Scroll right" });

    // Fitted to the width, the page leaves nothing to scroll sideways.
    await scrollRight.click();
    expect((await scrollPosition(page)).left).toBe(0);

    await zoomIn(page);
    const { left } = await scrollPosition(page);
    await scrollRight.click();
    await expect
      .poll(async () => (await scrollPosition(page)).left)
      .toBe(left + 100);

    await page.getByRole("button", { name: "Scroll left" }).click();
    await expect.poll(async () => (await scrollPosition(page)).left).toBe(left);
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
        expectSameBox(await boxOnPage(page, saved), unrotate(inserted, rotation));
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
  });

  test.describe("Image", () => {
    for (const rotation of ROTATIONS) {
      test(`Turns an image added on a page rotated by ${rotation}° with the page once saved`, async ({
        page,
      }) => {
        await rotatePages(page, rotation);
        const editor = await addImage(page);
        const inserted = await boxOnPage(page, editor);

        const saved = await saveAnnotations(page, "stampAnnotation");

        await expectUprightPages(page);
        // The image stays where it was on the page, turned with it…
        expectSameBox(await boxOnPage(page, saved), unrotate(inserted, rotation));
        await expect(saved).toHaveAttribute(
          "data-main-rotation",
          String((360 - rotation) % 360),
        );
        // …and its pixels turned too: each half shows where the page took it.
        const halves = imageHalves(inserted);
        await expect
          .poll(() => colourAt(page, unrotatePoint(halves.red, rotation)))
          .toBe("red");
        await expect
          .poll(() => colourAt(page, unrotatePoint(halves.blue, rotation)))
          .toBe("blue");
      });
    }

    test("Keeps the place and size of an image added on a zoomed page once saved", async ({
      page,
    }) => {
      const fittedWidth = await zoomIn(page);
      const editor = await addImage(page);
      const inserted = await boxOnPage(page, editor);

      const saved = await saveAnnotations(page, "stampAnnotation");

      await expect.poll(() => drawnPageWidth(page)).toBeCloseTo(fittedWidth, 0);
      expectSameBox(await boxOnPage(page, saved), inserted);
      const halves = imageHalves(inserted);
      await expect.poll(() => colourAt(page, halves.red)).toBe("red");
      await expect.poll(() => colourAt(page, halves.blue)).toBe("blue");
    });
  });
});
