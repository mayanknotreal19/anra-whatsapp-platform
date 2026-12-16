"use client";
import { createContext, useCallback, useContext, useEffect, useState, useRef } from "react";
import { Icon } from "./ui-icon";

type Notice = { message: string; kind: "success" | "error"; id: number };
const ToastContext = createContext<(message: string, kind?: Notice["kind"]) => void>(() => {});
export function useToast() {
  return useContext(ToastContext);
}
export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [notice, setNotice] = useState<Notice | null>(null);
  const id = useRef(0);
  const toast = useCallback((message: string, kind: Notice["kind"] = "success") => {
    setNotice({ message, kind, id: ++id.current });
  }, []);
  useEffect(() => {
    if (!notice) return;
    const handle = setTimeout(() => setNotice(null), notice.kind === "success" ? 3800 : 6500);
    return () => clearTimeout(handle);
  }, [notice]);
  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div className="toast-region" aria-live="polite" aria-atomic="true">
        {notice && (
          <div className={"toast " + notice.kind} key={notice.id}>
            <Icon name={notice.kind === "success" ? "check" : "alert"} />
            <span>{notice.message}</span>
            <button aria-label="Dismiss notification" onClick={() => setNotice(null)}>
              <Icon name="close" size={16} />
            </button>
          </div>
        )}
      </div>
    </ToastContext.Provider>
  );
}
