import { test, expect } from "@playwright/experimental-ct-react";
import type { Locator, Page } from "@playwright/test";
import { TestFilePreview } from "../helpers/mount-preview";
import { pdfFile, pdfLinksFile } from "../helpers/fixtures";
import {
  clickExternalLinkAndWaitForModal,
  expectActiveThumbnail,
  getDisclaimerModal,
  getInternalLink,
  getPageInput,
  openSidebar,
} from "../helpers/pdf-helpers";

declare global {
  interface Window {
    /* Frames without the page or the note (see "Shows the pages…"). */
    blankFrames: number;
  }
}

/*
  Reading and editing are two viewers of the same preview: going from one to
  the other must not move the document, nor load the PDF again.
*/

/* Pages are drawn slowly when several browsers test side by side. */
const PAGE_DRAWING_TIMEOUT = 30_000;

/** A page in the viewer used to read (react-pdf). */
const readPage = (page: Page, pageNumber: number) =>
  page.locator(
    `.pdf-preview__container .react-pdf__Page[data-page-number="${pageNumber}"]`,
  );

/** The same page in the editor (pdf.js). */
const editedPage = (page: Page, pageNumber: number) =>
  page.locator(`.pdfViewer .page[data-page-number="${pageNumber}"]`);

/**
 * Waits until `pdfPage` is drawn, and the copy of the previous pages is gone:
 * it is over them until then (see previousPages.ts).
 */
const waitForPage = async (pdfPage: Locator) => {
  await expect(pdfPage.locator("canvas").first()).toBeVisible({
    timeout: PAGE_DRAWING_TIMEOUT,
  });
  await expect(
    pdfPage.page().locator(".pdf-preview__previous-pages > *"),
  ).toHaveCount(0, { timeout: PAGE_DRAWING_TIMEOUT });
};

/** The Edit button of the header: goes from reading to editing, and back. */
const switchMode = (page: Page) =>
  page.getByRole("button", { name: "Edit", exact: true }).click();

const startEditing = async (page: Page, pageNumber = 1) => {
  await switchMode(page);
  await waitForPage(editedPage(page, pageNumber));
  await expect(readPage(page, pageNumber)).toHaveCount(0);
  await expect(doneButton(page)).toBeEnabled({ timeout: PAGE_DRAWING_TIMEOUT });
};

const stopEditing = async (page: Page, pageNumber = 1) => {
  await switchMode(page);
  await waitForPage(readPage(page, pageNumber));
  await expect(editedPage(page, pageNumber)).toHaveCount(0);
};

const doneButton = (page: Page) =>
  page.getByRole("button", { name: "Done", exact: true });

/** Clicks "Done", which saves the annotations and goes back to reading. */
const finishEditing = async (page: Page, pageNumber = 1) => {
  await doneButton(page).click();
  // Saved PDF or not, the pages shown are copies until the viewer drew them.
  await expect(page.locator(".pdfViewer")).toHaveCount(0, {
    timeout: PAGE_DRAWING_TIMEOUT,
  });
  await waitForPage(readPage(page, pageNumber));
  await expect(
    page.getByRole("button", { name: "Edit", exact: true }),
  ).toHaveAttribute("aria-pressed", "false");
};

/** Types `content` in the middle of the visible part of the page. */
const addText = async (page: Page, content: string, pageNumber = 1) => {
  const textTool = page.getByRole("button", { name: "Text", exact: true });
  await textTool.click();
  await expect(textTool).toHaveAttribute("aria-pressed", "true");
  const layer = editedPage(page, pageNumber).locator(".annotationEditorLayer");
  await expect(layer).toBeVisible({ timeout: PAGE_DRAWING_TIMEOUT });
  const { x, y, width, height } = await boxOf(page.locator(".pdf-editor"));
  await page.mouse.click(x + width / 2, y + height / 2);
  await expect(page.locator(".freeTextEditor .internal:focus")).toBeAttached();
  await page.keyboard.type(content);
  await page.keyboard.press("Escape");
  await expect(
    page.locator(".freeTextEditor .internal", { hasText: content }),
  ).toBeVisible();
};

