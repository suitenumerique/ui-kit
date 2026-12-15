import { test, expect } from "@playwright/experimental-ct-react";
import { TestFilePreview } from "../helpers/mount-preview";
import { pdfFile } from "../helpers/fixtures";
import { waitForPdfReady } from "../helpers/pdf-helpers";
import {
  hideSignatureButton,
  savedSignature,
  signatureTool,
} from "../helpers/signature-helpers";

// FilePreview lazy-loads PdfEditor: the editor code is a separate chunk,
// fetched the first time the edition mode is turned on.
const EDITOR_CHUNK = /\/PdfEditor-[\w-]+\.js$/;

test.describe("PDF edition mode", () => {
  test("Keeps the preview on screen while the editor code loads", async ({
    mount,
    page,
  }) => {
    // Hold the editor's lazy chunk until the test releases it: on a test
    // machine it arrives too fast to tell the two behaviours apart.
    let release!: () => void;
    const released = new Promise<void>((resolve) => (release = resolve));
    await page.route(EDITOR_CHUNK, async (route) => {
      await released;
      await route.continue();
    });

    await mount(<TestFilePreview files={[pdfFile]} />);
    await waitForPdfReady(page);

    const chunkRequested = page.waitForRequest(EDITOR_CHUNK);
    await page.getByRole("button", { name: "Edit" }).click();
    await chunkRequested;

    // The toggle runs in a transition, so React keeps the preview until the
    // editor is ready. Without it, Suspense would show its empty fallback.
    await expect(page.locator(".pdf-preview")).toBeVisible();

    release();
    await expect(
      page.locator(".pdfViewer .page canvas").first(),
    ).toBeVisible({ timeout: 10000 });
    await expect(page.locator(".pdf-preview")).not.toBeAttached();
  });

  test("Keeps the Done button in view when the information panel opens", async ({
    mount,
    page,
  }) => {
    test.slow();
    await mount(<TestFilePreview files={[pdfFile]} />);
    await waitForPdfReady(page);
    await page.getByRole("button", { name: "Edit" }).click();
    const done = page.getByRole("button", { name: "Done" });
    await expect(done).toBeEnabled({ timeout: 30000 });

    await page.getByRole("button", { name: "Information" }).click();
    const panel = page.locator(".file-preview-sidebar");
    await expect(async () => {
      const { x, width } = (await done.boundingBox())!;
      const panelLeft = (await panel.boundingBox())!.x;
      expect(panelLeft).toBeLessThan(page.viewportSize()!.width);
      expect(x + width).toBeLessThanOrEqual(panelLeft);
    }).toPass({ timeout: 5000 });
  });

  test("Gives the app's saved signatures to the editor, and tells the app which one to hide", async ({
    mount,
    page,
  }) => {
    // The preview, then the editor: WebKit needs time when busy.
    test.slow();
    const hidden: string[] = [];
    await mount(
      <TestFilePreview
        files={[pdfFile]}
        savedSignatures={[
          {
            id: "signature-a",
            label: "Signature 1",
            src: "storybook/signatures/signature-1.svg",
          },
          {
            id: "signature-b",
            label: "Signature 2",
            src: "storybook/signatures/signature-2.svg",
          },
        ]}
        onHideSignature={(id) => hidden.push(id)}
      />,
    );
    await waitForPdfReady(page);
    await page.getByRole("button", { name: "Edit" }).click();
    await expect(signatureTool(page)).toBeEnabled({ timeout: 30000 });
    await signatureTool(page).click();
    await expect(savedSignature(page, 1)).toBeVisible();

    await savedSignature(page, 2).hover();
    await hideSignatureButton(page, 2).click();
    await expect.poll(() => hidden).toEqual(["signature-b"]);
    // The app decides: until it takes the signature off, the menu shows it.
    await expect(savedSignature(page, 2)).toBeVisible();
  });
});
