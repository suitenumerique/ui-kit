# @gouvfr-lasuite/ui-components

## 2.1.0

### Minor Changes

- 13dd1ac: ✨(file-preview) add onRequestAccess to FilePreview

  New `onRequestAccess` prop on `FilePreview`: when supplied, a "Request access" button appears on the folder-access-denied screen. The button locks while the returned Promise is pending and shows an error toast on failure. Set the file's `requestAccessState` to `"requested"` on success to disable the button permanently.

  New `requestAccessState?: "requested"` field on `FilePreviewType`.

  New `RequestAccessState` type exported from the package.

### Patch Changes

- da56fc3: The suspicious file icon now uses the designer PNGs, sized like the other file icons. `FileIcon` shows it when `isSuspicious` is true, whatever the mimetype.

## 2.0.1

### Patch Changes

- 284c3c0: ♿️(onboarding) improve OnboardingModal accessibility

  - Steps with a preview are a vertical tab list (arrows, Home, End, Enter or Space); without a preview, a list of buttons marking the current step.
  - Next and Previous announce the new step, and the first step is no longer focused at opening.
  - Steps accept an optional `contentAlt` to describe the preview.
  - A footer link opening a new window says so, and a footer action without `href` is a button.
  - `OnboardingStepItemProps` takes `titleId` and `descriptionId` instead of `onClick`, `totalSteps` and `ariaLabel`.

- b3bfc0c: Filter and SearchFilter: add a `resetLabel` prop to name the filter the reset
  row clears, e.g. "Reset the type filter". It defaults to "Reset". The trigger
  text of an inactive filter now uses the secondary content color, so it keeps a
  4.5:1 contrast once hovered or focused. The SearchFilter list is now named
  after the filter label only, without the arrow icon or the selected value.
- 80b2b1c: Office text documents (`.docx`, `.odt`) no longer show the Docs icon: La Suite Docs files get their own icon. File icons now use the designer PNGs. SQLite files use the generic document icon.

## 2.0.0

### Major Changes

- 84f039b: Rename FeedbackForm to GenericSupportForm, now documented with the other support
  forms under "Components/SupportForm". To update an app:

  - `FeedbackForm` and its `FeedbackFormProps`, `FeedbackFormData`,
    `FeedbackFormLabels` and `FeedbackFormPlacement` types become
    `GenericSupportForm`, `GenericSupportFormProps`, etc.;
  - the HelpMenu `feedbackForm` prop becomes `genericSupportForm`, and its
    `HelpMenuFeedbackConfig` type becomes `HelpMenuGenericSupportConfig`;
  - the `c__feedback-form*` CSS classes become `c__generic-support-form*`;
  - the `components.feedbackForm.*` translation keys become
    `components.genericSupportForm.*`.

### Minor Changes

- 074bcd8: GenericSupportForm: check the fields on submit and show the result of the send. The Send
  button is no longer disabled until the form is valid: a click shows the missing or
  invalid fields and focuses the first one. When `onSend` returns a promise, the form
  shows a sending state, then a success view or the error message. Refused files now
  say why. New props: `email`, `requireEmail`, `maxFiles` and `onSuccessClose`.
- 5a85a21: HelpMenu: add the `laSuiteSupportForm` option, which opens a LaSuiteSupportForm from "Contact us".
  `genericSupportForm` and `laSuiteSupportForm` now accept every prop of their form, except the
  ones the HelpMenu sets itself, and `placement` is now applied (it was ignored).
- 99bc7ea: Add the LaSuiteSupportForm component and the `useLaSuiteSupportApi` hook: a contact form that sends
  its messages to the La Suite support API, with the invisible ALTCHA anti-spam check.
  This adds the `altcha` dependency.

### Patch Changes

- 4fba544: Input, TextArea, Checkbox, Radio, Switch, Select (all variants), DatePicker and
  DateRangePicker: the message under the field (`text`, e.g. an error) is now linked to the
  control with `aria-describedby`, so screen readers read it with the field. With the
  classic variant of Input and TextArea, the message lines up with the label instead of
  being indented. Checkbox, Radio and Switch no longer include that message in their
  accessible name, and get a generated `id` when none is given.

  CheckboxGroup and RadioGroup now have a `group` / `radiogroup` role, are described by
  their `text`, and accept `aria-labelledby`, `aria-label`, `aria-describedby` and `id`.
  Point `aria-labelledby` at the title shown above the group so that screen readers
  announce what the options are for.