const zoomIn = (page: Page) =>
  page.getByRole("button", { name: "Zoom in" }).click();

const boxOf = async (target: Locator) => (await target.boundingBox())!;

/** The same place and size on screen, to the pixel. */
const expectSamePlace = async (
  target: Locator,
  expected: { x: number; y: number; width: number; height: number },
) =>
  expect(async () => {
    const box = await boxOf(target);
    for (const key of ["x", "y", "width", "height"] as const) {
      expect(
        Math.abs(box[key] - expected[key]),
        `${key}: ${box[key]}, ${expected[key]} expected`,
      ).toBeLessThanOrEqual(1);
    }
  }).toPass({ timeout: 10_000 });

/**
 * Opens the thumbnails, zooms to 150 % and scrolls to the middle of page 3.
 * Returns the box of the page on screen.
 */
const goToMiddleOfPage3 = async (page: Page) => {
  await openSidebar(page);
  await zoomIn(page);
  await zoomIn(page);
  const firstPage = readPage(page, 1);
  await expect.poll(async () => (await boxOf(firstPage)).width).toBe(1200);
  const { height } = await boxOf(firstPage);
  await page
    .locator(".pdf-preview__container .ReactVirtualized__Grid")
    .evaluate((grid, top) => grid.scrollTo({ top }), height * 2.4);
  await waitForPage(readPage(page, 3));
  await expect(getPageInput(page)).toHaveValue("3");
  return boxOf(readPage(page, 3));
};

/** What stays on screen around the pages. */
const expectSameBars = async (page: Page) => {
  await expect(getPageInput(page)).toHaveValue("3");
  await expectActiveThumbnail(page, 3);
  await expect(page.locator('[data-thumb-page="3"]')).toBeInViewport();
};

