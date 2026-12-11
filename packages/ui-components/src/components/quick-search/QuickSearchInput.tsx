import { Command } from "cmdk";
import { ReactNode } from "react";
import { Spinner } from ":/components/loader/Spinner";
import { useCunningham } from ":/components/provider";
import { HorizontalSeparator } from ":/components/separator/HorizontalSeparator";
import { IconSize } from ":/components/icon";
import { Zoom } from ":/icons";

type Props = {
  loading?: boolean;
  inputValue?: string;
  onFilter?: (str: string) => void;
  placeholder?: string;
  children?: ReactNode;
  withSeparator?: boolean;
};
export const QuickSearchInput = ({
  loading,
  inputValue,
  onFilter,
  placeholder,
  children,
  withSeparator: separator = true,
}: Props) => {
  const { t } = useCunningham();

  if (children) {
    return (
      <>
        {children}
        {separator && <HorizontalSeparator />}
      </>
    );
  }

  return (
    <>
      <div className="quick-search-input-container">
        {!loading && (
          <Zoom
            className="quick-search-input__icon"
            size={IconSize.MEDIUM}
            aria-hidden="true"
          />
        )}
        {loading && (
          <div>
            <Spinner size="md" />
          </div>
        )}
        <Command.Input
          autoFocus={true}
          aria-label={t("Quick search input")}
          onClick={(e) => {
            e.stopPropagation();
          }}
          role="combobox"
          className="quick-search-input"
          value={inputValue}
          placeholder={placeholder}
          onValueChange={onFilter}
        />
      </div>
      {separator && <HorizontalSeparator withPadding={true} />}
    </>
  );
};
