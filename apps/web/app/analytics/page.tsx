"use client";

import {
  DailyChart,
  MetricCards,
  RecentActivity,
  useWorkspaceData,
  type Summary,
} from "../components/metrics";

export default function AnalyticsPage() {
  const { data, warning } = useWorkspaceData<Summary>("/dashboard/summary");
  return (
    <>
      <header className="page-heading">
        <div>
          <p className="eyebrow">Performance</p>
          <h1>Analytics</h1>
          <p>All-time workspace totals and a seven-day view of campaign activity.</p>
        </div>
      </header>
      {warning}
      {(data || !warning) && (
        <div className="stack metrics-workspace">
          <MetricCards data={data} full />
          <div className="metrics-layout metrics-analytics">
            <DailyChart data={data} />
            <RecentActivity data={data} stale={Boolean(warning)} />
          </div>
        </div>
      )}
    </>
  );
}
