import { createRef } from "react";

const USER_EVENTS = ["wheel", "pointerdown", "keydown"];

/** Parts of the editor that are not the pages or their annotations. */
const EDITOR_CONTROLS = ".pdf-editor__toolbar, .editToolbar, .resizers";

/** Annotations not saved yet: their boxes, and the drawings of signatures. */
const UNSAVED_ANNOTATIONS =
  ".annotationEditorLayer > :not(.pdf-editor__saved-annotation), svg.draw";

/**
 * Going from reading to editing, or back, replaces the viewer: the pages are
 * blank until the new one has drawn them. This keeps a still copy of the
 * previous ones on top meanwhile, as they are at the same place in both.
 */
export const createPreviousPages = () => {
  /** An empty <div> over the pages, which receives the copy. */
  const layerRef = createRef<HTMLDivElement>();

  const clear = () => {
    layerRef.current?.replaceChildren();
    for (const type of USER_EVENTS) window.removeEventListener(type, clear);
  };

  /**
   * Copies `viewer`, which is about to change: what its canvases show, and
   * the annotations over them, which are HTML until they are saved.
   * `isSaving`: false when the annotations not saved yet are dropped.
   */
  const keep = (viewer: HTMLElement, isSaving: boolean) => {
    const layer = layerRef.current;
    if (!layer) return;
    clear();
    const area = layer.getBoundingClientRect();
    const { left, top, width, height } = viewer.getBoundingClientRect();
    const copy = viewer.cloneNode(true) as HTMLElement;
    copy.style.position = "absolute";
    copy.style.left = `${left - area.left}px`;
    copy.style.top = `${top - area.top}px`;
    copy.style.width = `${width}px`;
    copy.style.height = `${height}px`;
    layer.append(copy);

    // What cloneNode() leaves out: the drawings and the scroll.
    const originals = [viewer, ...viewer.querySelectorAll("*")];
    const copies = [copy, ...copy.querySelectorAll("*")];
    originals.forEach((original, i) => {
      const { scrollTop, scrollLeft } = original;
      if (scrollTop) copies[i].scrollTop = scrollTop;
      if (scrollLeft) copies[i].scrollLeft = scrollLeft;
      if (!(original instanceof HTMLCanvasElement) || !original.width) return;
      const page = original.getBoundingClientRect();
      if (page.bottom < area.top || page.top > area.bottom) return;
      (copies[i] as HTMLCanvasElement)
        .getContext("2d")
        ?.drawImage(original, 0, 0);
    });
    const leftOut = isSaving
      ? EDITOR_CONTROLS
      : `${EDITOR_CONTROLS}, ${UNSAVED_ANNOTATIONS}`;
    for (const part of copy.querySelectorAll(leftOut)) part.remove();
    for (const box of copy.querySelectorAll(".selectedEditor"))
      box.classList.remove("selectedEditor");

    // The user may move the pages: the copy would not follow.
    for (const type of USER_EVENTS) window.addEventListener(type, clear);
  };

  return { layerRef, keep, clear };
};
