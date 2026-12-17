"use client";
import { usePathname } from "next/navigation";
import dynamic from "next/dynamic";
import { ToastProvider } from "./toast";
const WorkspaceShell = dynamic(() => import("./workspace-shell").then((module) => module.WorkspaceShell));
export function AppFrame({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const workspacePaths = ["/dashboard", "/contacts", "/conversations", "/campaigns", "/chatbot", "/knowledge", "/leads", "/analytics", "/wallet", "/settings"];
  const isPublic = !workspacePaths.some((item) => path === item || path.startsWith(item + "/"));
  return <ToastProvider>{isPublic ? children : <WorkspaceShell>{children}</WorkspaceShell>}</ToastProvider>;
}
