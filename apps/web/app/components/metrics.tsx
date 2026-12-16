"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { apiFetch } from "../lib/api";
import { CountUp } from "./count-up";
import { Icon, type IconName } from "./ui-icon";

type RecentEvent = {
  id: string;
  createdAt: string;
  type: "campaign" | "reply" | "referral";
  detail?: string | null;
};
type Day = { day: string; messages: number; delivered: number; read: number; failed: number };
export type Summary = {
  sent: number;
  delivered: number;
  read: number;
  failed: number;
  aiReplies: number;
  handoffs: number;
  leads: number;
  walletBalanceMinorUnits: number;
  daily?: Day[];
  activity?: RecentEvent[];
};

export function useWorkspaceData<T>(path: string) {
  const [data, setData] = useState<T>();
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let active = true;
    let pending = false;
    async function refresh() {
      if (pending || document.hidden) return;
      pending = true;
      try {
        const result = await apiFetch<T>(path);
        if (active) {
          setData(result);
          setError("");
        }
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : "Unable to refresh workspace data.");
      } finally {
        pending = false;
      }
    }
    void refresh();
    const interval = window.setInterval(refresh, 45000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      active = false;
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [path, version]);

  const warning = error && (
    <div className="metrics-warning error" role="alert">
      <span>{error}</span>
      <button type="button" className="btn secondary" onClick={() => setVersion((v) => v + 1)}>
        Retry
      </button>
    </div>
  );
  return { data, warning, reload: () => setVersion((v) => v + 1) };
}

type Metric = {
  key: Exclude<keyof Summary, "daily" | "activity">;
  label: string;
  icon: IconName;
  color: string;
};
const mainMetrics: Metric[] = [
  { key: "sent", label: "Messages sent", icon: "send", color: "mint" },
  { key: "aiReplies", label: "AI replies", icon: "sparkles", color: "violet" },
  { key: "leads", label: "Leads", icon: "target", color: "gold" },
  { key: "walletBalanceMinorUnits", label: "Wallet balance", icon: "wallet", color: "blue" },
];
const campaignMetrics: Metric[] = [
  mainMetrics[0],
  { key: "delivered", label: "Delivered", icon: "checkCheck", color: "blue" },
  { key: "read", label: "Read", icon: "message", color: "violet" },
  { key: "failed", label: "Failed", icon: "alert", color: "coral" },
  mainMetrics[1],
  { key: "handoffs", label: "Open handoffs", icon: "bell", color: "mint" },
  ...mainMetrics.slice(2),
];

export function MetricCards({ data, full = false }: { data?: Summary; full?: boolean }) {
  return (
    <section className="metric-cards" aria-label="Workspace totals" aria-busy={!data}>
      {(full ? campaignMetrics : mainMetrics).map(({ key, label, icon, color }) => (
        <article key={key} className="panel metric-tile">
          <span className={`metric-symbol metric-${color}`}>
            <Icon name={icon} size={20} />
          </span>
          <h2>{label}</h2>
          {data ? (
            <strong>
              {key === "walletBalanceMinorUnits" ? (
                <>
                  ₹<CountUp value={data[key] / 100} decimals={2} />
                </>
              ) : (
                <CountUp value={data[key]} />
              )}
            </strong>
          ) : (
            <span className="skeleton metric-number-placeholder" />
          )}
        </article>
      ))}
    </section>
  );
}

const series = {
  messages: "Messages",
  delivered: "Delivered",
  read: "Read",
  failed: "Failed",
};
type SeriesKey = keyof typeof series;
const seriesKeys = Object.keys(series) as SeriesKey[];
const number = new Intl.NumberFormat("en-IN");
const shortNumber = new Intl.NumberFormat("en-IN", { notation: "compact", maximumFractionDigits: 1 });
const weekday = new Intl.DateTimeFormat("en-IN", { weekday: "short", timeZone: "UTC" });
const shortDate = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });

