import { DragEvent, useEffect, useRef, useState } from "react";
import type { SignatureEditor } from "pdfjs-dist/types/src/display/editor/signature";
import { Button, Modal, ModalSize } from ":/cunningham";
// import { useCunningham } from ":/components/provider";
import { FileUploader, UploadFile } from ":/components/form/file-uploader";
import { Spinner } from ":/components/loader/Spinner";
import { IconSize } from ":/components/icon";
import { ArrowUpRight } from ":/icons";
import {
  NOT_SAVED,
  SIGNATURE_DESCRIPTION,
  SIGNATURE_HEIGHT,
} from "./signatureData";
import exampleImage from "./assets/signature-example.svg";

/*
  Window where the user uploads a photo of their signature (Firefox's
  dialog, "Image" tab only).

  Words used here:
  - editor: the box pdf.js placed on the page (SignatureEditor), empty
    until "Add signature".
  - drawing: the photo once pdf.js has turned it into an outline.
*/

/* null: pdf.js found no ink in the image. */
type Drawing = ReturnType<SignatureEditor["getFromImage"]>;

/* 
  Refuses drops outside the FileUploader, and hides all drops from
  pdf.js, which would paste the image into the PDF.
*/
const stopDragOver = (e: DragEvent) => {
  e.stopPropagation();
  if (!e.isDefaultPrevented()) {
    e.preventDefault();
    e.dataTransfer.dropEffect = "none";
  }
};
const stopDrop = (e: DragEvent) => {
  e.stopPropagation();
  e.preventDefault();
};

interface SignatureWindowProps {
  /* Box to fill. null: window closed. */
  editor: SignatureEditor | null;
  /* Sets PdfEditor's state back to null. */
  onClose: () => void;
}

/** Open while `editor` is not null. */
export function SignatureWindow({ editor, onClose }: SignatureWindowProps) {
  /* Image being read: "uploading" while converted, "error" if it fails. */
  const [files, setFiles] = useState<UploadFile[]>([]);
  const [drawing, setDrawing] = useState<Drawing>(null);
  /* Cancel, Reset or a new image change it: older readings are ignored. */
  const readingId = useRef<string | null>(null);

  /*
    Each step replaces the zone's content: if the focused control went
    with it, focus the new one, or Escape and Tab stop working.
  */
  const zoneRef = useRef<HTMLDivElement>(null);
  const step = drawing ? "preview" : (files[0]?.status ?? "drop");
  useEffect(() => {
    if (document.activeElement === document.body) {
      zoneRef.current
        ?.querySelector<HTMLElement>("button, [tabindex='0']")
        ?.focus();
    }
  }, [step]);

  const reset = () => {
    readingId.current = null;
    setFiles([]);
    setDrawing(null);
  };

  const close = () => {
    reset();
    onClose();
  };

  /* Cancel, ✕ or Escape: remove the empty box, or it stays on the page. */
  const cancel = () => {
    editor?.remove();
    close();
  };

  const validate = () => {
    editor?.addSignature(
      drawing,
      SIGNATURE_HEIGHT,
      SIGNATURE_DESCRIPTION,
      NOT_SAVED,
    );
    close();
  };

  /*
    Fails if the browser cannot read the file, or pdf.js finds no ink.
    Formats: PNG, JPEG, WebP, GIF, BMP or AVIF. Not SVG, which
    createImageBitmap() refuses as a file (a saved signature can be one:
    see signatureData.ts), nor HEIC, the default of iPhone photos.
  */
  const readImage = async (file: UploadFile) => {
    if (!editor) return;
    readingId.current = file.id;
    setDrawing(null);
    setFiles([{ ...file, status: "uploading" }]);

    const bitmap = await createImageBitmap(file.originalFile).catch(() => null);
    /* Cancelled or replaced while loading. */
    if (readingId.current !== file.id) return;

    const result = bitmap && editor.getFromImage(bitmap);
    if (result) {
      setFiles([]);
      setDrawing(result);
      return;
    }
    const error = bitmap
      ? "No signature found in this image."
      : "This image cannot be read.";
    setFiles([{ ...file, status: "error", error }]);
  };

  /* Zone under the example: preview, processing, or drop zone. */
  const renderZone = () => {
    if (drawing) {
      return (
        <div className="pdf-editor-signature__box">
          <svg
            className="pdf-editor-signature__preview"
            viewBox={drawing.outline.viewBox}
            role="img"
            aria-label="Preview of your signature"
          >
            <path d={drawing.outline.toSVGPath()} />
          </svg>
          <Button
            variant="tertiary"
            color="neutral"
            size="nano"
            onClick={reset}
          >
            Reset
          </Button>
        </div>
      );
    }
    if (files[0]?.status === "uploading") {
      return (
        <div className="pdf-editor-signature__box">
          <Spinner size="md" />
          <p className="pdf-editor-signature__status" role="status">
            Processing your signature…
          </p>
          <Button variant="tertiary" color="error" size="nano" onClick={reset}>
            Cancel
          </Button>
        </div>
      );
    }
    /* accept only filters the file picker: see the errors of readImage. */
    return (
      <FileUploader
        className="pdf-editor-signature__uploader"
        files={files}
        accept="image/*"
        labels={{ addFile: "Drop image here" }}
        onAddFiles={(next) => {
          if (next[0]) readImage(next[0]);
        }}
        onRemoveFile={reset}
      />
    );
  };

  return (
    <div
      style={{ display: "contents" }}
      onDragOver={stopDragOver}
      onDrop={stopDrop}
    >
      <Modal
        isOpen={editor !== null}
        onClose={cancel}
        size={ModalSize.MEDIUM}
        title="New signature"
        subtitle="Upload a photo of your handwritten signature."
        leftActions={
          /* No help page yet. */
          <Button
            variant="tertiary"
            color="neutral"
            icon={<ArrowUpRight size={IconSize.SMALL} />}
            iconPosition="right"
          >
            Help
          </Button>
        }
        rightActions={
          <>
            <Button variant="bordered" color="neutral" onClick={cancel}>
              Cancel
            </Button>
            <Button disabled={!drawing} onClick={validate}>
              Add signature
            </Button>
          </>
        }
      >
        <div className="pdf-editor-signature">
          <div className="pdf-editor-signature__example">
            <img
              className="pdf-editor-signature__example-image"
              src={exampleImage}
              alt=""
              draggable={false}
            />
            <p className="pdf-editor-signature__example-text">
              Here is an example photo to upload. Use dark ink on white paper.
              Make sure the entire signature is visible and avoid shadows.
            </p>
          </div>
          <div ref={zoneRef}>{renderZone()}</div>
        </div>
      </Modal>
    </div>
  );
}
