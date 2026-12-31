import { Button, Input } from ":/cunningham";
import { useCunningham } from ":/components/provider";
import { LeftSidebarIcon } from "../../icons/LeftSidebarIcon";
import { ZoomControls } from "../../components/zoom-controls/ZoomControls";

interface PdfControlsProps {
  numPages: number;
  pageInputValue: string;
  onToggleSidebar: () => void;
  onPageInputChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onPageInputSubmit: (e: React.FocusEvent<HTMLInputElement>) => void;
  onPageInputKeyDown: (e: React.KeyboardEvent<HTMLInputElement>) => void;
  onZoomIn: () => void;
  onZoomReset: () => void;
  onZoomOut: () => void;
}

export function PdfControls({
  numPages,
  pageInputValue,
  onToggleSidebar,
  onPageInputChange,
  onPageInputSubmit,
  onPageInputKeyDown,
  onZoomIn,
  onZoomReset,
  onZoomOut,
}: PdfControlsProps) {
  const { t } = useCunningham();
  return (
    <div className="file-preview__controls">
      <Button
        variant="tertiary"
        color="neutral"
        onClick={onToggleSidebar}
        aria-label={t("components.filePreview.actions.toggleSidebar")}
        size="medium"
        icon={<LeftSidebarIcon aria-hidden />}
      />
      <div className="file-preview__controls__separator" />
      <div className="pdf-preview__page-nav">
        <div className="pdf-preview__page-indicator">
          <Input
            variant="classic"
            value={pageInputValue}
            onChange={onPageInputChange}
            onBlur={onPageInputSubmit}
            onKeyDown={onPageInputKeyDown}
            aria-label={t("components.filePreview.actions.currentPage")}
            size={pageInputValue.length || 1}
          />
          <span className="pdf-preview__page-total">/ {numPages}</span>
        </div>
      </div>
      <div className="file-preview__controls__separator" />
      <ZoomControls
        zoomOut={onZoomOut}
        zoomIn={onZoomIn}
        resetView={onZoomReset}
      />
    </div>
  );
}
