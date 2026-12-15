import type { Page } from "@playwright/test";

/** The Signature button of the PDF editor's toolbar. */
export const signatureTool = (page: Page) =>
  page.getByRole("button", { name: "Signature", exact: true });

/** The menu it opens: the saved signatures, above "New signature". */
export const signatureMenu = (page: Page) =>
  page.getByRole("dialog", { name: "Signatures" });

export const newSignatureItem = (page: Page) =>
  signatureMenu(page).getByRole("button", { name: "New signature" });

/** The saved signature labelled `Signature ${n}`, in the menu. */
export const savedSignature = (page: Page, n: number) =>
  signatureMenu(page).getByRole("button", {
    name: `Signature ${n}`,
    exact: true,
  });

/** Its trash button. */
export const hideSignatureButton = (page: Page, n: number) =>
  signatureMenu(page).getByRole("button", {
    name: `Remove Signature ${n} from the list`,
  });
