import { useState } from "react";
import { Button } from ":/cunningham";
import { BubbleText } from ":/components/icon/icons/BubbleText";
import { Spinner } from ":/components/loader";
import { useCustomTranslations } from ":/hooks/useCustomTranslations";
import { useToastProvider } from ":/components/toast/ToastProvider";
import { VariantType } from ":/utils/VariantUtils";
import { PreviewMessage } from "../../components/preview-message/PreviewMessage";
import { FileIcon } from "../../icons/FileIcon";
import { FilePreviewType } from "../../types";
import { IconSize } from ":/components/icon";

interface NoAccessPreviewProps {
  file: FilePreviewType;
  onClose?: () => void;
  hideCloseButton?: boolean;
  onRequestAccess?: (file: FilePreviewType) => Promise<void>;
}

export const NoAccessPreview = ({
  file,
  onClose,
  hideCloseButton,
  onRequestAccess,
}: NoAccessPreviewProps) => {
  const { t } = useCustomTranslations();
  const { toast } = useToastProvider();
  const [isSending, setIsSending] = useState(false);

  const isLocked = isSending || !!file.requestAccessState;

  const handleRequestAccess = async () => {
    if (isLocked) return;
    setIsSending(true);
    try {
      await onRequestAccess?.(file);
    } catch {
      toast(
        t("components.filePreview.folderAccessDenied.requestError"),
        VariantType.ERROR,
        { position: "bottom-center" },
      );
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="file-preview-no-access" data-preview-backdrop="true">
      <PreviewMessage
        icon={
          <div className="file-preview-no-access__illustration">
            <FileIcon file={{ ...file, isFolderAccessDenied: true }} size={64} />
          </div>
        }
        title={file.title}
        description={t("components.filePreview.folderAccessDenied.description")}
        action={
          (!hideCloseButton || onRequestAccess) && (
            <div className="file-preview-no-access__actions">
              {!hideCloseButton && (
                <Button
                  size="small"
                  variant="secondary"
                  color="neutral"
                  onClick={onClose}
                >
                  {t("components.filePreview.folderAccessDenied.close")}
                </Button>
              )}
              {onRequestAccess && (
                <Button
                  size="small"
                  variant="secondary"
                  color="brand"
                  icon={isSending ? <Spinner size="sm" /> : <BubbleText size={16} />}
                  onClick={handleRequestAccess}
                  disabled={isLocked}
                >
                  {t(
                    file.requestAccessState && !isSending
                      ? "components.filePreview.folderAccessDenied.requestSent"
                      : "components.filePreview.folderAccessDenied.requestAccess",
                  )}
                </Button>
              )}
            </div>
          )
        }
      />
    </div>
  );
};
