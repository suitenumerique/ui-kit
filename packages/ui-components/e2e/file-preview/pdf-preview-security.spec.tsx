import { test, expect } from "@playwright/experimental-ct-react";
import type { Page } from "@playwright/test";
import { TestFilePreview } from "../helpers/mount-preview";
import { pdfJsFile, pdfJsLinkFile } from "../helpers/fixtures";
import { waitForPdfReady } from "../helpers/pdf-helpers";

/* The same PDFs, in the viewer then in the editor. */
const MODES = [
  { mode: "viewer", pages: ".react-pdf__Page", open: waitForPdfReady },
  {
    mode: "editor",
    pages: ".pdfViewer .page",
    open: async (page: Page) => {
      // The viewer, then the editor: WebKit needs time when busy.
      test.slow();
      await waitForPdfReady(page);
      await page.getByRole("button", { name: "Edit" }).click();
      await expect(page.locator(".pdfViewer .page canvas")).toBeVisible({
        timeout: 30000,
      });
      // pdf.js is ready to edit: the PDF is loaded and shown for good.
      await expect(page.getByRole("button", { name: "Done" })).toBeEnabled({
        timeout: 30000,
      });
    },
  },
];

for (const { mode, pages, open } of MODES) {
  test.describe(`PDF Security, in the ${mode}`, () => {
    test("Does not execute JavaScript embedded in a PDF OpenAction", async ({
      mount,
      page,
    }) => {
      let alertFired = false;
      page.on("dialog", async (dialog) => {
        alertFired = true;
        await dialog.dismiss();
      });

      await mount(<TestFilePreview files={[pdfJsFile]} />);
      await expect(page.locator(".pdf-preview")).toBeVisible({
        timeout: 10000,
      });
      await open(page);

      await page.waitForTimeout(1000);

      expect(alertFired).toBe(false);
      await expect(page.locator(pages).first()).toBeVisible();
    });

    test("Blocks javascript: URI links and does not show disclaimer modal", async ({
      mount,
      page,
    }) => {
      let alertFired = false;
      page.on("dialog", async (dialog) => {
        alertFired = true;
        await dialog.dismiss();
      });

      await mount(<TestFilePreview files={[pdfJsLinkFile]} />);
      await expect(page.locator(".pdf-preview")).toBeVisible({
        timeout: 10000,
      });
      await open(page);

      const annotationLinks = page.locator(
        ".annotationLayer section.linkAnnotation a",
      );
      await expect(annotationLinks).toHaveCount(0, { timeout: 5000 });
      // A link added late would be missed above.
      await page.waitForTimeout(1000);
      await expect(annotationLinks).toHaveCount(0);

      expect(alertFired).toBe(false);
    });
  });
}
