import { useEffect, useState, type ReactNode } from "react";
import { OrderCenteredAdminPortal } from "@/components/portal/OrderCenteredAdminPortal";
import { getSupabase } from "@/lib/supabase";

export function AdminArea({
  children,
  email,
  name,
  content,
}: {
  children: ReactNode;
  email: string;
  name: string;
  content: { catalog: ReactNode; packages: ReactNode; quick: ReactNode; artwork: ReactNode };
}) {
  const sb = getSupabase()!;
  const [admin, setAdmin] = useState<boolean | null>(null);
  const [accessError, setAccessError] = useState("");

  useEffect(() => {
    let active = true;
    void sb.rpc("is_admin").then(
      ({ data, error }) => {
        if (!active) return;
        if (error) setAccessError(error.message);
        else setAdmin(data === true);
      },
      (error: unknown) => {
        if (active) setAccessError(error instanceof Error ? error.message : "Access check failed.");
      },
    );
    return () => {
      active = false;
    };
  }, [sb]);

  if (admin === null && !accessError) return <p className="p-8">Checking access…</p>;
  if (accessError) {
    return (
      <div className="mx-auto max-w-md px-4 py-16">
        <p className="text-sm text-destructive">Admin access couldn't be checked: {accessError}</p>
      </div>
    );
  }
  if (!admin) {
    return (
      <div className="mx-auto max-w-md px-4 py-16">
        <p>This account isn't an admin.</p>
        <button
          type="button"
          className="mt-4 h-10 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground"
          onClick={() => void sb.auth.signOut()}
        >
          Sign out
        </button>
      </div>
    );
  }

  return (
    <OrderCenteredAdminPortal email={email} name={name} content={content}>
      {children}
    </OrderCenteredAdminPortal>
  );
}
