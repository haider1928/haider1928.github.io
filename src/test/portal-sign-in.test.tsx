import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ClientPortal } from "@/routes/portal";

const mockSupabase = vi.hoisted(() => ({
  auth: {
    getSession: vi.fn(),
    onAuthStateChange: vi.fn(),
    signInWithOAuth: vi.fn(),
    signInWithOtp: vi.fn(),
  },
}));

vi.mock("@/lib/supabase", () => ({
  getSupabase: () => mockSupabase,
}));

describe("portal sign-in", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSupabase.auth.getSession.mockResolvedValue({
      data: { session: null },
      error: null,
    });
    mockSupabase.auth.onAuthStateChange.mockReturnValue({
      data: { subscription: { unsubscribe: vi.fn() } },
    });
    mockSupabase.auth.signInWithOAuth.mockResolvedValue({ error: null });
    mockSupabase.auth.signInWithOtp.mockResolvedValue({ error: null });
  });

  it("sends a magic link and shows the email confirmation state", async () => {
    render(<ClientPortal buy={undefined} packageSlug={undefined} initialTab={undefined} />);

    fireEvent.change(await screen.findByLabelText("Email address"), {
      target: { value: "client@example.com" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Email me a sign-in link" }));

    expect(await screen.findByRole("heading", { name: "Check your email" })).toBeVisible();
    expect(screen.getByText("client@example.com").parentElement).toHaveTextContent(
      "We sent a sign-in link to client@example.com.",
    );
    expect(mockSupabase.auth.signInWithOtp).toHaveBeenCalledWith({
      email: "client@example.com",
      options: { emailRedirectTo: `${window.location.origin}/app` },
    });
    fireEvent.click(screen.getByRole("button", { name: "Use a different email" }));
    expect(await screen.findByLabelText("Email address")).toHaveValue("client@example.com");
  });

  it("shows a friendly recovery message if the email link cannot be sent", async () => {
    mockSupabase.auth.signInWithOtp.mockResolvedValueOnce({
      error: { message: "provider unavailable" },
    });
    render(<ClientPortal buy={undefined} packageSlug={undefined} initialTab={undefined} />);

    fireEvent.change(await screen.findByLabelText("Email address"), {
      target: { value: "client@example.com" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Email me a sign-in link" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "We couldn't send that link. Check your email and try again.",
    );
  });

  it("uses Google OAuth and displays a friendly error when it fails", async () => {
    mockSupabase.auth.signInWithOAuth.mockResolvedValueOnce({
      error: { message: "provider unavailable" },
    });
    render(<ClientPortal buy={undefined} packageSlug={undefined} initialTab={undefined} />);

    fireEvent.click(await screen.findByRole("button", { name: "Continue with Google" }));

    expect(mockSupabase.auth.signInWithOAuth).toHaveBeenCalledWith({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/app` },
    });
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Google sign-in couldn't start. Try again or use your email instead.",
    );
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Continue with Google" })).toBeEnabled(),
    );
  });
});
