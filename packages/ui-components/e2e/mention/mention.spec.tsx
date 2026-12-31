import { test, expect } from "@playwright/experimental-ct-react";
import type { Locator } from "@playwright/test";
import {
  TestMentionIcons,
  TestMentionLines,
  TestMentionNarrow,
} from "../helpers/mount-mention";

const LINES = [
  "line-doc",
  "line-grist",
  "line-folder",
  "line-block",
  "line-no-access",
  "line-user",
];

const hoverStyle = (mention: Locator) =>
  mention.evaluate((element) => {
    const { backgroundColor, inset } = getComputedStyle(element, "::before");
    return { backgroundColor, inset };
  });

test.describe("Mention in a text", () => {
  for (const line of LINES) {
    test(`${line}: keeps the height of the line`, async ({ mount, page }) => {
      await mount(<TestMentionLines />);

      const reference = await page.getByTestId("reference").boundingBox();
      const box = await page.getByTestId(line).boundingBox();
      expect(reference!.height).toBe(24);
      expect(box!.height).toBe(24);
    });
  }

  test("is cut with an ellipsis in a narrow container", async ({
    mount,
    page,
  }) => {
    await mount(<TestMentionNarrow />);

    const container = await page.getByTestId("container").boundingBox();
    const mention = await page.getByRole("link").boundingBox();
    expect(mention!.width).toBeLessThanOrEqual(container!.width);
    expect(mention!.height).toBe(24);

    const label = page.locator(".c__mention__label");
    const isCut = await label.evaluate((el) => el.scrollWidth > el.clientWidth);
    expect(isCut).toBe(true);
    await expect(label).toHaveCSS("text-overflow", "ellipsis");
  });
});

test.describe("Mention icon", () => {
  test("fits the icons that have no size of their own", async ({
    mount,
    page,
  }) => {
    await mount(<TestMentionIcons />);

    const iconWidth = async (name: string) => {
      const icon = page.getByRole("link", { name }).locator("> span > *");
      return (await icon.first().boundingBox())!.width;
    };
    expect(await iconWidth("Svg")).toBe(18);
    expect(await iconWidth("Font")).toBe(18);
    expect(await iconWidth("Avatar")).toBe(18);
    expect(await iconWidth("Sized")).toBe(12);
    expect((await page.getByTestId("line").boundingBox())!.height).toBe(24);
  });
});

test.describe("Mention states", () => {
  test("shows a background around the hovered mention", async ({
    mount,
    page,
  }) => {
    await mount(<TestMentionLines />);
    const file = page.getByTestId("line-doc").getByRole("link");
    const user = page.getByTestId("line-user").getByRole("link");
    const transparent = "rgba(0, 0, 0, 0)";

    expect((await hoverStyle(file)).backgroundColor).toBe(transparent);
    await file.hover();
    const hovered = await hoverStyle(file);
    expect(hovered.backgroundColor).not.toBe(transparent);
    expect(hovered.inset).toBe("-2px -2px -2px -3px");

    await user.hover();
    const hoveredUser = await hoverStyle(user);
    expect(hoveredUser.backgroundColor).toBe(hovered.backgroundColor);
    expect(hoveredUser.inset).toBe("-3px -2px -3px -3px");
  });

  test("shows a ring around the mention focused with the keyboard", async ({
    mount,
    page,
  }) => {
    await mount(<TestMentionLines />);

    await page.keyboard.press("Tab");
    const file = page.getByTestId("line-doc").getByRole("link");
    await expect(file).toBeFocused();
    await expect(file).toHaveCSS("outline-style", "solid");
    await expect(file).toHaveCSS("outline-width", "2px");
  });
});
