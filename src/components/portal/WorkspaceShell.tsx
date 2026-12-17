import { Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  LogOut,
  Menu,
  X,
  type LucideIcon,
} from "lucide-react";
import { useState, type ReactNode } from "react";

export type WorkspaceNavItem = {
  id: string;
  label: string;
  icon: LucideIcon;
  section?: string;
};

export function WorkspaceShell({
  title,
  name,
  email,
  nav,
  active,
  onNavigate,
  onSignOut,
  switchTo,
  children,
}: {
  title: string;
  name: string;
  email: string;
  nav: WorkspaceNavItem[];
  active: string;
  onNavigate: (id: string) => void;
  onSignOut: () => void;
  switchTo?: { label: string; href: "/app" | "/admin" } | undefined;
  children: ReactNode;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const navigation = (
    <nav aria-label={`${title} navigation`} className="grid gap-1">
      {nav.map(({ id, label, icon: Icon, section }, index) => (
        <div key={id} className={section && nav[index - 1]?.section !== section ? "mt-3" : ""}>
          {section && nav[index - 1]?.section !== section && !collapsed && (
            <p className="mb-1 px-3 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              {section}
            </p>
          )}
          <button
            type="button"
            title={collapsed ? label : undefined}
            aria-current={active === id ? "page" : undefined}
            onClick={() => {
              onNavigate(id);
              setMobileOpen(false);
            }}
            className={`flex min-h-10 w-full items-center gap-3 rounded-md px-3 text-left text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
              active === id
                ? "bg-secondary text-foreground"
                : "text-muted-foreground hover:bg-secondary/70 hover:text-foreground"
            } ${collapsed ? "justify-center px-2" : ""}`}
          >
            <Icon className="h-4 w-4 shrink-0" aria-hidden />
            {!collapsed && <span>{label}</span>}
          </button>
        </div>
      ))}
    </nav>
  );

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center justify-between border-b border-border px-4">
        <Link to="/" className="flex min-w-0 items-center gap-3" aria-label="Haider Mohsin home">
          <img
            src="/graphics/brand/favicon.svg"
            alt=""
            className="h-8 w-8 shrink-0"
            width="32"
            height="32"
          />
          {!collapsed && (
            <span className="truncate text-sm font-semibold tracking-tight">Haider Mohsin</span>
          )}
        </Link>
        <button
          type="button"
          className="hidden h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground md:flex"
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          onClick={() => setCollapsed((value) => !value)}
        >
          {collapsed ? (
            <ChevronRight className="h-4 w-4" aria-hidden />
          ) : (
            <ChevronLeft className="h-4 w-4" aria-hidden />
          )}
        </button>
      </div>
      <div className={`flex-1 overflow-y-auto p-3 ${collapsed ? "px-2" : ""}`}>{navigation}</div>
      <div className="border-t border-border p-3">
        {!collapsed && (
          <div className="mb-3 min-w-0 px-2">
            <p className="truncate text-sm font-semibold">{name || "Your workspace"}</p>
            <p className="truncate text-xs text-muted-foreground">{email}</p>
          </div>
        )}
        {switchTo && (
          <Link
            to={switchTo.href}
            title={collapsed ? switchTo.label : undefined}
            className={`mb-1 flex min-h-10 items-center gap-3 rounded-md px-3 text-sm text-muted-foreground hover:bg-secondary hover:text-foreground ${
              collapsed ? "justify-center px-2" : ""
            }`}
          >
            <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden />
            {!collapsed && <span>{switchTo.label}</span>}
          </Link>
        )}
        <Link
          to="/"
          title={collapsed ? "Back to site" : undefined}
          className={`flex min-h-10 items-center gap-3 rounded-md px-3 text-sm text-muted-foreground hover:bg-secondary hover:text-foreground ${
            collapsed ? "justify-center px-2" : ""
          }`}
        >
          <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden />
          {!collapsed && <span>Back to site</span>}
        </Link>
        <button
          type="button"
          title={collapsed ? "Sign out" : undefined}
          onClick={onSignOut}
          className={`mt-1 flex min-h-10 w-full items-center gap-3 rounded-md px-3 text-left text-sm text-muted-foreground hover:bg-secondary hover:text-foreground ${
            collapsed ? "justify-center px-2" : ""
          }`}
        >
          <LogOut className="h-4 w-4 shrink-0" aria-hidden />
          {!collapsed && <span>Sign out</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex h-[100dvh] min-h-[28rem] overflow-hidden bg-background text-foreground">
      <aside
        className={`hidden shrink-0 border-r border-border bg-card/40 transition-[width] duration-200 md:block ${
          collapsed ? "w-[4.25rem]" : "w-60"
        }`}
      >
        {sidebar}
      </aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <button
            type="button"
            aria-label="Close navigation"
            className="absolute inset-0 bg-black/40"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 h-full w-[min(18rem,85vw)] border-r border-border bg-background">
            <button
              type="button"
              className="absolute right-3 top-4 z-20 flex h-8 w-8 items-center justify-center rounded-md hover:bg-secondary"
              aria-label="Close navigation"
              onClick={() => setMobileOpen(false)}
            >
              <X className="h-4 w-4" aria-hidden />
            </button>
            {sidebar}
          </aside>
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center gap-3 border-b border-border px-4 md:hidden">
          <button
            type="button"
            className="flex h-9 w-9 items-center justify-center rounded-md hover:bg-secondary"
            aria-label="Open navigation"
            onClick={() => setMobileOpen(true)}
          >
            <Menu className="h-5 w-5" aria-hidden />
          </button>
          <h1 className="truncate text-sm font-semibold">{title}</h1>
        </header>
        <div className="min-h-0 flex-1 overflow-hidden">{children}</div>
      </div>
    </div>
  );
}
