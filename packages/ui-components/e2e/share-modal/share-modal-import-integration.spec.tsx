import { test, expect } from "@playwright/experimental-ct-react";
import type { Page } from "@playwright/test";
import { TestShareModal } from "../helpers/mount-share-modal";

const calls = (page: Page) =>
  page.evaluate(() => window.__shareModalCalls ?? []);

const importModalDescription = (page: Page) =>
  page.getByText(
    "Upload a CSV or XLSX file with your contacts, or start from our template.",
  );

const openImportModalAndUpload = async (page: Page) => {
  await page.getByRole("button", { name: "More actions" }).click();
  await page.getByRole("menuitem", { name: "Import contacts" }).click();

  await expect(importModalDescription(page)).toBeVisible();

  await page.locator('input[type="file"]').setInputFiles({
    name: "contacts.csv",
    mimeType: "text/csv",
    buffer: Buffer.from("alice@example.com,admin"),
  });
  await expect(
    page.locator(".c__file-uploader__dropzone__description"),
  ).toContainText("1 row ready to be imported.");
};

// The kebab-visibility cases (allowFileImport on/off, canUpdate false) are
// covered by e2e/share-import-modal/share-modal-import.spec.tsx, and the
// parsing internals by share-import-modal.spec.tsx. This spec only covers the
// seam those files cannot assert: the rows reaching onImportContacts and the
// close/lock behavior driven by its resolved value.
test.describe("ShareModal import contacts seam", () => {
  test("a rejected import allows retry and closing resets the error", async ({
    mount,
    page,
  }) => {
    await mount(<TestShareModal allowFileImport rejectImport />);
    await openImportModalAndUpload(page);
    const submit = page.getByRole("button", { name: "Import", exact: true });
    await submit.click();
    await expect(
      page.getByText("The import failed. Please try again."),
    ).toBeVisible();
    await expect(submit).toBeEnabled();
    await submit.click();
    await expect(submit).toBeEnabled();
    expect(
      (await calls(page)).filter(({ name }) => name === "import-contacts"),
    ).toHaveLength(2);
    await page.getByRole("button", { name: "Cancel", exact: true }).click();
    await openImportModalAndUpload(page);
    await expect(
      page.getByText("The import failed. Please try again."),
    ).toHaveCount(0);
  });

  test("imported rows flow to onImportContacts and the import modal closes when it resolves true", async ({
    mount,
    page,
  }) => {
    await mount(<TestShareModal allowFileImport />);

    await openImportModalAndUpload(page);

    await page.getByRole("button", { name: "Import", exact: true }).click();

    expect(await calls(page)).toContainEqual({
      name: "import-contacts",
      rows: [{ email: "alice@example.com", role: "admin" }],
    });
    await expect(importModalDescription(page)).toHaveCount(0);
  });

  test("keeps the import modal open when onImportContacts resolves false", async ({
    mount,
    page,
  }) => {
    await mount(<TestShareModal allowFileImport importResult={false} />);

    await openImportModalAndUpload(page);

    await page.getByRole("button", { name: "Import", exact: true }).click();

    expect(await calls(page)).toContainEqual({
      name: "import-contacts",
      rows: [{ email: "alice@example.com", role: "admin" }],
    });
    await expect(importModalDescription(page)).toBeVisible();
    // The failure is reported through the uploader description, in error tone.
    await expect(
      page.locator(".c__file-uploader__dropzone__description--error"),
    ).toContainText("The import failed. Please try again.");

    // Selecting a new file clears the import failure.
    await page.locator('input[type="file"]').setInputFiles({
      name: "contacts.csv",
      mimeType: "text/csv",
      buffer: Buffer.from("bob@example.com,viewer"),
    });
    await expect(
      page.locator(".c__file-uploader__dropzone__description--error"),
    ).toHaveCount(0);
    await expect(
      page.locator(".c__file-uploader__dropzone__description"),
    ).toContainText("1 row ready to be imported.");
  });

  test("reports a failed import with the consumer's importErrorMessage", async ({
    mount,
    page,
  }) => {
    await mount(
      <TestShareModal
        allowFileImport
        importResult={false}
        importErrorMessage="Some of these contacts could not be imported."
      />,
    );

    await openImportModalAndUpload(page);

    await page.getByRole("button", { name: "Import", exact: true }).click();

    await expect(
      page.locator(".c__file-uploader__dropzone__description--error"),
    ).toContainText("Some of these contacts could not be imported.");
  });

  test("shows an importErrorMessage set by onImportContacts on the failing attempt", async ({
    mount,
    page,
  }) => {
    await mount(
      <TestShareModal
        allowFileImport
        importResult={false}
        dynamicImportErrorMessage="This import is not valid."
      />,
    );

    await openImportModalAndUpload(page);

    // The consumer only learns the message while the import runs, so the
    // very first failed attempt must already display it.
    await page.getByRole("button", { name: "Import", exact: true }).click();
    await expect(
      page.locator(".c__file-uploader__dropzone__description--error"),
    ).toContainText("This import is not valid.");

    // Selecting a new file clears the import failure.
    await page.locator('input[type="file"]').setInputFiles({
      name: "contacts.csv",
      mimeType: "text/csv",
      buffer: Buffer.from("bob@example.com,viewer"),
    });
    await expect(
      page.locator(".c__file-uploader__dropzone__description--error"),
    ).toHaveCount(0);
  });

  test("locks the import modal while onImportContacts is pending", async ({
    mount,
    page,
  }) => {
    await mount(<TestShareModal allowFileImport holdImport />);

    await openImportModalAndUpload(page);

    const importModal = page.locator(".c__modal--medium");
    const importButton = page.getByRole("button", {
      name: "Import",
      exact: true,
    });
    await importButton.click();

    await expect(importButton).toBeDisabled();
    await expect(importButton.locator(".c__spinner")).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Cancel", exact: true }),
    ).toBeDisabled();
    // preventClose removes the import modal's own close button (the parent
    // ShareModal keeps its X, hence the scoping to the medium modal).
    await expect(
      importModal.getByRole("button", { name: "Close" }),
    ).toHaveCount(0);

    await page.keyboard.press("Escape");
    await expect(importModalDescription(page)).toBeVisible();

    await page.evaluate(() => window.__resolveImport?.(true));
    await expect(importModalDescription(page)).toHaveCount(0);
  });

  test("keeps the import action reachable when there are no members", async ({
    mount,
    page,
  }) => {
    await mount(<TestShareModal allowFileImport membersCount={0} />);

    await expect(page.getByTestId("share-member-item")).toHaveCount(0);
    await page.getByRole("button", { name: "More actions" }).click();
    await page.getByRole("menuitem", { name: "Import contacts" }).click();

    await expect(importModalDescription(page)).toBeVisible();
  });

  test("keeps the members actions on the right without a title", async ({
    mount,
    page,
  }) => {
    await mount(<TestShareModal allowFileImport membersCount={0} />);

    const row = await page.locator(".c__share-modal__members-title").boundingBox();
    const action = await page
      .getByRole("button", { name: "More actions" })
      .boundingBox();

    expect(row && action).toBeTruthy();
    expect(row!.x + row!.width - (action!.x + action!.width)).toBeLessThan(2);
  });

  test("resets the import modal state after a successful import", async ({
    mount,
    page,
  }) => {
    await mount(<TestShareModal allowFileImport />);

    await openImportModalAndUpload(page);

    await page.getByRole("button", { name: "Import", exact: true }).click();
    await expect(importModalDescription(page)).toHaveCount(0);

    await page.getByRole("button", { name: "More actions" }).click();
    await page.getByRole("menuitem", { name: "Import contacts" }).click();

    await expect(importModalDescription(page)).toBeVisible();
    await expect(
      page.locator(".c__file-uploader__dropzone__description"),
    ).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: "Import", exact: true }),
    ).toBeDisabled();
  });

  test("forwards importModalChildren into the import modal", async ({
    mount,
    page,
  }) => {
    await mount(<TestShareModal allowFileImport withImportModalChildren />);

    await page.getByRole("button", { name: "More actions" }).click();
    await page.getByRole("menuitem", { name: "Import contacts" }).click();

    await expect(page.getByTestId("import-modal-children")).toBeVisible();
  });

  test("maxImportRows is forwarded to the import modal", async ({
    mount,
    page,
  }) => {
    await mount(<TestShareModal allowFileImport maxImportRows={1} />);

    await page.getByRole("button", { name: "More actions" }).click();
    await page.getByRole("menuitem", { name: "Import contacts" }).click();

    await page.locator('input[type="file"]').setInputFiles({
      name: "contacts.csv",
      mimeType: "text/csv",
      buffer: Buffer.from("alice@example.com,admin\nbob@example.com,viewer"),
    });

    await expect(
      page.locator(".c__file-uploader__dropzone__error"),
    ).toContainText("The file exceeds the maximum of 1 rows.");
    await expect(
      page.getByRole("button", { name: "Import", exact: true }),
    ).toBeDisabled();
  });
});
