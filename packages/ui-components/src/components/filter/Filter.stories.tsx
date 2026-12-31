import type { Meta, StoryObj } from "@storybook/react";

import { Filter, FilterOption } from "./Filter";
import { useRef, useState } from "react";
import { Key } from "react-aria-components";
import { Button } from ":/components/button";
import { CalendarRange } from ":/components/calendar/CalendarAux";
import { DateValue } from "@internationalized/date";

/**
 * The `Filter` component is a single-select dropdown built on react-aria's
 * `Select`. It renders a labelled trigger button that reflects the current
 * selection (`label : value`) and opens a list of options in a popover. It is
 * meant for the inline, toolbar-style filters you place above a list or table.
 *
 * Highlights:
 *
 * - **Controlled or uncontrolled.** Use `defaultValue` to let the
 *   component own its state, or `value` + `onChange` to drive it
 *   from your own state.
 * - **Custom option rendering.** Each option can supply a `render` function to
 *   display icons or richer content instead of a plain label.
 * - **Separators.** Set `showSeparator` on an option to draw a divider after it.
 * - **Built-in reset.** Once a value is selected, a "Reset" row appears above the
 *   options to clear the selection. It is enabled by default; pass
 *   `showReset={false}` to hide it (e.g. when a value must always be selected).
 * - **Sub-panels.** An option can expose a `subContent` panel (e.g. a date-range
 *   picker) that opens on hover, with `select` / `close` helpers to drive the
 *   parent selection.
 *
 * ## Basic usage
 *
 * ```tsx
 * import { Filter, FilterOption } from "@gouvfr-lasuite/ui-components";
 *
 * const options: FilterOption[] = [
 *   { label: "All", value: "all" },
 *   { label: "File", value: "file" },
 *   { label: "Folder", value: "folder" },
 * ];
 *
 * export const MyFilter = () => (
 *   <Filter label="Type" options={options} defaultValue="file" />
 * );
 * ```
 *
 * ## `FilterProps`
 *
 * `FilterProps` extends react-aria's `SelectProps`, so every selection-related
 * prop (`value`, `defaultValue`, `onChange`,
 * `isDisabled`, …) is available in addition to the props below.
 *
 * | Prop | Type | Description |
 * |------|------|-------------|
 * | `label` | `string` | Text shown on the trigger button; combined with the selected option's label once a value is picked |
 * | `options` | `FilterOption[]` | The selectable entries |
 * | `showReset` | `boolean?` | Show a built-in "Reset" row (with an undo icon) above the options that clears the selection. Defaults to `true`; only visible while a value is selected |
 * | `resetLabel` | `string?` | Label of the reset row, e.g. "Reset the type filter". Defaults to "Reset" |
 * | `defaultValue` | `Key \| null?` | Initial selection in uncontrolled mode |
 * | `value` | `Key \| null?` | Selected value in controlled mode |
 * | `onChange` | `(key: Key \| null) => void` | Fires when the user picks an option |
 *
 * ## `FilterOption`
 *
 * `FilterOption` extends Cunningham's `Option` (`label`, `value`, `render`, …).
 *
 * | Property | Type | Description |
 * |----------|------|-------------|
 * | `label` | `string` | Text shown in the row and in the trigger when selected |
 * | `value` | `string` | Stable key used for selection |
 * | `render` | `() => ReactNode` | Custom row content (e.g. an icon + label) |
 * | `showSeparator` | `boolean?` | Draw a divider after this option |
 * | `isChecked` | `boolean?` | Force the checkmark on this row |
 * | `subContent` | `(helpers) => ReactNode` | Render a hover sub-panel; `helpers` exposes `select()` and `close()` |
 */
