import { Dialog, Popover } from "react-aria-components";
import {
  ReactElement,
  ReactNode,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Button,
  ButtonElement,
  Modal,
  ModalSize,
} from ":/cunningham";
import { useCunningham } from ":/components/provider";
import { UserAvatar } from ":/components/users/avatar/UserAvatar";
import { GearRounded, Logout, User, XMark } from ":/icons";
import { useResponsive } from ":/hooks/useResponsive";

type UserMenuContentProps = {
  user: UserMenuProps["user"];
  settingsItems: UserMenuItemProps[];
  showSettings: boolean;
  actions?: ReactElement;
  termOfServiceUrl?: string;
};

/**
 * User menu content component (shared between desktop and mobile).
 */
const UserMenuContent = ({
  user,
  settingsItems,
  showSettings,
  actions: footerAction,
  termOfServiceUrl,
}: UserMenuContentProps) => {
  const showActions = !!footerAction || !!termOfServiceUrl;

  const { t } = useCunningham();
  const userFullName = user ? user.full_name ?? user.email : undefined;

  if (!user) return null;

  return (
    <>
      <div className="user-menu__content__body">
        <div className="user-menu__content__body__user-info">
          <UserAvatar fullName={userFullName!} />
          <div className="user-menu__content__identity">
            {user.full_name ? (
              <>
                <p className="user-menu__content__identity__name">
                  <strong>{user.full_name}</strong>
                </p>
                <p className="user-menu__content__identity__email">
                  {user.email}
                </p>
              </>
            ) : (
              <p className="user-menu__content__identity__email">
                <strong>{user.email}</strong>
              </p>
            )}
          </div>
        </div>
        {showSettings && (
          <>
            <div className="user-menu__content__body__settings">
              {settingsItems.map((item) => (
                <UserMenuItem
                  key={item.label}
                  label={item.label}
                  icon={item.icon}
                  onClick={item.onClick}
                />
              ))}
            </div>
          </>
        )}
        {showActions && (
          <>
            <div className="user-menu__actions">
              {footerAction && (
                <div className="user-menu__actions__left">{footerAction}</div>
              )}
              {termOfServiceUrl && (
                <div className="user-menu__actions__right">
                  <Button
                    variant="tertiary"
                    target="_blank"
                    href={termOfServiceUrl}
                    size="small"
                    color="neutral"
                  >
                    {t("components.userMenu.term_of_service")}
                  </Button>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </>
  );
};

type UserMenuMobileProps = UserMenuContentProps;

const UserMenuMobile = ({ ...props }: UserMenuMobileProps) => {
  const { t } = useCunningham();
  const menuTrigger = useUserMenuTrigger();

  return (
    <>
      <UserMenuTrigger user={props.user} {...menuTrigger} />
      <Modal
        isOpen={menuTrigger.openState}
        onClose={() => menuTrigger.setOpenState(false)}
        aria-label={t("components.userMenu.dialogTitle")}
        size={ModalSize.FULL}
      >
        <div className="user-menu__popover user-menu__popover--mobile">
          <Button
            variant="tertiary"
            className="user-menu__close-button"
            onClick={menuTrigger.toggleUserMenu}
            aria-label={t("components.userMenu.close")}
            color="neutral"
            icon={<XMark aria-hidden="true" />}
            size="medium"
          />

          <UserMenuContent {...props} />
          <div className="user-menu__footer--mobile">
            <Button variant="primary" onClick={menuTrigger.toggleUserMenu}>
              {t("components.share.ok")}
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
};

type UserMenuDesktopProps = UserMenuContentProps & {};

/**
 * Desktop version of the user menu.
 */
const UserMenuDesktop = ({
  user,
  settingsItems,
  showSettings,
  actions: footerAction,
  termOfServiceUrl,
}: UserMenuDesktopProps) => {
  const { t } = useCunningham();
  const menuTrigger = useUserMenuTrigger();
  return (
    <>
      <UserMenuTrigger user={user} {...menuTrigger} />
      <Popover
        className="c__dropdown-menu user-menu__popover"
        triggerRef={menuTrigger.triggerRef}
        isOpen={menuTrigger.openState}
        onOpenChange={menuTrigger.setOpenState}
      >
        <Dialog aria-label={t("components.userMenu.dialogTitle")}>
          <UserMenuContent
            user={user}
            settingsItems={settingsItems}
            showSettings={showSettings}
            actions={footerAction}
            termOfServiceUrl={termOfServiceUrl}
          />
        </Dialog>
      </Popover>
    </>
  );
};

export type UserMenuProps = {
  user?: {
    full_name?: string;
    email: string;
  } | null;
  appSettingsCTA?: string | (() => void);
  settingsCTA?: string | (() => void);
  logout?: () => void;
  termOfServiceUrl?: string;
  isInitialOpen?: boolean;
  actions?: ReactElement;
  withMobileView?: boolean;
};

export const UserMenu = ({
  user,
  appSettingsCTA,
  settingsCTA,
  logout,
  termOfServiceUrl,
  actions,
  withMobileView = true,
}: UserMenuProps) => {
  const { t } = useCunningham();
  const { isTablet } = useResponsive();

  const settingsItems = useMemo(() => {
    const items: UserMenuItemProps[] = [];
    if (appSettingsCTA) {
      items.push({
        label: t("components.userMenu.app_settings"),
        icon: <GearRounded aria-hidden="true" />,
        onClick:
          typeof appSettingsCTA === "function"
            ? appSettingsCTA
            : typeof appSettingsCTA === "string"
            ? () => window.open(appSettingsCTA, "_blank", "noopener,noreferrer")
            : undefined,
      });
    }
    if (settingsCTA) {
      items.push({
        label: t("components.userMenu.manage_account"),
        icon: <User aria-hidden="true" />,
        onClick:
          typeof settingsCTA === "function"
            ? settingsCTA
            : typeof settingsCTA === "string"
            ? () => window.open(settingsCTA, "_blank", "noopener,noreferrer")
            : undefined,
      });
    }
    if (logout) {
      items.push({
        label: t("components.userMenu.logout"),
        icon: <Logout aria-hidden="true" />,
        onClick: logout,
      });
    }
    return items;
  }, [appSettingsCTA, settingsCTA, logout, t]);

  const showSettings = settingsItems.length > 0;

  if (!user) return null;

  return (
    <>
      {withMobileView && isTablet ? (
        <UserMenuMobile
          user={user}
          settingsItems={settingsItems}
          showSettings={showSettings}
          actions={actions}
          termOfServiceUrl={termOfServiceUrl}
        />
      ) : (
        <UserMenuDesktop
          user={user}
          settingsItems={settingsItems}
          showSettings={showSettings}
          actions={actions}
          termOfServiceUrl={termOfServiceUrl}
        />
      )}
    </>
  );
};

type UserMenuItemProps = {
  label: string;
  icon: ReactNode;
  onClick?: () => void;
};

export const UserMenuItem = ({ label, icon, onClick }: UserMenuItemProps) => {
  return (
    <button type="button" className="user-menu__item" onClick={onClick}>
      <span className="user-menu__item__icon">{icon}</span>
      <span className="user-menu__item__label">{label}</span>
    </button>
  );
};

type UserMenuTriggerProps = ReturnType<typeof useUserMenuTrigger> & {
  user: UserMenuProps["user"];
};

const UserMenuTrigger = ({
  user,
  triggerRef,
  id,
  openState,
  toggleUserMenu,
}: UserMenuTriggerProps) => {
  const { t } = useCunningham();

  if (!user) return null;

  return (
    <Button
      className="user-menu__button"
      variant="tertiary"
      ref={triggerRef}
      id={id}
      onClick={toggleUserMenu}
      aria-expanded={openState}
      aria-haspopup="dialog"
      aria-label={t(
        openState ? "components.userMenu.close" : "components.userMenu.open"
      )}
      title={t(
        openState ? "components.userMenu.close" : "components.userMenu.open"
      )}
    >
      <UserAvatar size="small" fullName={user.full_name ?? user.email!} />
    </Button>
  );
};

const useUserMenuTrigger = () => {
  const id = useId();
  const [openState, setOpenState] = useState(false);
  const toggleUserMenu = () => {
    setOpenState(!openState);
  };
  const triggerRef = useRef<ButtonElement>(null);
  return { id, openState, setOpenState, toggleUserMenu, triggerRef };
};
