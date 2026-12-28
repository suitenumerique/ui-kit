import { test, expect } from "@playwright/experimental-ct-react";
import type { Page } from "@playwright/test";
import { TestButton } from "../helpers/mount-button";

// Distances from the outer edge of the button, 1px border included.
const measure = async (page: Page) => {
  const button = (await page.getByRole("button").boundingBox())!;
  const boxOf = async (selector: string) => {
    const locator = page.locator(selector);
    return (await locator.count()) ? locator.boundingBox() : null;
  };
  const label = await boxOf("[data-testid=label]");
  const icon = await boxOf(".c__button__icon");
  const sides = (box: typeof label) =>
    box && {
      left: Math.round(box.x - button.x),
      right: Math.round(button.x + button.width - box.x - box.width),
    };
  return { height: button.height, label: sides(label), icon: sides(icon) };
};

// Polled: buttons animate their paddings when their props change.
const expectLayout = (page: Page, layout: Record<string, unknown>) =>
  expect(async () => expect(await measure(page)).toMatchObject(layout)).toPass({
    timeout: 3_000,
  });

const SIZES = [
  { size: "medium", height: 40, label: 17, icon: 9 },
  { size: "small", height: 32, label: 13, icon: 9 },
  { size: "nano", height: 24, label: 9, icon: 5 },
] as const;

test.describe("Button sizes", () => {
  for (const { size, height, label, icon } of SIZES) {
    test(`${size}: keeps its own side paddings with or without an icon`, async ({
      mount,
      page,
    }) => {
      const component = await mount(<TestButton size={size} label="Label" />);
      await expectLayout(page, {
        height,
        label: { left: label, right: label },
      });

      await component.update(<TestButton size={size} label="Label" withIcon />);
      await expectLayout(page, {
        height,
        icon: { left: icon },
        label: { right: label },
      });

      await component.update(
        <TestButton size={size} label="Label" withIcon iconPosition="right" />,
      );
      await expectLayout(page, {
        height,
        icon: { right: icon },
        label: { left: label },
      });
    });
  }
});