## 1.5.0

### Minor Changes

- e7754f7: ♿️(modal) improve Modal accessibility

  The modal title is an `h2` that names the dialog through `aria-labelledby`, and the subtitle describes it through `aria-describedby`. `aria-label` now only applies when the modal has no visible title. Title icons and close button icons are hidden from assistive technologies.

  The close and back to tabs buttons are translated. The close button is now named `Close` instead of `close` in English (`Fermer` in French): tests querying it by its name must be updated.

  The tab variant relies on React Aria tabs: arrow keys, Home and End move the focus, Enter or Space selects the tab, the tab list is named by the sidebar title and the panel by its tab. Tab titles are `h3` headings. On small screens, the half of the layout that is off screen is `inert`, the focus moves to the back button when a tab opens and back to the tab when returning, and it stays inside the dialog.

  The date picker calendar popover is named.

- d8f82aa: Add 25 icons to `@gouvfr-lasuite/ui-components/icons`: `Accessibility2`, `Assistant`, `ChartLine`, `Command`, `Database`, `Desktop`, `ErrorOff`, `Fingerprint`, `Flag`, `Inbox`, `Lab`, `Layers`, `MonitorSmartphone`, `Option`, `PlusCircle`, `Proconnect`, `ShieldDouble`, `ShieldKey`, `Signature`, `Stop`, `StopFilled`, `Tag`, `UserPen`, `UserX` and `Workflow`
- 133fc84: Add a `menuMaxHeight` prop to Select to control the maximum height of the options menu

### Patch Changes

- 715172f: Add `color-mix()` fallbacks to Avatar, SmartScroller and the preview duration/volume bars for browsers without support (Chromium < 111, Safari < 16.2)
- 3ff2321: ShareModal: clarify the restriction copy. "Open access" becomes "Expand access",
  and the confirmation dialog shows its consequence in bold followed by its details in a
  single paragraph. The restriction menu and dialog now follow `customTranslations`, so
  apps can name their items (e.g. folders). The `components.share.{restrict,unrestrict}.hint`
  keys are replaced by `details`; custom translations overriding `hint` must be renamed.
- ec6abb2: Fix the QuickSearch input (and so the ShareModal search field) showing a lighter background than the modal in dark themes
- d6cc9a9: Keep English icon ligatures out of accessible names. `Icon` is hidden from assistive technologies unless it is labelled, the icon-only buttons of the file preview have a translated name, and the file preview uses the UI kit SVG icons instead of Material icons.
- b9578a0: Fix DropdownMenu items overflowing the menu instead of scrolling when the popover lacks room, and restore scrolling and separator styles in DropdownMenu submenus and ContextMenu
- 867d0ac: ♿️(tooltip) hide the decorative arrow from assistive technologies

  Escape already closes the tooltip through React Aria. The arrow is now hidden, and the trigger keeps its description link only while the tooltip is open.

- 7053062: Support React 19 peer dependency resolution by upgrading use-resize-observer to v10 and adapting TreeView to its named export.
- Updated dependencies [088014a]
  - @gouvfr-lasuite/ui-tokens@3.2.1

## 1.4.0

### Minor Changes

- 9d3611d: **Breaking:** `ProgressBar` takes `value` (0 to 100) instead of `duration`. `<ProgressBar duration={3000} />` no longer works. Leave `value` unset for the indeterminate animation.

  **Breaking:** Alert and Toast now share their content classes. `c__alert__content*`, `c__alert__icon`, `c__alert__action*`, `c__toast__content*` and `c__toast__icon` become `c__notification__content*`, `c__notification__icon` and `c__notification__action*`. The toast progress is now `c__toast__progress`. Styles targeting the old names must be updated.

  Refresh the Alert look. The info variant now uses the brand color. Alert and Toast accept `closeLabel` to name the close button.

  Toast: `actions` accepts a list of `{ label, onClick }`, `useToastProvider` exposes `updateToast` and `dismissToast`, and `position` (or `toastPosition` on `CunninghamProvider`) chooses the corner.

- 3a4e78d: ShareModal: `linkExpiresAt` and `onUpdateLinkExpiresAt` add a "Link expires" submenu to the link role dropdown, with 1, 7 and 30 days presets and a calendar to choose a date. The expiration date is shown next to the link role. `useCustomTranslations` now replaces variables.

## 1.3.0

