"use client";

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatInr } from "@/lib/utils";

type Daily = { date: string; label: string; revenue: number; bookings: number };
type ServiceRow = { name: string; count: number; revenue: number };
type HourRow = { hour: string; bookings: number };

const tooltipStyle = {
  borderRadius: 12,
  border: "1px solid rgba(25,21,16,0.12)",
  fontSize: 11,
  background: "#FBF8F1",
  boxShadow: "0 12px 30px -12px rgba(25,21,16,0.3)",
};

export function RevenueChart({ data }: { data: Daily[] }) {
  return (
    <div className="h-[260px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
          <defs>
            <linearGradient id="revenueFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#D9552F" stopOpacity={0.28} />
              <stop offset="100%" stopColor="#D9552F" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(25,21,16,0.08)" vertical={false} />
          <XAxis dataKey="label" tick={{ fontSize: 10, fill: "#7a7368" }} tickLine={false} axisLine={false} interval="preserveStartEnd" />
          <YAxis tick={{ fontSize: 10, fill: "#7a7368" }} tickLine={false} axisLine={false} width={56} tickFormatter={(value) => `₹${value >= 1000 ? `${Math.round(value / 1000)}k` : value}`} />
          <Tooltip
            contentStyle={tooltipStyle}
            formatter={(value: number, name: string) => [name === "revenue" ? formatInr(value) : value, name === "revenue" ? "Revenue" : "Bookings"]}
            labelStyle={{ fontWeight: 600, color: "#191510" }}
          />
          <Area type="monotone" dataKey="revenue" stroke="#D9552F" strokeWidth={2} fill="url(#revenueFill)" />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function BookingsChart({ data }: { data: Daily[] }) {
  return (
    <div className="h-[220px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(25,21,16,0.08)" vertical={false} />
          <XAxis dataKey="label" tick={{ fontSize: 10, fill: "#7a7368" }} tickLine={false} axisLine={false} interval="preserveStartEnd" />
          <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: "#7a7368" }} tickLine={false} axisLine={false} width={36} />
          <Tooltip contentStyle={tooltipStyle} formatter={(value: number) => [value, "Bookings"]} labelStyle={{ fontWeight: 600, color: "#191510" }} />
          <Bar dataKey="bookings" fill="#0C6B5D" radius={[4, 4, 0, 0]} maxBarSize={18} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function PeakHoursChart({ data }: { data: HourRow[] }) {
  return (
    <div className="h-[220px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(25,21,16,0.08)" vertical={false} />
          <XAxis dataKey="hour" tick={{ fontSize: 10, fill: "#7a7368" }} tickLine={false} axisLine={false} />
          <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: "#7a7368" }} tickLine={false} axisLine={false} width={36} />
          <Tooltip contentStyle={tooltipStyle} formatter={(value: number) => [value, "Bookings"]} labelFormatter={(label) => `${label}`} labelStyle={{ fontWeight: 600, color: "#191510" }} />
          <Bar dataKey="bookings" radius={[4, 4, 0, 0]} maxBarSize={20}>
            {data.map((entry) => (
              <Cell key={entry.hour} fill={entry.bookings >= 4 ? "#D9552F" : "#B9A88F"} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function ServiceMix({ data }: { data: ServiceRow[] }) {
  const max = Math.max(1, ...data.map((row) => row.count));
  return (
    <ul className="space-y-3">
      {data.length === 0 && <li className="text-xs text-muted-foreground">No services booked yet.</li>}
      {data.map((row) => (
        <li key={row.name}>
          <div className="flex items-baseline justify-between gap-2 text-xs">
            <span className="truncate font-medium">{row.name}</span>
            <span className="shrink-0 text-[10px] text-muted-foreground">{row.count} bookings · {formatInr(row.revenue)}</span>
          </div>
          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-secondary">
            <div className="h-full rounded-full bg-clay" style={{ width: `${(row.count / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
