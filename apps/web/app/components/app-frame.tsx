"use client";
import { usePathname } from "next/navigation";
import dynamic from "next/dynamic";
import { ToastProvider } from "./toast";
import { LivingEffects } from "./living-effects";
const WorkspaceShell = dynamic(() => import("./workspace-shell").then((module) => module.WorkspaceShell));
export function AppFrame({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const isPublic = ["/", "/login", "/signup"].includes(path);
  return <ToastProvider><LivingEffects />{isPublic ? children : <WorkspaceShell>{children}</WorkspaceShell>}</ToastProvider>;
}