### Minor Changes

- 484849f: Fix Modal layout issues: close button overlap with long titles, full-screen close button position, compact title tokens, dark theme tab item backgrounds
- Add accessible Tabs variants, folder access confirmation and denied preview

  Tabs supports keyboard navigation, disabled and icon-only tabs, controlled selection and
  responsive layouts. The `CustomTabs` export is renamed `Tabs` and each tab group requires an
  accessible label.

  ShareModal explains inherited-access changes before applying restrictions, and separates
  search, import and section state so custom renderers and pending searches stay reliable.

  The file preview keeps inaccessible folders in the flow and lets consuming apps offer access
  requests without closing the preview.

## 1.2.0

### Minor Changes

- 0d1aa1b: ✨(front) support checked items in ContextMenu

  Move `isChecked` to the shared `MenuItemAction` type so a ContextMenu item can
  display the trailing checkmark already available in DropdownMenu.

- 8f77a1c: Upgrade react-resizable-panels to v4
- eb0669c: Allow consumers to extend the ShareModal access rows

  Some consumers need to attach their own actions and information to a member row.
  `renderAccessRightExtras` adds content on the right of a row, inline with the role
  dropdown, `renderAccessFooter` renders content directly below a row, and
  `getAccessClassName` flags a row so CSS can decorate it. `membersTitle` overrides the
  default "N members" heading and `searchGroupName` the search results heading.

  Inviting by email does not always make sense, so `allowInvitation={false}` now restricts
  the selection to the users returned by `onSearchUsers`.

### Patch Changes

- Updated dependencies [9bf3545]
  - @gouvfr-lasuite/ui-tokens@3.2.0

## 1.1.2

### Patch Changes

- 🐛(components) resolve the calendar hooks to a single react-aria copy

## 1.1.1

### Patch Changes

- 🐛(components) locate the pdfjs wasm, fonts and cmaps assets

## 1.1.0

### Minor Changes

- ✨(components) add bottomMessage to DropdownMenu component #297
- e76f56e: Add an `inline` field variant to Input, TextArea and Select

  The label — and its new optional `labelDescription` — sits in a left column while the
  field takes the right one, on a single row. The label column hugs its content by default;
  use the new `labelWidth` prop to pin it and align several fields of the same form.
  `labelDescription` is associated with the control through `aria-describedby`.

  As a prerequisite, the `Select` label is now rendered as a sibling of `.c__select` instead
  of one of its children, so that every field component exposes the same `.c__field`
  structure. Styling that targets `.c__select__label` is unaffected; only stylesheets
  relying on the descendant selector `.c__select .c__select__label` need updating.

  Disabled labels also change colour across **every** variant: the
  `forms-labelledbox--label-color--{small,big}--disabled` tokens resolved to
  `content.semantic.neutral.secondary`, a regular text colour, and now resolve to
  `content.semantic.disabled.primary` as the design requires.

## 1.0.0

### Major Changes

- Merge the La Suite UI Kit and Cunningham React component libraries into the
  canonical `@gouvfr-lasuite/ui-components` package.
- Expose SVG components from `/icons` and provide explicit public paths for
  component styles, Material Icons and the Roboto, Marianne and La Suite fonts.
- Use the enriched UI Kit provider as the single public `CunninghamProvider`.
- Publish the unified component library as the stable 1.0.0 release.

### Historical UI Kit releases

The entries below were published under `@gouvfr-lasuite/ui-kit`.

## 0.28.1

### Minor Changes

- ✨(front) rework file uploader dropzone states
- ♻️(front) surface import feedback through the uploader description

### Patch Changes

- 🌐(front) complete upload and import translations
- 🐛(front) keep dropzone size stable while dragging

## 0.28.0

### Minor Changes

- ✨(front) add file upload component family
- ✨(front) unify ShareModal invitation search field
- ♻️(front) refresh UserMenu layout and actions
- ✨(front) add Alert component with custom icons
- ✨(front) add ShareImportModal for importing contacts

### Patch Changes

- 🔧(tooling) stabilize Storybook component testing
- 💄(UserAvatar) add linear-gradient
- 💄(front) refresh share modal styling

## 0.27.0

### Minor Changes

- ✨(front) add StorageGauge component family

## 0.26.0

### Patch Changes

