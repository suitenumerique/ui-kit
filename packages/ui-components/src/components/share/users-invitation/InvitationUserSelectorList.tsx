import { Button } from ":/cunningham";
import { useCunningham } from ":/components/provider";
import { IconSize } from ":/components/icon";
import { XMark } from ":/icons";
import { ReactNode, useState } from "react";
import { DropdownMenuOption } from "../../dropdown-menu";
import { AccessRoleDropdown } from "../access/AccessRoleDropdown";
import { UserData } from ":/components/share/types.ts";
import { getUserDisplayName } from "../labels";

export type AddShareUserListProps<UserType> = {
  users: UserData<UserType>[];
  onRemoveUser: (user: UserData<UserType>) => void;
  rightActions?: ReactNode;
  onShare: () => void;
  roles: DropdownMenuOption[];
  selectedRole: string;
  shareButtonLabel?: string;
  onSelectRole: (role: string) => void;
};

export const InvitationUserSelectorList = <UserType,>({
  users,
  onRemoveUser,
  rightActions,
  onShare,
  shareButtonLabel,
  roles,
  selectedRole,
  onSelectRole,
}: AddShareUserListProps<UserType>) => {
  const { t } = useCunningham();
  const [isOpen, setIsOpen] = useState(false);
  return (
    <div className="c__add-share-user-list" data-testid="selected-users-list">
      <div className="c__add-share-user-list__items">
        {users.map((user) => (
          <InvitationUserSelectorItem
            key={user.id}
            user={user}
            onRemoveUser={onRemoveUser}
          />
        ))}
      </div>
      <div className="c__add-share-user-list__right-actions">
        {rightActions}
        <AccessRoleDropdown
          roles={roles}
          selectedRole={selectedRole}
          onSelect={onSelectRole}
          isOpen={isOpen}
          onOpenChange={setIsOpen}
          canDelete={false}
          onDelete={undefined}
        />
        <Button onClick={onShare}>
          {shareButtonLabel ?? t("components.share.shareButton")}
        </Button>
      </div>
    </div>
  );
};

export type ShareSelectedUserItemProps<UserType> = {
  user: UserData<UserType>;
  onRemoveUser: (user: UserData<UserType>) => void;
  isSelected?: boolean;
};

export const InvitationUserSelectorItem = <UserType,>({
  user,
  onRemoveUser,
  isSelected = false,
}: ShareSelectedUserItemProps<UserType>) => {
  const { t } = useCunningham();
  const displayName = getUserDisplayName(user);
  return (
    <div
      className={`c__add-share-user-item${
        isSelected ? " c__add-share-user-item--selected" : ""
      }`}
      data-selected={isSelected ? "true" : undefined}
      data-testid="selected-user-item"
    >
      <span>{displayName}</span>
      <Button
        variant="tertiary"
        color="neutral"
        size="nano"
        onClick={() => onRemoveUser?.(user)}
        icon={<XMark size={IconSize.SMALL} aria-hidden="true" />}
        aria-label={t("components.share.access.remove_user", {
          name: displayName,
        })}
      />
    </div>
  );
};
