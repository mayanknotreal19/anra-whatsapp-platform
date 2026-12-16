"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { apiFetch } from "../lib/api";
import { Brand } from "./brand";
import { Icon, type IconName } from "./ui-icon";
import { useToast } from "./toast";

const navigation: [string, string, IconName][] = [
  ["/dashboard", "Dashboard", "dashboard"],
  ["/contacts", "Contacts", "users"],
  ["/conversations", "Inbox", "message"],
  ["/campaigns", "Campaigns", "megaphone"],
  ["/chatbot", "Chatbot", "bot"],
  ["/knowledge", "Knowledge", "book"],
  ["/leads", "Leads", "target"],
  ["/analytics", "Analytics", "chart"],
  ["/wallet", "Wallet", "wallet"],
  ["/settings", "Settings", "settings"],
];
type User = { name: string; email: string; workspaceName: string; role: string };

export function WorkspaceShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const toast = useToast();
  const [user, setUser] = useState<User | null>(null);
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const side = useRef<HTMLElement>(null);
  const index = navigation.findIndex(([href]) => path === href || path.startsWith(href + "/"));
  useEffect(() => {
    if (!localStorage.getItem("anra_access_token")) {
      router.replace("/login");
      return;
    }
    let active = true;
    apiFetch<{ user: User }>("/auth/me")
      .then((data) => {
        if (active) setUser(data.user);
      })
      .catch(() => {
        if (active) {
          toast("Please sign in again to access your workspace.", "error");
          router.replace("/login");
        }
      });
    return () => {
      active = false;
    };
  }, [router, toast]);
  useEffect(() => {
    if (!open) return;
    const menu = side.current;
    const media = matchMedia("(min-width: 901px)");
    const close = () => setOpen(false);
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        close();
        trigger.current?.focus();
      }
      if (event.key !== "Tab" || !menu) return;
      const nodes = Array.from(menu.querySelectorAll<HTMLElement>("a,button"));
      const first = nodes[0],
        last = nodes[nodes.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    menu?.querySelector("button")?.focus();
    document.addEventListener("keydown", handleKey);
    media.addEventListener("change", close);
    return () => {
      document.removeEventListener("keydown", handleKey);
      media.removeEventListener("change", close);
    };
  }, [open]);
  const logout = () => {
    localStorage.removeItem("anra_access_token");
    apiFetch<null>("/auth/logout", { method: "POST" })
      .catch(() => null)
      .finally(() => router.push("/"));
  };
  if (!user)
    return (
      <main className="workspace-loading">
        <Brand />
        <p role="status">Loading workspace…</p>
      </main>
    );
  const initials = user.name
    .trim()
    .split(/\s+/)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  return (
    <div className="app-shell">
      <a className="skip" href="#content">
        Skip to content
      </a>
      {open && <div className="sidebar-overlay" onClick={() => setOpen(false)} aria-hidden="true" />}
      <aside
        id="workspace-nav"
        className={"sidebar" + (open ? " open" : "")}
        ref={side}
        aria-label="Workspace sidebar"
      >
        <div className="sidebar-head">
          <Link href="/dashboard" onClick={() => setOpen(false)}>
            <Brand />
          </Link>
          <button
            className="menu-toggle"
            aria-label="Close menu"
            onClick={() => {
              setOpen(false);
              trigger.current?.focus();
            }}
          >
            <Icon name="close" />
          </button>
        </div>
        <div className="workspace-id">
          <Icon name="building" />
          <div>
            <small>Workspace</small>
            <strong title={user.workspaceName}>{user.workspaceName}</strong>
          </div>
        </div>
        <nav aria-label="Workspace navigation">
          {index >= 0 && (
            <div
              className="nav-marker"
              style={{ transform: "translateY(calc(" + index + " * (var(--item-height) + var(--space-1))))" }}
            />
          )}
          {navigation.map(([href, label, icon], i) => (
            <Link
              key={href}
              href={href}
              onClick={() => setOpen(false)}
              aria-current={i === index ? "page" : undefined}
            >
              <Icon name={icon} size={19} />
              {label}
            </Link>
          ))}
        </nav>
        <div className="sidebar-user">
          <span className="user-initials">{initials}</span>
          <div>
            <strong>{user.name}</strong>
            <small title={user.email}>{user.email}</small>
          </div>
          <button aria-label="Sign out" title="Sign out" onClick={logout}>
            <Icon name="logout" size={19} />
          </button>
        </div>
      </aside>
      <div className="app-body">
        <header className="workspace-topbar">
          <button
            className="menu-toggle"
            ref={trigger}
            aria-label="Open menu"
            aria-expanded={open}
            aria-controls="workspace-nav"
            onClick={() => setOpen(true)}
          >
            <Icon name="menu" />
          </button>
          <span className="crumb">{user.workspaceName}</span>
          <span aria-hidden="true" className="crumb-slash">
            /
          </span>
          <strong>{navigation[index]?.[1] ?? "Workspace"}</strong>
          <div className="user-profile">
            <span>{user.name}</span>
            <span className="user-initials">{initials}</span>
          </div>
        </header>
        <main id="content" className="workspace-content page-in" key={path}>
          {children}
        </main>
      </div>
    </div>
  );
}
