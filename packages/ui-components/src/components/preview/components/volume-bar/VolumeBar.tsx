import { Volume2 } from ":/components/icon/icons/Volume2";
import { VolumeX } from ":/components/icon/icons/VolumeX";
import { Button } from ":/cunningham";
import { useCunningham } from ":/components/provider";
import { useEffect } from "react";

export type VolumeBarProps = {
  volume: number;
  isMuted: boolean;
  toggleMute: () => void;
  handleVolumeChange: (newVolume: number) => void;
};

export const VolumeBar = ({
  volume,
  isMuted,
  toggleMute,
  handleVolumeChange,
}: VolumeBarProps) => {
  const { t } = useCunningham();
  const volumePercentage = isMuted ? 0 : volume * 100;
  const volumeIsMuted = volume === 0 || isMuted;
  const getVolumeIcon = () => {
    if (isMuted || volume === 0) return <VolumeX aria-hidden />;
    return <Volume2 aria-hidden />;
  };

  const onVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    handleVolumeChange(parseFloat(e.target.value));
  };

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      switch (event.code) {
        case "ArrowUp":
          event.preventDefault();
          handleVolumeChange(Math.min(1, volume + 0.1));
          break;
        case "ArrowDown":
          event.preventDefault();
          handleVolumeChange(Math.max(0, volume - 0.1));
          break;
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [handleVolumeChange, volume]);

  return (
    <div className="suite-volume-bar">
      <Button
        variant="tertiary"
        color="neutral"
        onClick={toggleMute}
        className="suite-volume-bar__btn-mute"
        size="medium"
        aria-label={t(
          isMuted
            ? "components.filePreview.actions.unmute"
            : "components.filePreview.actions.mute",
        )}
        icon={getVolumeIcon()}
      />
      <input
        type="range"
        min={0}
        max={1}
        step={0.01}
        value={volumeIsMuted ? 0 : volume}
        onChange={onVolumeChange}
        className="suite-volume-bar__bar"
        style={
          {
            "--volume-percentage": `${volumePercentage}%`,
          } as React.CSSProperties
        }
      />
    </div>
  );
};
