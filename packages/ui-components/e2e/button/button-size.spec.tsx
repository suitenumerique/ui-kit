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
  return {
    width: button.width,
    height: button.height,
    label: sides(label),
    icon: sides(icon),
    iconSize: icon?.width,
    gap: label && icon && Math.round(label.x - icon.x - icon.width),
  };
};

// Polled: buttons animate their paddings when their props change.
const expectLayout = (page: Page, layout: Record<string, unknown>) =>
  expect(async () => expect(await measure(page)).toMatchObject(layout)).toPass({
    timeout: 3_000,
  });

const SIZES = [
  { size: "large", height: 40, label: 16, icon: 9, iconSize: 24, gap: 7 },
  { size: "medium", height: 28, label: 10, icon: 5, iconSize: 20, gap: 5 },
  { size: "small", height: 24, label: 9, icon: 5, iconSize: 16, gap: 4 },
] as const;

test.describe("Button sizes", () => {
  for (const { size, height, label, icon, iconSize, gap } of SIZES) {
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
        iconSize,
        gap,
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

    test(`${size}: is a square around its icon`, async ({ mount, page }) => {
      await mount(<TestButton size={size} withIcon />);
      const side = (height - iconSize) / 2;
      await expectLayout(page, {
        width: height,
        height,
        icon: { left: side, right: side },
        iconSize,
      });
    });
  }

  test("is large by default", async ({ mount, page }) => {
    await mount(<TestButton label="Label" />);
    await expectLayout(page, { height: 40 });
  });

  for (const iconProps of [{ size: 12 }, { width: 12, height: 12 }]) {
    test(`keeps the ${Object.keys(iconProps).join(" and ")} given to an icon`, async ({
      mount,
      page,
    }) => {
      await mount(<TestButton withIcon iconProps={iconProps} />);
      await expectLayout(page, { height: 40, iconSize: 12 });
    });
  }
});

test.describe("Button focus", () => {
  for (const color of ["brand", "error"] as const) {
    test(`${color}: draws a detached ring and keeps the background`, async ({
      mount,
      page,
    }) => {
      await mount(<TestButton label="Label" color={color} />);
      const button = page.getByRole("button");
      const styleOf = (name: string) =>
        button.evaluate(
          (element, property) =>
            getComputedStyle(element).getPropertyValue(property),
          name,
        );
      const background = await styleOf("background-color");
      const ring = await button.evaluate((element, family) => {
        const probe = document.createElement("i");
        probe.style.color = `var(--c--contextuals--border--semantic--${family}--primary)`;
        element.parentElement!.append(probe);
        const { color: value } = getComputedStyle(probe);
        probe.remove();
        return value;
      }, color);

      await page.keyboard.press("Tab");
      await expect(button).toBeFocused();
      await expect(button).toHaveCSS("outline-color", ring);
      await expect(button).toHaveCSS("outline-style", "solid");
      await expect(button).toHaveCSS("outline-width", "2px");
      await expect(button).toHaveCSS("outline-offset", "2px");
      await expect(button).toHaveCSS("background-color", background);
    });
  }
});
