import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CunninghamProvider } from ":/components/provider";
import { QuickSearch } from "./QuickSearch";
import { QuickSearchItem } from "./QuickSearchItem";

describe("QuickSearch", () => {
  const { scrollIntoView } = Element.prototype;

  beforeAll(() => {
    // jsdom has no layout; cmdk scrolls the highlighted item into view.
    Element.prototype.scrollIntoView = vi.fn();
  });

  afterAll(() => {
    Element.prototype.scrollIntoView = scrollIntoView;
  });

  it("selects the highlighted item with Enter from a custom input", async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    render(
      <CunninghamProvider>
        <QuickSearch inputContent={<input aria-label="Custom search" />}>
          <QuickSearchItem id="alice" onSelect={onSelect}>
            Alice
          </QuickSearchItem>
        </QuickSearch>
      </CunninghamProvider>,
    );

    await user.click(screen.getByRole("textbox", { name: "Custom search" }));
    await user.keyboard("{Enter}");

    expect(onSelect).toHaveBeenCalledWith("alice");
  });

  it("lets Enter activate a button rendered in the results", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    const onSelect = vi.fn();
    render(
      <CunninghamProvider>
        <QuickSearch inputContent={<input aria-label="Custom search" />}>
          <QuickSearchItem id="alice" onSelect={onSelect}>
            Alice
          </QuickSearchItem>
          <button onClick={onClick}>Remove</button>
        </QuickSearch>
      </CunninghamProvider>,
    );

    screen.getByRole("button", { name: "Remove" }).focus();
    await user.keyboard("{Enter}");

    expect(onClick).toHaveBeenCalledTimes(1);
    expect(onSelect).not.toHaveBeenCalled();
  });
});
