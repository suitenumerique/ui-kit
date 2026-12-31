import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRef, ReactElement } from "react";
import {
  MentionElement,
  MentionFile,
  MentionUser,
} from ":/components/mention";
import { CunninghamProvider } from ":/components/provider";

const renderMention = (mention: ReactElement, currentLocale = "en-US") =>
  render(
    <CunninghamProvider currentLocale={currentLocale}>
      <p data-testid="text">{mention}</p>
    </CunninghamProvider>,
  );

describe("<MentionFile/>", () => {
  it("is a link named by its label with href", () => {
    renderMention(
      <MentionFile
        type="doc"
        label="Manifesto"
        href="/docs/1"
        className="custom"
      />,
    );

    const link = screen.getByRole("link", { name: "Manifesto" });
    expect(link).toHaveAttribute("href", "/docs/1");
    expect(link).not.toHaveAttribute("type");
    expect(link).toHaveClass("c__mention", "c__mention--doc", "custom");
  });

  it("is a button that does not submit forms with onClick", async () => {
    const onClick = vi.fn();
    renderMention(
      <MentionFile type="block" label="First words" onClick={onClick} />,
    );

    const button = screen.getByRole("button", { name: "First words" });
    expect(button).toHaveAttribute("type", "button");
    await userEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("is plain text without href nor onClick", () => {
    renderMention(<MentionFile type="folder" label="Projects" />);

    expect(screen.getByText("Projects")).toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it.each([
    ["no-access", "en-US", "No access"],
    ["not-found", "en-US", "Removed or not found"],
    ["no-access", "fr-FR", "Accès non autorisé"],
    ["not-found", "fr-FR", "Supprimé ou introuvable"],
  ] as const)("translates the %s status in %s", (status, locale, text) => {
    renderMention(<MentionFile type="doc" status={status} />, locale);

    expect(screen.getByTestId("text")).toHaveTextContent(text);
  });

  it("replaces the icon, and needs no type then", () => {
    renderMention(
      <MentionFile icon={<b>PDF</b>} label="Report" href="/report" />,
    );

    // The icon is not part of the name.
    const link = screen.getByRole("link", { name: "Report" });
    expect(link).toHaveTextContent("PDFReport");
    expect(link.querySelector("svg")).toBeNull();
  });

  it("removes the icon with null", () => {
    renderMention(
      <MentionFile type="doc" icon={null} label="Manifesto" href="/docs/1" />,
    );

    const link = screen.getByRole("link", { name: "Manifesto" });
    expect(link.querySelector(".c__mention__icon")).toBeNull();
  });

  it("keeps the title and the accessible name given to an available file", () => {
    renderMention(
      <MentionFile
        type="doc"
        label="Notes"
        title="Notes of the meeting"
        aria-label="Notes, document"
        href="/docs/1"
      />,
    );

    expect(
      screen.getByRole("link", { name: "Notes, document" }),
    ).toHaveAttribute("title", "Notes of the meeting");
  });

  it("gives its element to a ref", () => {
    const ref = createRef<MentionElement>();
    renderMention(
      <MentionFile ref={ref} type="doc" label="Manifesto" href="/docs/1" />,
    );

    expect(ref.current).toBe(screen.getByRole("link", { name: "Manifesto" }));
  });

  it("never gives the title nor the link of an unavailable file", () => {
    // Such as props spread from JavaScript, which the types cannot check.
    const props = {
      label: "Secret",
      href: "/docs/1",
      onClick: vi.fn(),
      title: "Secret",
      "aria-label": "Secret",
      download: "Secret.pdf",
    };
    renderMention(
      <MentionFile type="doc" status="no-access" {...(props as object)} />,
    );

    const text = screen.getByTestId("text");
    expect(text).toHaveTextContent(/^No access$/);
    expect(text.innerHTML).not.toContain("Secret");
    expect(text.innerHTML).not.toContain("/docs/1");
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});

describe("<MentionUser/>", () => {
  it("is named by the user only, with a picture or initials", () => {
    renderMention(
      <>
        <MentionUser fullName="Amandine Salambo" onClick={vi.fn()} />
        <MentionUser fullName="Jules Verne" avatarSrc="/jules.png" href="/u" />
      </>,
    );

    expect(
      screen.getByRole("button", { name: "Amandine Salambo" }),
    ).toHaveTextContent("AS");
    const link = screen.getByRole("link", { name: "Jules Verne" });
    expect(link.querySelector("img")).toHaveAttribute("src", "/jules.png");
  });

  it("highlights the mentions of the current user", () => {
    renderMention(
      <>
        <MentionUser fullName="Amandine Salambo" isDirect href="/a" />
        <MentionUser fullName="Jules Verne" href="/j" />
      </>,
    );

    expect(screen.getByRole("link", { name: "Amandine Salambo" })).toHaveClass(
      "c__mention--direct",
    );
    expect(screen.getByRole("link", { name: "Jules Verne" })).not.toHaveClass(
      "c__mention--direct",
    );
  });

  it("does not highlight the current user on a brand background", () => {
    renderMention(
      <MentionUser fullName="Amandine Salambo" isDirect isOnBrand href="/a" />,
    );

    const link = screen.getByRole("link", { name: "Amandine Salambo" });
    expect(link).toHaveClass("c__mention--on-brand");
    expect(link).not.toHaveClass("c__mention--direct");
  });

  it("replaces the avatar", () => {
    renderMention(
      <MentionUser fullName="Assistant" icon={<b>AI</b>} href="/a" />,
    );

    const link = screen.getByRole("link", { name: "Assistant" });
    expect(link).toHaveTextContent("AIAssistant");
    expect(link.querySelector(".c__avatar")).toBeNull();
  });

  it("shows the name alone with a null icon", () => {
    renderMention(
      <MentionUser fullName="Amandine Salambo" icon={null} href="/a" />,
    );

    const link = screen.getByRole("link", { name: "Amandine Salambo" });
    expect(link).toHaveTextContent(/^Amandine Salambo$/);
    expect(link.querySelector(".c__mention__icon")).toBeNull();
  });

  it("only holds elements that are valid in a paragraph", () => {
    const { container } = renderMention(
      <MentionUser fullName="Amandine Salambo" />,
    );

    expect(container.querySelector("p div")).toBeNull();
  });
});