const meta: Meta<typeof Filter> = {
  title: "Components/Filter",
  component: Filter,
  tags: ["autodocs"],
  parameters: {
    layout: "fullscreen",
  },
  argTypes: {
    label: {
      description:
        "Text shown on the trigger button; combined with the selected option's label once a value is picked",
      control: "text",
    },
    options: {
      description: "The selectable entries",
      control: false,
    },
    showReset: {
      description:
        'Show a built-in "Reset" row above the options that clears the selection; visible only while a value is selected',
      control: "boolean",
    },
    resetLabel: {
      description:
        'Label of the reset row, e.g. "Reset the type filter". Defaults to "Reset"',
      control: "text",
    },
    defaultValue: {
      description: "Initial selection in uncontrolled mode",
      control: "text",
    },
    value: {
      description: "Selected value in controlled mode",
      control: false,
    },
    onChange: {
      description: "Fires when the user picks an option",
      control: false,
    },
  },
  decorators: [
    (Story) => (
      <div style={{ padding: "3em" }}>
        {/* 👇 Decorators in Storybook also accept a function. Replace <Story/> with Story() to enable it  */}
        <Story />
      </div>
    ),
  ],
};

export default meta;
type Story = StoryObj<typeof meta>;

const OPTIONS: FilterOption[] = [
  {
    label: "All",
    value: "all",
  },
  {
    label: "File",
    value: "file",
  },
  {
    label: "Folder",
    value: "folder",
  },
];

const OPTIONS_CUSTOM: FilterOption[] = [
  {
    label: "File",
    render: () => (
      <div style={{ display: "flex", alignItems: "center", gap: "0.5em" }}>
        <span className="material-icons">file_present</span> File
      </div>
    ),
    value: "file",
  },
  {
    label: "Folder",
    value: "folder",
    showSeparator: true,

    render: () => (
      <div style={{ display: "flex", alignItems: "center", gap: "0.5em" }}>
        <span className="material-icons">folder</span> Folder
      </div>
    ),
  },
  {
    label: "Reset",
    render: () => (
      <div style={{ display: "flex", alignItems: "center", gap: "0.5em" }}>
        <span className="material-icons">all_inclusive</span> All
      </div>
    ),
    value: "all",
  },
];

/**
 * The simplest setup: the component manages its own selection state. Nothing is
 * selected on first render, so the trigger shows just the `label`. Picking an
 * option updates the button to read `Type : <option>`.
 */
export const Uncontrolled: Story = {
  args: {
    label: "Type",
    options: OPTIONS,
  },
};

/**
 * Same uncontrolled behaviour, but `defaultValue` pre-selects an option on
 * mount. The trigger renders in its active state and the matching row shows a
 * checkmark from the start.
 */
export const UncontrolledWithDefault: Story = {
  args: {
    label: "Type",
    defaultValue: "folder",
    options: OPTIONS,
  },
};

/**
 * A value is pre-selected, so opening the dropdown reveals the built-in **Reset**
 * row above the options. Clicking it clears the selection (the trigger falls back
 * to just the `label`) without leaving the menu. The row is shown by default and
 * only while something is selected.
 */
export const WithReset: Story = {
  args: {
    label: "Type",
    defaultValue: "file",
    options: OPTIONS,
  },
};

/**
 * Passing `showReset={false}` hides the reset row entirely — useful when the
 * filter should always keep a value selected and clearing it makes no sense.
 */
export const WithoutReset: Story = {
  args: {
    label: "Type",
    defaultValue: "file",
    options: OPTIONS,
    showReset: false,
  },
};

const OPTIONS_LONG: FilterOption[] = [
  {
    label: "Tous les documents disponibles",
    value: "all",
  },
  {
    label: "Fichiers partagés avec mon équipe",
    value: "file",
  },
  {
    label: "Dossiers récemment modifiés par un collaborateur",
    value: "folder",
  },
];

/**
 * Demonstrates how the component copes with long text in both the trigger label
 * and the option rows. Labels wrap / truncate gracefully so the filter stays
 * usable even with verbose content.
 */
export const LongLabels: Story = {
  args: {
    label: "Type de contenu à afficher dans la liste",
    options: OPTIONS_LONG,
  },
};

/**
 * Several filters laid out side by side in a width-constrained, horizontally
 * scrollable toolbar — the typical "filter bar" above a list. Shows that the
 * triggers keep their sizing and the popovers position correctly in a cramped
 * layout.
 */