- 🐛(front) dismiss filter sub-panel on click outside, not hover out
- ♻️(front) keep SmartScroller arrows mounted for smooth fades
- ♻️(front) improve SmartScroller blurry gradient
- 🐛(front) fix SmartScroller button background
- 💄(front) refresh the mini file icons
- ✨(front) add a reset row to Filter
- ✨(front) add a reset row to SearchFilter
- ♻️(front) use Icon components for menu item affordances

## 0.25.0

### Minor Changes

- 🐛(tree-view) remove pointer-events rules breaking drag-and-drop #215
- 📱(user-menu) add withMobileView prop to hide mobile view rendering #264
- ♿️(user-menu) add accessibility to user menu item #265

## 0.24.0

### Minor Changes

- ♿️(menu) add opensInNewWindow for external link aria-label #246
- 🚸(LaGaufreV2) automatic positionning #260
- ✨(filter) add custom sub-element support to options
- ✨(help-menu) add legal links and custom options
- ✨(front) add SmartScroller component
- ✨(front) add a reset row to Filter
- ✨(front) add a reset row to SearchFilter and ui revamp
- ✨(front) align menu item to figma ( mainly smaller )

## 0.23.2

### Minor Changes

- ✨(icons) update icons library

## 0.23.1

### Minor Changes

- ♿(i18n) add german and spanish gaufre translations #242

### Patch Changes

- 🐛(front) fix export icons files

## 0.23.0

### Major Changes

- 💥(frontend) add dedicated icons entrypoint

### Patch Changes

- 🐛(front) fix the import styles files

### Minor Changes

- ✨(front) resync all ui-kit icons
- ✨(front) mark as deprecated the icons more present in the UI kit's Figma

## 0.22.0

### Minor Changes

- ♻️(front) replace FilePreviewer headerRightContent with customHeaderActions

## 0.21.0

### Minor Changes

- ✨(front) add FilePreview component and viewers
- ✨(front) add FileIcon component
- ✅(test) add Playwright component tests

## 0.20.2

### Patch Changes

- 🐛(dropdown) fix to hide icon when no icon prop is passed

## 0.20.1

### Patch Changes

- 🐛(filter) prevent label wrapping in constrained containers #190

## 0.20.0

### Minor Changes

- add Figma-to-React SVG icon generation script
- add IconSvg wrapper component
- add auto-generated SVG icon components
- Dropdown menu: submenus, tiny variant, keepOpen
- add Layout footer support in left panel
- add SearchFilter component (search + filtering)
- add StorageGauge component (storage usage gauge)
- add FeedbackForm component (feedback form)
- add HelpMenu component (help menu)

### Patch Changes

- hide waffle icon from screen readers
- Clicking between nodes no longer triggers phantom selection.
- reorganize stories and export SVG icons
- Context menu: keepOpen support

## 0.19.10

### Patch Changes

- fix user menu style

## 0.19.9

### Patch Changes

- ignore right-click events from portals for ContextMenu

## 0.19.8

### Patch Changes

- Fix typos
- Fix the share modal design to match figma sketches

## 0.19.7

### Patch Changes

- remove unused cunningham-react style imports messing css priority
- fix restricted access french translation

## 0.19.6

### Patch Changes

- upgrade cunningham-react to 4.2.0

## 0.19.5

### Patch Changes

- Fix the delete option visibility in access role dropdown

## 0.19.4

### Patch Changes

- Fix the delete option visibility in access role dropdown

## 0.19.3

### Patch Changes

- Fix the ReleaseNoteModal component

## 0.19.2

### Minor Changes

- add can_delete property and improve ShareModal Storybook docs

## 0.19.1

### Minor Changes

- Add ReleaseNoteModal component
- Move delete access into AccessRoleDropdown.

### Minor Changes

- Fix and improve dropdown menu focus and semantics

### Patch Changes

- Fix update type apiUrl in LaGaufreV2 component
- Fix animation on OnboardingModal

## 0.19.0

### Minor Changes

- Add ContextMenu component
- Add OnBoardingModal component

## 0.18.7

### Minor Changes

- Update ShareModal and dropdown to show more informations

### Patch Changes

- Fix CSS syntax issue in QuickSearch component

## 0.18.6

### Minor Changes

- Update `UserAvatar` and `UserMenu` components to stick to the Figma design
- Upgrade to latest Cunningham tokens (@openfun/cunningham-_ -> @gouvfr-lasuite/cunningham-_)
- Export White Label & ANCT themes with light/dark variants
- Export `getUIKitThemesFromGlobals` utility function to create a custom from UI Kit globals and overrides

