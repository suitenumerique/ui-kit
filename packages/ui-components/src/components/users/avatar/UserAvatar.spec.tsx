import { fireEvent, render, screen } from "@testing-library/react";
import { UserAvatar } from ":/components/users";

describe("<UserAvatar/>", () => {
  it("shows the initials without a picture", () => {
    render(<UserAvatar fullName="Amandine Salambo" />);

    expect(screen.getByText("AS")).toBeInTheDocument();
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });

  it("shows the picture, named after the user", () => {
    render(<UserAvatar fullName="Amandine Salambo" src="/amandine.png" />);

    expect(
      screen.getByRole("img", { name: "Amandine Salambo" }),
    ).toHaveAttribute("src", "/amandine.png");
    expect(screen.queryByText("AS")).not.toBeInTheDocument();
  });

  it("falls back to the initials until it gets another picture", () => {
    const { rerender } = render(
      <UserAvatar fullName="Amandine Salambo" src="/missing.png" />,
    );

    fireEvent.error(screen.getByRole("img"));
    expect(screen.getByText("AS")).toBeInTheDocument();

    rerender(<UserAvatar fullName="Amandine Salambo" src="/amandine.png" />);
    expect(screen.getByRole("img")).toHaveAttribute("src", "/amandine.png");
  });
});
