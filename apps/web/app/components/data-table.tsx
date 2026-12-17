"use client";

import { useEffect, useState, type ReactNode } from "react";
import { apiFetch } from "../lib/api";
import { Icon } from "./ui-icon";
import { useToast } from "./toast";

export function useTableData<T>(path: string, delay = 0) {
  const toast = useToast();
  const [data, setData] = useState<T>();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      setLoading(true);
      setError("");
      apiFetch<T>(path)
        .then((result) => {
          if (active) setData(result);
        })
        .catch((cause) => {
          if (!active) return;
          const message = cause instanceof Error ? cause.message : "Unable to load this list.";
          setError(message);
          toast(message, "error");
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, delay);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [path, version, delay, toast]);

  return { data, loading, error, reload: () => setVersion((n) => n + 1) };
}

type ListProps = {
  title: string;
  columns: string[];
  count?: number;
  controls?: ReactNode;
  state: { loading: boolean; error: string; reload: () => void };
  empty: ReactNode;
  children: ReactNode;
};

export function DataTable({ title, columns, count, controls, state, empty, children }: ListProps) {
  const { loading, error, reload } = state;
  return (
    <section className="panel data-panel" aria-label={title} aria-busy={loading}>
      <div className="data-toolbar">
        <h2>
          {title} {!loading && !error && <span className="data-count">{count}</span>}
        </h2>
        {controls}
      </div>
      {error ? (
        <TableEmpty title="Unable to load data" details={error}>
          <button className="btn secondary" onClick={reload}>
            Try again
          </button>
        </TableEmpty>
      ) : !loading && !count ? (
        empty
      ) : (
        <div className="data-scroll" role="region" aria-label={title + " table"} tabIndex={0}>
          <table
            className="data-table"
            aria-label={title}
            style={
              Object.fromEntries(
                columns.map((heading, i) => [`--col-${i + 1}`, JSON.stringify(heading)]),
              ) as React.CSSProperties
            }
          >
            <thead>
              <tr>
                {columns.map((name) => (
                  <th key={name} scope="col">
                    {name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading
                ? Array.from({ length: 5 }, (_, i) => (
                    <tr key={i} aria-hidden="true">
                      {columns.map((name) => (
                        <td key={name}>
                          <span className="skeleton data-skeleton" />
                        </td>
                      ))}
                    </tr>
                  ))
                : children}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export function TableEmpty({
  title,
  details,
  icon = "activity",
  children,
}: {
  title: string;
  details: string;
  icon?: "activity" | "users" | "search" | "megaphone" | "target" | "wallet";
  children: ReactNode;
}) {
  return (
    <div className="data-empty">
      <span className="data-emblem">
        <Icon name={icon} size={26} />
      </span>
      <h3>{title}</h3>
      <p>{details}</p>
      {children}
    </div>
  );
}

export function ContactLabel({ name, phone }: { name?: string | null; phone: string }) {
  const initials = name
    ?.trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0])
    .join("")
    .toUpperCase();
  return (
    <div className="data-primary">
      <span aria-hidden="true" className="data-emblem">
        {initials || <Icon name="users" size={17} />}
      </span>
      <div>
        <strong>{name || phone}</strong>
        {name && <small>{phone}</small>}
      </div>
    </div>
  );
}

export function DataDialog({
  title,
  id,
  dialog,
  children,
}: {
  title: string;
  id: string;
  dialog: React.RefObject<HTMLDialogElement | null>;
  children: ReactNode;
}) {
  return (
    <dialog ref={dialog} aria-labelledby={id} className="data-dialog">
      <div className="data-dialog-title">
        <h2 id={id}>{title}</h2>
        <button
          type="button"
          className="btn secondary"
          aria-label="Close dialog"
          onClick={() => dialog.current?.close()}
        >
          <Icon name="close" size={18} />
        </button>
      </div>
      {children}
    </dialog>
  );
}