### Patch Changes

- Fix icon size CSS selector specificity issue

## 0.18.5

### Minor Changes

- Add props to customize row in TreeView component

## 0.18.4

### Patch Changes

- fix LaGaufreV2 component rerender and add headerLogo for mobile

## 0.18.3

### Patch Changes

- fixes the responsiveness of the User Menu component

## 0.18.2

### Patch Changes

- fix missing export LaGaufreV2 component

## 0.18.1

### Minor Changes

- Add Gaufre V2 component

## 0.18.0

### Major changes

- Add pagination to the tree components

### Patch Changes

- Several patch fixes after the uikit v2 refactoring

## 0.17.2

### Patch Changes

- Make "build" command cross-platform compatible
- fix missing css variable replacement

## 0.17.1

### Patch Changes

- update styles to use the new globals tokens

## 0.17.0

### Major Changes

- switch and adapt all components to cunningham v4

## 0.16.2

### Patch Changes

- a11y: improves keyboard accessibility in the TreeView component
- a11y: Enable child node loading and fold/unfold via keyboard without requiring an initial mouse click.
- a11y: Expose useArrowRoving hook
- a11y: improves keyboard accessibility in the TreeView component
- a11y: Enable child node loading and fold/unfold via keyboard without requiring an initial mouse click.
- badge: fix the export

## 0.16.1

### Patch Changes

- Remove zindex on layout header
- Remove backdrop zindex

## 0.16.0

### Minor Changes

- Add dndRootElement for drag and drop functionality

## 0.15.0

### Minor Changes

- Make Footer configurable
- Add custom translation to share modal
- Make LanguagePicker component reusable and customizable
- Add UserMenu component

### Patch Changes

- Fix vertical separator stretch behavior

## 0.14.0

### Minor Changes

- Add vertical separator component

## 0.13.0

### Major Changes

- Remove base64 fonts and roboto from styles

### Minor Changes

- Remove ProConnect button logo from style

## 0.12.0

### Minor Changes

- Customize disable state of button link
- Improve active states look and feel for button component

### Removed

- Remove the import-locales script in favor of cunningham locale import

## 0.11.0

### Minor Changes

- Update cunningham version to 3.2.1

## 0.10.0

### Minor Changes

- Add cannot view feature to share modal

## 0.9.0

### Minor Changes

- Added link reach and role handling in ShareModal

### Patch Changes

- Make tooltip word break for multiline overflow

## 0.8.2

### Patch Changes

- add react 19 as peer dependency

## 0.8.1

### Patch Changes

- Improve hero css to avoid collision

## 0.8.0

### Minor Changes

- add icon component
- add material filled icons

## 0.7.0

### Minor Changes

- export avatar utils
- Do not show remove access option if the deleteAccess prop is not provided

### Patch Changes

- Fix the keyDown event propagation in TreeViewItem

## 0.6.0

### Minor Changes

- add separator for the filter component

### Patch Changes

- fix the cunningham file because the refs were not used correctly
- fix ShareModal

## 0.5.0

### Minor Changes

- add Badge component
- add controlled left-panel

### Patch Changes

- update react-aria deps

## 0.4.1

### Patch Changes

- hide the user list and enter in the Share Modal component if we can't update

## 0.4.0

### Minor Changes

- add filter component

## 0.3.0

### Minor Changes

- add ShareModal component and utils components
- add topMessage for DropdownMenu
- add Avatar component
- add UserRow commponent

### Patch changes

- fix useTree hook

## 0.2.0

### Minor Changes

- add Hero component
- add Footer component
- add La Gaufre component
- add hideLeftPanelOnDesktop on MainLayout

### Patch changes

- remove unused tokens
- fix locales format, frFR to fr-FR

## 0.1.10

### Patch Changes

- (tree-view) update node values when the tree has changed

## 0.1.9

### Patch Changes

- (tree-view) fix event propagation

## 0.1.8

### Patch Changes

- (tree-view) fixed the incessant row re-rendering

## 0.1.7

### Patch Changes

- (tree-view) fix updateNode method

## 0.1.6

### Patch Changes

- (tree-view) add getAncestors to the useTree hook

## 0.1.5

### Patch Changes

- (tree-view) Add getNode to the useTree hook

## 0.1.4

### Patch Changes

- Add RightPannel component
- Add TreeProvider and useTreeContext