export const MultipleInConstrainedContainer: Story = {
  render: () => (
    <div
      style={{
        maxWidth: "600px",
        border: "1px solid #ccc",
        padding: "1em",
        display: "flex",
        gap: "1em",
        alignItems: "center",
        overflowX: "auto",
      }}
    >
      <Filter
        label="Type de contenu à afficher"
        defaultValue="folder"
        options={[
          { label: "Dossier partagé avec l'équipe", value: "folder" },
          { label: "Fichier récemment modifié", value: "file" },
        ]}
      />
      <Filter
        label="Espace de travail collaboratif"
        defaultValue="public"
        options={[
          { label: "Espace public accessible à tous", value: "public" },
          { label: "Espace privé réservé aux membres", value: "private" },
        ]}
      />
      <Filter
        label="Emplacement du document dans l'arborescence"
        defaultValue="trash"
        options={[
          { label: "Corbeille des éléments supprimés", value: "trash" },
          { label: "Favoris marqués par l'utilisateur", value: "favorites" },
        ]}
      />
      <Button size="medium">Réinitialiser</Button>
    </div>
  ),
};

/**
 * Controlled mode: the parent owns the selection via `value` +
 * `onChange`. This example also uses `OPTIONS_CUSTOM`, so each row is
 * drawn with a `render` function (icon + label), and treats the "All" option as
 * a reset by clearing the selection. The Reset / Random buttons show that the
 * trigger always reflects the externally-driven state.
 */
export const Controlled: Story = {
  args: {
    label: "Type",
    options: OPTIONS_CUSTOM,
  },
  render: (args) => {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    const [selected, setSelected] = useState<Key | null>("folder");
    return (
      <div>
        <Filter
          label={args.label!}
          options={args.options!}
          showReset={args.showReset}
          value={selected}
          onChange={(key) => {
            if (key === "all") {
              setSelected(null);
            } else {
              setSelected(key);
            }
          }}
        />
        <div style={{ display: "flex", gap: "1em", marginTop: "1em" }}>
          <Button size="medium" onClick={() => setSelected(null)}>
            Reset
          </Button>
          <Button
            size="medium"
            onClick={() =>
              setSelected(
                OPTIONS_CUSTOM[
                  Math.floor(Math.random() * OPTIONS_CUSTOM.length)
                ].value as Key,
              )
            }
          >
            Random
          </Button>
        </div>
      </div>
    );
  },
};

type DateRangeValue = { start: DateValue; end: DateValue };

const formatRange = (range: DateRangeValue) =>
  `${range.start.toString()} – ${range.end.toString()}`;

/**
 * A filter whose last option ("Custom") declares a `subContent` panel. The row
 * renders with a chevron and, on hover, opens a sub-panel hosting a
 * `CalendarRange` date picker.
 *
 * The `subContent` callback receives two helpers:
 *
 * - `select()` — sets the Filter's selected key to this option's value.
 * - `close()` — closes the sub-panel and the Filter popover.
 *
 * Here, confirming the calendar (`onOk`) calls both to commit the range and
 * dismiss the menu, while the option's `label` is rewritten to show the chosen
 * range. Cancelling just closes the panel.
 */
export const UpdatedWithDateRange: Story = {
  render: () => {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    const [selected, setSelected] = useState<Key | null>(null);
    // eslint-disable-next-line react-hooks/rules-of-hooks
    const [range, setRange] = useState<DateRangeValue | null>(null);

    const reset = () => {
      setSelected(null);
      setRange(null);
    };

    // eslint-disable-next-line react-hooks/rules-of-hooks
    const pendingRangeRef = useRef<DateRangeValue | null>(null);

    const options: FilterOption[] = [
      { label: "Today", value: "today" },
      { label: "Yesterday", value: "yesterday" },
      { label: "Last week", value: "lastWeek", showSeparator: true },
      {
        label: range && selected === "custom" ? formatRange(range) : "Custom",
        value: "custom",
        subContent: ({ select, close }) => (
          <CalendarRange
            onChange={(range) => {
              pendingRangeRef.current = range;
            }}
            onOk={() => {
              const picked = pendingRangeRef.current;
              if (picked) {
                setRange(picked);
              }
              select();
              close();
            }}
            onCancel={close}
          />
        ),
      },
    ];

    return (
      <div style={{ display: "flex", gap: "1em", alignItems: "center" }}>
        <Filter
          label="Updated"
          options={options}
          value={selected}
          onChange={setSelected}
        />
        <Button size="medium" onClick={reset}>
          Reset
        </Button>
      </div>
    );
  },
};
