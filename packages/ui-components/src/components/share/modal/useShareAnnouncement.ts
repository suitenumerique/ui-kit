import { useEffect, useRef, useState } from "react";

// A menu announces its own closing. A status message written in that same
// turn is dropped, so the text is sent once that announcement is registered.
// 250ms is enough for NVDA. A longer spoken phrase still plays afterwards,
// because the region is polite and waits for the current speech to finish.
const ANNOUNCE_AFTER_MS = 250;

/** Polite live-region messages for the share modal. */
export const useShareAnnouncement = () => {
  const [announcement, setAnnouncement] = useState("");
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const announce = (message: string) => {
    if (timeoutRef.current !== null) {
      clearTimeout(timeoutRef.current);
    }
    // Clearing first makes a repeated message announce again.
    setAnnouncement("");
    timeoutRef.current = setTimeout(() => {
      timeoutRef.current = null;
      setAnnouncement(message);
    }, ANNOUNCE_AFTER_MS);
  };

  // A rejected promise means the app failed and reports the error itself.
  const announceOnSuccess = (result: unknown, message: string) => {
    Promise.resolve(result).then(
      () => announce(message),
      () => undefined,
    );
  };

  useEffect(
    () => () => {
      if (timeoutRef.current !== null) {
        clearTimeout(timeoutRef.current);
      }
    },
    [],
  );

  return { announcement, announce, announceOnSuccess };
};