test.describe("PDF preview, from reading to editing and back", () => {
  // Two viewers, one after the other: the test gets 3 × the time.
  test.slow();

  for (const { screen, viewport } of [
    { screen: "a computer", viewport: { width: 1280, height: 720 } },
    { screen: "a phone", viewport: { width: 390, height: 844 } },
  ]) {
    test(`Does not move the top of the document, on ${screen}`, async ({
      mount,
      page,
    }) => {
      await page.setViewportSize(viewport);
      await mount(<TestFilePreview files={[pdfFile]} />);
      await waitForPage(readPage(page, 1));
      const place = await boxOf(readPage(page, 1));

      await startEditing(page);
      await expectSamePlace(editedPage(page, 1), place);
      await stopEditing(page);
      await expectSamePlace(readPage(page, 1), place);
    });
  }

  test("Keeps the place, the zoom, the page number and the thumbnails", async ({
    mount,
    page,
  }) => {
    await mount(<TestFilePreview files={[pdfFile]} />);
    await waitForPage(readPage(page, 1));
    const place = await goToMiddleOfPage3(page);

    await startEditing(page, 3);
    await expectSamePlace(editedPage(page, 3), place);
    await expectSameBars(page);

    await stopEditing(page, 3);
    await expectSamePlace(readPage(page, 3), place);
    await expectSameBars(page);

    // Moving in the editor counts too.
    await startEditing(page, 3);
    // Not click(): it scrolls the list first, which ignores the clicks while
    // it scrolls.
    await page.locator('[data-thumb-page="5"]').dispatchEvent("click");
    await waitForPage(editedPage(page, 5));
    await expect(getPageInput(page)).toHaveValue("5");
    const newPlace = await boxOf(editedPage(page, 5));
    await stopEditing(page, 5);
    await expectSamePlace(readPage(page, 5), newPlace);
    await expect(getPageInput(page)).toHaveValue("5");
  });

  test("Keeps the page number when two pages are in view", async ({
    mount,
    page,
  }) => {
    await mount(<TestFilePreview files={[pdfFile]} />);
    await waitForPage(readPage(page, 1));
    const { height } = await boxOf(readPage(page, 1));
    // The end of page 3 at the top, page 4 in the middle and below.
    await page
      .locator(".pdf-preview__container .ReactVirtualized__Grid")
      .evaluate((grid, top) => grid.scrollTo({ top }), (height + 16) * 3 - 200);
    await waitForPage(readPage(page, 4));
    await expect(getPageInput(page)).toHaveValue("4");

    await startEditing(page, 4);
    await expect(getPageInput(page)).toHaveValue("4");
    await stopEditing(page, 4);
    await expect(getPageInput(page)).toHaveValue("4");
  });

  test("Goes back to reading at the same place when Done is clicked, with the annotations", async ({
    mount,
    page,
  }) => {
    await mount(<TestFilePreview files={[pdfFile]} />);
    await waitForPage(readPage(page, 1));
    const place = await goToMiddleOfPage3(page);
    await startEditing(page, 3);
    await addText(page, "Saved note", 3);

    await finishEditing(page, 3);
    await expectSamePlace(readPage(page, 3), place);
    await expectSameBars(page);
    await expect(readPage(page, 3).locator(".freeTextAnnotation")).toHaveText(
      "Saved note",
      { timeout: PAGE_DRAWING_TIMEOUT },
    );

    // The editor opens the saved PDF too.
    await startEditing(page, 3);
    await expectSamePlace(editedPage(page, 3), place);
    await expect(editedPage(page, 3).locator(".freeTextAnnotation")).toHaveText(
      "Saved note",
      { timeout: PAGE_DRAWING_TIMEOUT },
    );
  });

  test("Shows the pages and the new annotation all along when Done is clicked", async ({
    mount,
    page,
  }) => {
    await mount(<TestFilePreview files={[pdfFile]} />);
    await waitForPage(readPage(page, 1));
    await startEditing(page);
    await addText(page, "New note");

    // Looks at each frame, from the click to the saved PDF.
    await page.evaluate(() => {
      const isDrawn = () =>
        [
          ...document.querySelectorAll<HTMLCanvasElement>(
            '[data-page-number="1"] canvas',
          ),
        ].some((canvas) => canvas.width && canvas.checkVisibility());
      const hasNote = () =>
        [
          ...document.querySelectorAll(".freeTextEditor, .freeTextAnnotation"),
        ].some((note) => note.textContent?.includes("New note"));
      window.blankFrames = 0;
      const look = () => {
        if (!isDrawn() || !hasNote()) window.blankFrames++;
        requestAnimationFrame(look);
      };
      look();
    });
    await finishEditing(page);
    await expect(readPage(page, 1).locator(".freeTextAnnotation")).toBeAttached(
      { timeout: PAGE_DRAWING_TIMEOUT },
    );
    expect(await page.evaluate(() => window.blankFrames)).toBe(0);
  });

  test("Downloads the PDF once, and shares the worker and its assets", async ({
    mount,
    page,
  }) => {
    const downloads: string[] = [];
    page.on("request", (request) => {
      const url = request.url();
      if (/\.pdf$|pdf\.worker|\/(cmaps|standard_fonts|wasm|iccs)\//.test(url))
        downloads.push(new URL(url).pathname);
    });
    const workers: string[] = [];
    page.on("worker", (worker) => workers.push(worker.url()));

    await mount(<TestFilePreview files={[pdfFile]} />);
    await waitForPage(readPage(page, 1));
    const toRead = [...downloads];
    expect(toRead.filter((path) => path.endsWith("/pv_cm.pdf"))).toHaveLength(1);
    expect(workers).toHaveLength(1);

    await startEditing(page);
    await stopEditing(page);
    await startEditing(page);
    // Nothing to save: the PDF stays the same.
    await finishEditing(page);
    expect(downloads).toEqual(toRead);
    expect(workers).toHaveLength(1);
  });

  for (const button of ["Cancel", "Edit"]) {
    test(`Forgets the annotations when the editor is left with ${button}`, async ({
      mount,
      page,
    }) => {
      const workers: string[] = [];
      page.on("worker", (worker) => workers.push(worker.url()));
      await mount(<TestFilePreview files={[pdfFile]} />);
      await waitForPage(readPage(page, 1));
      await startEditing(page);
      await addText(page, "Left note");

      await page.getByRole("button", { name: button, exact: true }).click();
      await expect(page.locator(".pdfViewer")).toHaveCount(0);
      await waitForPage(readPage(page, 1));
      await expect(page.getByText("Left note")).toHaveCount(0);
      // Nothing was saved: it is still the first PDF.
      expect(workers).toHaveLength(1);

      await startEditing(page);
      await expect(page.locator(".freeTextEditor")).toHaveCount(0);

      // Nor is it saved with the next one.
      await addText(page, "Kept note");
      await finishEditing(page);
      const saved = readPage(page, 1).locator(".freeTextAnnotation");
      await expect(saved).toHaveCount(1, { timeout: PAGE_DRAWING_TIMEOUT });
      await expect(saved).toHaveText("Kept note");
    });
  }

  test("Fits the pages to the screen of a phone, turned or not", async ({
    mount,
    page,
  }) => {
    const portrait = { width: 390, height: 844 };
    const landscape = { width: 844, height: 390 };
    // pdf.js rounds the width of its pages.
    const expectWidth = (pdfPage: Locator, width: number) =>
      expect
        .poll(async () => Math.abs((await boxOf(pdfPage)).width - width))
        .toBeLessThanOrEqual(1);

    await page.setViewportSize(portrait);
    await mount(<TestFilePreview files={[pdfFile]} />);
    await waitForPage(readPage(page, 1));
    await expectWidth(readPage(page, 1), 358);
    await page.setViewportSize(landscape);
    await expectWidth(readPage(page, 1), 800);

    await startEditing(page);
    await expectWidth(editedPage(page, 1), 800);
    await page.setViewportSize(portrait);
    await expectWidth(editedPage(page, 1), 358);
  });

  test("Keeps the links working in the editor", async ({ mount, page }) => {
    await mount(<TestFilePreview files={[pdfLinksFile]} />);
    await waitForPage(readPage(page, 1));
    await startEditing(page);

    const modal = await clickExternalLinkAndWaitForModal(page);
    await modal.getByRole("button", { name: "Cancel" }).click();
    await expect(modal).not.toBeAttached();

    await getInternalLink(page).click({ force: true });
    await expect(getPageInput(page)).toHaveValue("3");
    await expect(editedPage(page, 3)).toBeInViewport();
    await expect(getDisclaimerModal(page)).not.toBeAttached();
  });

  test("Keeps the links and the text selection working in the viewer, after editing", async ({
    mount,
    page,
  }) => {
    await mount(<TestFilePreview files={[pdfLinksFile]} />);
    await waitForPage(readPage(page, 1));
    await startEditing(page);
    await stopEditing(page);

    // Dragging the mouse over the title selects it.
    const title = readPage(page, 1)
      .locator(".textLayer")
      .getByText("PDF Links Test");
    const { x, y, width, height } = await boxOf(title);
    await page.mouse.move(x + 1, y + height / 2);
    await page.mouse.down();
    await page.mouse.move(x + width - 1, y + height / 2, { steps: 5 });
    await page.mouse.up();
    expect(await page.evaluate(() => String(getSelection()))).toContain(
      "Links",
    );

    const modal = await clickExternalLinkAndWaitForModal(page);
    await modal.getByRole("button", { name: "Cancel" }).click();
    await getInternalLink(page).click({ force: true });
    await expect(getPageInput(page)).toHaveValue("3");
  });
});
