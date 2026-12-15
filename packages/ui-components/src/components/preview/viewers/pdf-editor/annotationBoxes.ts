import {
  AnnotationEditorParamsType,
  type AnnotationEditorUIManager,
} from "pdfjs-dist";

/*
  What we add to the boxes pdf.js draws on the pages, one per annotation
  being edited:
  - under a selected text, "−" and "+" in pdf.js's bar, which only has a
    delete button;
  - a class on the annotations already in the PDF, as pdf.js shows them in
    the same boxes as the new ones (see PdfEditor.scss).
*/

/** Text sizes offered, in PDF points. A saved text can have another one. */
const TEXT_SIZES = [8, 10, 13, 16, 20, 28];

const { FREETEXT_SIZE } = AnnotationEditorParamsType;

/**
 * Keeps the boxes in `container` up to date, until `signal` aborts.
 *
 * pdf.js tells neither when it draws a box or its bar, nor when a box
 * moves: we watch the page itself.
 */
export function watchAnnotationBoxes(
  container: HTMLElement,
  uiManager: AnnotationEditorUIManager,
  signal: AbortSignal,
) {
  const update = () => {
    for (const box of container.querySelectorAll(
      ".freeTextEditor, .stampEditor",
    )) {
      /* Read from the PDF, and not changed since. */
      const editor = uiManager.getEditor(box.id);
      const isSaved = !!editor?.annotationElementId && !editor.hasBeenModified;
      box.classList.toggle("pdf-editor__saved-annotation", isSaved);
    }

    for (const box of container.querySelectorAll(".freeTextEditor")) {
      const bar = box.querySelector<HTMLElement>(".editToolbar");
      if (bar && !bar.querySelector(".pdf-editor__text-size"))
        addSizeButtons(bar, box.id, uiManager);
    }
  };

  const observer = new MutationObserver(update);
  observer.observe(container, {
    subtree: true,
    childList: true, // a box, its bar or its text
    attributeFilter: ["style"], // the place and size of a box
  });
  signal.addEventListener("abort", () => observer.disconnect());
}

/** Puts "−", "+" and a divider before the delete button of the text `id`. */
const addSizeButtons = (
  bar: HTMLElement,
  id: string,
  uiManager: AnnotationEditorUIManager,
) => {
  const holdUnderPointer = createHold(bar);

  const changeSize =
    (findSize: (current: number) => number | undefined) =>
    (e: MouseEvent) => {
      const current = new Map(uiManager.getEditor(id).propertiesToUpdate).get(
        FREETEXT_SIZE,
      ) as number;
      const size = findSize(current);
      if (!size) return;
      /* Size of the selected texts, and of the next ones. */
      const resize = () => uiManager.updateParams(FREETEXT_SIZE, size);
      if (e.detail > 0) holdUnderPointer(resize);
      else resize(); // clicked with the keyboard
    };

  const divider = document.createElement("div");
  divider.className = "divider";

  bar.querySelector(".buttons")?.prepend(
    createButton(
      "smaller",
      "Decrease text size",
      changeSize((current) =>
        TEXT_SIZES.filter((size) => size < current).pop(),
      ),
    ),
    createButton(
      "larger",
      "Increase text size",
      changeSize((current) => TEXT_SIZES.find((size) => size > current)),
    ),
    divider,
  );
};

/**
 * The bar is centred under its text: resizing the text moves it, and the
 * next click would miss its button, or hit the other one. The function
 * returned resizes the text while keeping the bar in place, until the
 * pointer leaves it.
 */
const createHold = (bar: HTMLElement) => {
  const release = (e: PointerEvent) => {
    if (bar.contains(e.target as Node)) return;
    bar.style.transform = "";
    window.removeEventListener("pointermove", release, true);
    window.removeEventListener("pointerdown", release, true); // touch screens
  };

  return (resize: () => void) => {
    const before = bar.getBoundingClientRect();
    resize();
    const after = bar.getBoundingClientRect();
    /* Added to the shift of the previous clicks. */
    const shift = new DOMMatrix(getComputedStyle(bar).transform);
    const x = shift.e + before.left - after.left;
    const y = shift.f + before.top - after.top;
    bar.style.transform = `translate(${x}px, ${y}px)`;
    window.addEventListener("pointermove", release, true);
    window.addEventListener("pointerdown", release, true);
  };
};

const createButton = (
  modifier: "smaller" | "larger",
  title: string,
  onClick: (e: MouseEvent) => void,
) => {
  const button = document.createElement("button");
  button.type = "button";
  button.className = `pdf-editor__text-size pdf-editor__text-size--${modifier}`;
  button.title = title;
  button.addEventListener("click", onClick);
  /*
    Kept from the box around the button, which would take the focus back to
    its text, and start editing it when the button is clicked twice quickly.
  */
  button.addEventListener("focusin", (e) => e.stopPropagation());
  button.addEventListener("dblclick", (e) => e.stopPropagation());
  return button;
};