## 0.1.3

### Patch Changes

- Adjusted the position of the separator in the TreeView component
- Added logic to update child elements when a parent element is updated in the useTree hook

## 0.1.2

### Patch Changes

- Updated logic of the TreeView component's onMove method

## 0.1.1

### Patch Changes

- Improve accessibility for DropdownMenu
- Fixed addChild method for useTree hook
- Fixed onMove method for TreeView

## 0.1.0

### Minor Changes

- Add resetTree method to useTree hook
- Add default opened node to TreeView

## 0.0.2

### Patch Changes

- Update react to 19.0.0
- Update cunningham to 3.0.0

## 0.0.1

### Major Changes

- Add basic components: button, datagrid, dropdown-menu, modal, layouts, provider, quick-search, tabs, tree-view
- Add storybook
- Add custom cunningham.ts file
- Still a WIP version

[unreleased]: https://github.com/suitenumerique/ui-kit/compare/@gouvfr-lasuite/ui-components@1.5.0...main
[1.5.0]: https://github.com/suitenumerique/ui-kit/compare/@gouvfr-lasuite/ui-components@1.4.0...@gouvfr-lasuite/ui-components@1.5.0
[1.4.0]: https://github.com/suitenumerique/ui-kit/compare/@gouvfr-lasuite/ui-components@1.3.0...@gouvfr-lasuite/ui-components@1.4.0
[1.3.0]: https://github.com/suitenumerique/ui-kit/compare/@gouvfr-lasuite/ui-components@1.2.0...@gouvfr-lasuite/ui-components@1.3.0
[1.2.0]: https://github.com/suitenumerique/ui-kit/compare/@gouvfr-lasuite/ui-components@1.1.2...@gouvfr-lasuite/ui-components@1.2.0
[1.1.2]: https://github.com/suitenumerique/ui-kit/compare/@gouvfr-lasuite/ui-components@1.1.1...@gouvfr-lasuite/ui-components@1.1.2
[1.1.1]: https://github.com/suitenumerique/ui-kit/compare/@gouvfr-lasuite/ui-components@...@gouvfr-lasuite/ui-components@1.1.1
[1.1.0]: https://github.com/suitenumerique/ui-kit/compare/v1.0.0...@gouvfr-lasuite/ui-components@1.1.0
[1.0.0]: https://github.com/suitenumerique/ui-kit/compare/v0.28.1...v1.0.0
[0.28.1]: https://github.com/suitenumerique/ui-kit/compare/v0.28.0...v0.28.1
[0.28.0]: https://github.com/suitenumerique/ui-kit/compare/v0.27.0...v0.28.0
[0.27.0]: https://github.com/suitenumerique/ui-kit/compare/v0.26.0...v0.27.0
[0.26.0]: https://github.com/suitenumerique/ui-kit/compare/v0.25.0...v0.26.0
[0.25.0]: https://github.com/suitenumerique/ui-kit/compare/v0.24.0...v0.25.0
[0.24.0]: https://github.com/suitenumerique/ui-kit/compare/v0.23.2...v0.24.0
[0.23.2]: https://github.com/suitenumerique/ui-kit/compare/v0.23.1...v0.23.2
[0.23.1]: https://github.com/suitenumerique/ui-kit/compare/v0.23.0...v0.23.1
[0.23.0]: https://github.com/suitenumerique/ui-kit/compare/v0.22.0...v0.23.0
[0.22.0]: https://github.com/suitenumerique/ui-kit/compare/v0.21.0...0.22.0
[0.21.0]: https://github.com/suitenumerique/ui-kit/compare/v0.2.2...v0.21.0
[0.20.2]: https://github.com/suitenumerique/ui-kit/compare/v0.2.1...v0.20.2
[0.20.1]: https://github.com/suitenumerique/ui-kit/compare/v0.2.0...v0.20.1
[0.20.0]: https://github.com/suitenumerique/ui-kit/compare/v0.18.6...v0.20.0
[0.18.6]: https://github.com/suitenumerique/ui-kit/compare/v0.18.5...v0.18.6
[0.18.5]: https://github.com/suitenumerique/ui-kit/compare/v0.18.4...v0.18.5
[0.18.4]: https://github.com/suitenumerique/ui-kit/compare/v0.18.3...v0.18.4
[0.18.3]: https://github.com/suitenumerique/ui-kit/compare/v0.18.2...v0.18.3
[0.18.2]: https://github.com/suitenumerique/ui-kit/compare/v0.18.1...v0.18.2
[0.18.1]: https://github.com/suitenumerique/ui-kit/compare/v0.18.0...v0.18.1
[0.18.0]: https://github.com/suitenumerique/ui-kit/compare/v0.17.2...v0.18.0
[0.17.2]: https://github.com/suitenumerique/ui-kit/compare/v0.17.1...v0.17.2
[0.17.1]: https://github.com/suitenumerique/ui-kit/compare/v0.17.0...v0.17.1
[0.17.0]: https://github.com/suitenumerique/ui-kit/compare/v0.16.2...v0.17.0
[0.16.2]: https://github.com/suitenumerique/ui-kit/compare/v0.16.1...v0.16.2
[0.16.1]: https://github.com/suitenumerique/ui-kit/compare/v0.16.0...v0.16.1
[0.16.0]: https://github.com/suitenumerique/ui-kit/compare/v0.15.0...v0.16.0
[0.15.0]: https://github.com/suitenumerique/ui-kit/compare/v0.14.0...v0.15.0
[0.14.0]: https://github.com/suitenumerique/ui-kit/compare/v0.13.0...v0.14.0
[0.13.0]: https://github.com/suitenumerique/ui-kit/compare/v0.12.0...v0.13.0
[0.12.0]: https://github.com/suitenumerique/ui-kit/compare/v0.11.0...v0.12.0
[0.11.0]: https://github.com/suitenumerique/ui-kit/compare/v0.10.0...v0.11.0
[0.10.0]: https://github.com/suitenumerique/ui-kit/compare/v0.9.0...v0.10.0
[0.9.0]: https://github.com/suitenumerique/ui-kit/compare/v0.8.2...v0.9.0
[0.8.2]: https://github.com/suitenumerique/ui-kit/compare/v0.8.1...v0.8.2
[0.8.1]: https://github.com/suitenumerique/ui-kit/compare/v0.8.0...v0.8.1
[0.8.0]: https://github.com/suitenumerique/ui-kit/compare/v0.7.0...v0.8.0
[0.7.0]: https://github.com/suitenumerique/ui-kit/compare/v0.6.0...v0.7.0
[0.6.0]: https://github.com/suitenumerique/ui-kit/compare/v0.5.0...v0.6.0
[0.5.0]: https://github.com/suitenumerique/ui-kit/compare/v0.4.1...v0.5.0
[0.4.1]: https://github.com/suitenumerique/ui-kit/compare/v0.4.0...v0.4.1
[0.4.0]: https://github.com/suitenumerique/ui-kit/compare/v0.3.0...v0.4.0
[0.3.0]: https://github.com/suitenumerique/ui-kit/compare/v0.2.0...v0.3.0
[0.2.0]: https://github.com/suitenumerique/ui-kit/compare/v0.1.10...v0.2.0
[0.1.10]: https://github.com/suitenumerique/ui-kit/compare/v0.1.9...v0.1.10
[0.1.9]: https://github.com/suitenumerique/ui-kit/compare/v0.1.8...v0.1.9
[0.1.8]: https://github.com/suitenumerique/ui-kit/compare/v0.1.7...v0.1.8
[0.1.7]: https://github.com/suitenumerique/ui-kit/compare/v0.1.6...v0.1.7
[0.1.6]: https://github.com/suitenumerique/ui-kit/compare/v0.1.5...v0.1.6
[0.1.5]: https://github.com/suitenumerique/ui-kit/compare/v0.1.4...v0.1.5
[0.1.4]: https://github.com/suitenumerique/ui-kit/compare/v0.1.3...v0.1.4
[0.1.3]: https://github.com/suitenumerique/ui-kit/compare/v0.1.2...v0.1.3
[0.1.2]: https://github.com/suitenumerique/ui-kit/compare/v0.1.1...v0.1.2
[0.1.1]: https://github.com/suitenumerique/ui-kit/compare/v0.1.0...v0.1.1
[0.1.0]: https://github.com/suitenumerique/ui-kit/compare/v0.0.2...v0.1.0
[0.0.2]: https://github.com/suitenumerique/ui-kit/compare/v0.0.1...v0.0.2
[0.0.1]: https://github.com/suitenumerique/ui-kit/compare/e9aeb1b9551c387368ea0211fe9a468dfb12a0ce...v0.0.1
