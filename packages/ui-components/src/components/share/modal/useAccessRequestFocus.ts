import { useEffect, useRef } from "react";

type PendingAction = { id: string; index: number };

export const ACCESS_REQUEST_ACTION_CLASS =
  "c__share-access-request-item__action";

/**
 * Keeps keyboard focus in the access-request list.
 *
 * `track(id)` records the request just accepted or rejected, and its
 * position. The app removes that request later, on its own schedule. Once
 * it is gone, focus moves to the request that took its place, or to the
 * previous one if it was the last. If none remain, `onEmptied` runs. The
 * modal uses it to focus the search field.
 *
 * Focus stays put when the user has already moved it to another control
 * that is still on the page.
 */
export const useAccessRequestFocus = (
  requests: { id: string }[],
  onEmptied: () => void,
) => {
  const listRef = useRef<HTMLDivElement>(null);
  const pendingRef = useRef<PendingAction | null>(null);
  const onEmptiedRef = useRef(onEmptied);

  useEffect(() => {
    onEmptiedRef.current = onEmptied;
  });

  useEffect(() => {
    const pending = pendingRef.current;
    if (!pending || requests.some((request) => request.id === pending.id)) {
      return;
    }
    pendingRef.current = null;
    const active = document.activeElement;
    if (active && active !== document.body && active.isConnected) return;
    if (requests.length === 0) {
      onEmptiedRef.current();
      return;
    }
    const index = Math.min(pending.index, requests.length - 1);
    const actions = listRef.current?.querySelectorAll<HTMLElement>(
      `.${ACCESS_REQUEST_ACTION_CLASS}`,
    );
    actions?.[index]?.focus();
  }, [requests]);

  const track = (id: string) => {
    pendingRef.current = {
      id,
      index: requests.findIndex((request) => request.id === id),
    };
  };

  return { listRef, track };
};