export function DailyChart({ data, showTotals = false }: { data?: Summary; showTotals?: boolean }) {
  const [metric, setMetric] = useState<SeriesKey>("messages");
  const [hovered, setHovered] = useState<number | null>(null);
  const days = data?.daily ?? [];
  const totals = seriesKeys.map((key) => days.reduce((sum, d) => sum + d[key], 0));
  const step = Math.max(1, Math.ceil(Math.max(...days.map((d) => d[metric])) / 4));
  const points = days.map((day, i) => ({
    x: (100 * i) / Math.max(1, days.length - 1),
    y: 100 - (day[metric] * 25) / step,
  }));
  const line = points
    .map(({ x, y }, i) => {
      if (!i) return `M ${x} ${y}`;
      const prev = points[i - 1];
      const mid = (prev.x + x) / 2;
      return `C ${mid} ${prev.y} ${mid} ${y} ${x} ${y}`;
    })
    .join(" ");

  return (
    <section className={`panel daily-chart series-${metric}`} aria-label="Message activity">
      <div className="metrics-title">
        <h2>Message activity</h2>
        <span className="metrics-range">
          <Icon name="clock" size={14} /> Last 7 days
        </span>
      </div>
      {!data ? (
        <div className="skeleton metrics-placeholder" />
      ) : days.length === 0 ? (
        <p className="metrics-empty">Daily activity is unavailable. Workspace totals are shown above.</p>
      ) : (
        <>
          <div className="metrics-series" role="group" aria-label="Choose a chart series">
            {seriesKeys.map((key, index) => (
              <button
                type="button"
                key={key}
                aria-pressed={metric === key}
                className={`series-${key}`}
                onClick={() => setMetric(key)}
              >
                <span aria-hidden="true" />
                {series[key]} <b>{number.format(totals[index])}</b>
              </button>
            ))}
          </div>
          <div className="metrics-plot">
            {[4, 3, 2, 1, 0].map((tick) => (
              <div
                aria-hidden="true"
                className="metrics-gridline"
                key={tick}
                style={{ top: `${100 - tick * 25}%` }}
              >
                <span>{shortNumber.format(tick * step)}</span>
              </div>
            ))}
            <svg key={metric} viewBox="0 0 100 100" aria-hidden="true" preserveAspectRatio="none">
              <defs>
                <linearGradient id="campaign-fill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="currentColor" stopOpacity=".24" />
                  <stop offset="100%" stopColor="currentColor" stopOpacity=".015" />
                </linearGradient>
              </defs>
              <path d={`${line} L100 100 H0 Z`} fill="url(#campaign-fill)" />
              <path
                d={line}
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
              />
            </svg>
            {days.map((day, i) => {
              const date = new Date(day.day);
              const description = `${shortDate.format(date)}, ${series[metric]} ${number.format(day[metric])}`;
              return (
                <button
                  type="button"
                  key={metric + day.day}
                  aria-label={description}
                  className={`metrics-point${hovered === i ? " is-active" : ""}`}
                  style={{ left: `${points[i].x}%` }}
                  onPointerEnter={() => setHovered(i)}
                  onPointerLeave={() => setHovered(null)}
                  onClick={() => setHovered(i)}
                  onFocus={() => setHovered(i)}
                  onBlur={() => setHovered(null)}
                  onKeyDown={(event) => {
                    if (event.key === "Escape") setHovered(null);
                  }}
                >
                  <span className="metrics-track" aria-hidden="true">
                    <span className="metrics-dot" style={{ top: `${points[i].y}%` }} />
                  </span>
                  <span className="metrics-day">{weekday.format(date)}</span>
                  {hovered === i && (
                    <span className="metrics-tip" aria-hidden="true">
                      {shortDate.format(date)} · {number.format(day[metric])}
                    </span>
                  )}
                </button>
              );
            })}
            {totals[0] === 0 && (
              <div className="metrics-no-data">
                <span>No messages this week</span>
                <Link href="/campaigns">
                  Create campaign <Icon name="arrowRight" size={14} />
                </Link>
              </div>
            )}
          </div>
          <p className="metrics-note">Current delivery status by message creation date (IST).</p>
        </>
      )}
      {showTotals && data && (
        <div className="metrics-totals">
          <span>All time</span>
          <span>
            <b>{number.format(data.delivered)}</b> delivered
          </span>
          <span>
            <b>{number.format(data.read)}</b> read
          </span>
          <span>
            <b>{number.format(data.failed)}</b> failed
          </span>
        </div>
      )}
    </section>
  );
}

const eventLabels = {
  campaign: { label: "Campaign created", icon: "megaphone", color: "mint", href: "/campaigns" },
  reply: { label: "AI reply generated", icon: "sparkles", color: "violet", href: "/chatbot" },
  referral: { label: "New ad lead", icon: "target", color: "gold", href: "/leads" },
} as const;
const eventDate = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  hour: "numeric",
  minute: "2-digit",
});
export function RecentActivity({ data, stale }: { data?: Summary; stale: boolean }) {
  return (
    <section className="panel metric-events">
      <div className="metrics-title">
        <h2>Recent activity</h2>
        {data && !stale && (
          <span className="metrics-live" title="Refreshes every 45 seconds">
            <i />
            Live
          </span>
        )}
      </div>
      {!data ? (
        <div className="skeleton metrics-placeholder" />
      ) : data.activity?.length ? (
        <ul className="metrics-list">
          {data.activity.map((item) => {
            const event = eventLabels[item.type];
            return (
              <li key={item.id}>
                <Link href={event.href}>
                  <span className={`metric-symbol metric-${event.color}`}>
                    <Icon name={event.icon} size={17} />
                  </span>
                  <span>
                    <b>{event.label}</b>
                    {item.detail && <small>{item.detail}</small>}
                  </span>
                  <time dateTime={item.createdAt}>{eventDate.format(new Date(item.createdAt))}</time>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="metrics-empty">
          <span className="metric-symbol metric-mint">
            <Icon name="activity" size={20} />
          </span>
          <p>Campaigns, AI replies and new ad leads will appear here.</p>
        </div>
      )}
    </section>
  );
}
