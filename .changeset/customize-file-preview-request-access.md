---
"@gouvfr-lasuite/ui-components": minor
---

✨(file-preview) add onRequestAccess to FilePreview

New `onRequestAccess` prop on `FilePreview`: when supplied, a "Request access" button appears on the folder-access-denied screen. The button locks while the returned Promise is pending and shows an error toast on failure. Set the file's `requestAccessState` to `"requested"` on success to disable the button permanently.

New `requestAccessState?: "requested"` field on `FilePreviewType`.

New `RequestAccessState` type exported from the package.
