import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PortalTransition, type PortalIntroKind } from "@/components/portal/PortalTransition";

describe("portal transition", () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("uses a 3 second first intro, skips on a key press, then uses the shorter repeat", async () => {
    const view = render(
      <PortalTransition kind="login" loading onRetry={vi.fn()} failed={false}>
        <p>Destination</p>
      </PortalTransition>,
    );

    expect(screen.getByRole("heading", { name: "Welcome back." })).toBeVisible();
    expect(view.container.querySelector(".portal-transition")).toHaveStyle({
      "--intro-duration": "3000ms",
    });

    fireEvent.keyDown(window, { key: "Enter" });
    expect(view.container.querySelector(".portal-transition")).toHaveClass(
      "portal-transition--held",
    );

    view.unmount();
    const repeat = render(
      <PortalTransition kind="login" loading onRetry={vi.fn()} failed={false}>
        <p>Destination</p>
      </PortalTransition>,
    );
    expect(repeat.container.querySelector(".portal-transition")).toHaveStyle({
      "--intro-duration": "1200ms",
    });
  });

  it("shows a retry after the auth loading frame has held for eight seconds", async () => {
    const onRetry = vi.fn();
    const view = render(
      <PortalTransition kind="portal" loading onRetry={onRetry} failed={false}>
        <p>Destination</p>
      </PortalTransition>,
    );

    await act(async () => {
      await vi.advanceTimersByTimeAsync(3000);
    });
    expect(view.container.querySelector(".portal-transition")).toHaveClass(
      "portal-transition--held",
    );
    await act(async () => {
      await vi.advanceTimersByTimeAsync(8000);
    });

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Your workspace is taking longer than usual to open.",
    );
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it("uses the distinct copy for each destination", () => {
    const kinds: Array<[PortalIntroKind, string, string]> = [
      ["register", "Bring the rough idea.", "We'll shape it into something real."],
      ["account", "Everything you're building.", "Gathered in one place."],
      ["portal", "From first spark to shipped.", "Opening your workspace."],
    ];

    for (const [kind, headline, subline] of kinds) {
      const { unmount } = render(
        <PortalTransition kind={kind} loading onRetry={vi.fn()} failed={false}>
          <p>Destination</p>
        </PortalTransition>,
      );
      expect(screen.getByRole("heading", { name: headline })).toBeVisible();
      expect(screen.getByText(subline)).toBeVisible();
      unmount();
    }
  });
});
