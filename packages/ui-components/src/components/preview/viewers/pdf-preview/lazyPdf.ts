import { lazy, type ComponentType } from "react";
import { OutdatedBrowserPreview } from "./OutdatedBrowserPreview";

// We narrow the fallback to module-resolution errors only (consumer didn't
// install the optional peer deps). Any other error must surface so we can
// diagnose it instead of being masked as "outdated browser".
const isMissingPeerDepError = (err: unknown): boolean => {
  if (!(err instanceof Error)) return false;
  const msg = err.message;
  return (
    /Failed to (fetch|resolve) (dynamically imported )?module/i.test(msg) ||
    /Cannot find (module|package)/i.test(msg) ||
    /Importing a module script failed/i.test(msg)
  );
};

/** `lazy` for a component that imports the PDF libraries. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const lazyPdf = <T extends ComponentType<any>>(
  load: () => Promise<T>,
) =>
  lazy(() =>
    load()
      .then((component) => ({ default: component }))
      .catch((err) => {
        if (isMissingPeerDepError(err)) {
          return { default: OutdatedBrowserPreview as unknown as T };
        }
        throw err;
      }),
  );
