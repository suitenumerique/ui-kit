import { test, expect } from "@playwright/experimental-ct-react";
import { TestFilePreview } from "../helpers/mount-preview";
import { imageFile, pdfFile } from "../helpers/fixtures";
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
  test("Keeps the pages on screen while the editor code loads", async ({
    mount,
    page,
  }) => {
    test.slow();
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

    // The toggle runs in a transition, so React keeps the pages until the
    // editor is ready. Without it, Suspense would show the loading skeleton.
    await expect(
      page.locator(".pdf-preview__container .react-pdf__Page").first(),
    ).toBeVisible();

    release();
    await expect(
      page.locator(".pdfViewer .page canvas").first(),
    ).toBeVisible({ timeout: 10000 });
    // A copy of the pages stays until the editor has drawn its own, which
    // takes WebKit time when busy.
    await expect(
      page.locator(".pdf-preview__container .react-pdf__Page"),
    ).toHaveCount(0, { timeout: 30000 });
    // The editor takes the place of the pages only: the preview stays.
    await expect(page.locator(".pdf-preview")).toBeVisible();
  });

  test("Does not go to another file while editing, with the arrows or the keyboard", async ({
    mount,
    page,
  }) => {
    // The preview, then the editor: WebKit needs time when busy.
    test.slow();
    await mount(
      <TestFilePreview
        files={[imageFile, pdfFile, imageFile]}
        initialIndexFile={1}
      />,
    );
    await waitForPdfReady(page);
    const previous = page.getByRole("button", { name: "Previous" });
    const next = page.getByRole("button", { name: "Next" });
    await expect(previous).toBeEnabled();
    await expect(next).toBeEnabled();

    const edit = page.getByRole("button", { name: "Edit" });
    await edit.click();
    const textTool = page.getByRole("button", { name: "Text", exact: true });
    await expect(textTool).toBeEnabled({ timeout: 30000 });
    await expect(previous).toHaveCount(0);
    await expect(next).toHaveCount(0);

    // In a text box, the arrow keys move the cursor.
    await textTool.click();
    await page
      .locator('.page[data-page-number="1"] .annotationEditorLayer')
      .click();
    const text = page.locator(".freeTextEditor .internal");
    await expect(text).toBeFocused();
    await page.keyboard.type("ac");
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.type("b");
    await expect(text).toHaveText("abc");
    await page.keyboard.press("Escape");
    await page.keyboard.press("ArrowRight");
    await expect(page.locator(".pdf-editor")).toBeVisible();

    // Back to reading, so are the arrows.
    await edit.click();
    await waitForPdfReady(page);
    await next.click();
    await expect(page.locator(".pdf-preview")).toHaveCount(0);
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
