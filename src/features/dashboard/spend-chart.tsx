"use client";

import Link from "next/link";
import { Bar, BarChart, CartesianGrid, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatINR } from "@/lib/format";

export type ProjectSpend = { id: string; name: string; spent: number };

/** Horizontal bars: one per project, longest first. Single series, so no legend. */
export function SpendByProjectChart({ data, month }: { data: ProjectSpend[]; month: { from: string; to: string } }) {
  const height = Math.max(120, data.length * 40 + 40);
  return (
    <div>
      <div style={{ height }} aria-hidden>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} layout="vertical" margin={{ top: 4, right: 96, bottom: 4, left: 0 }} barCategoryGap={8}>
            <CartesianGrid horizontal={false} stroke="#E6DED1" strokeWidth={1} />
            <XAxis
              type="number"
              tick={{ fill: "#6B6258", fontSize: 12 }}
              tickFormatter={(v: number) => (v >= 100000 ? `₹${Math.round(v / 1000)}K` : formatINR(v))}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              type="category"
              dataKey="name"
              width={120}
              tick={{ fill: "#1F1B16", fontSize: 13 }}
              tickFormatter={(v: string) => (v.length > 16 ? `${v.slice(0, 15)}…` : v)}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              cursor={{ fill: "#EFE7DA" }}
              formatter={(value) => [formatINR(Number(value)), "Spent"]}
              contentStyle={{ borderRadius: 12, border: "1px solid #E6DED1", background: "#FFFDF8" }}
              labelStyle={{ color: "#1F1B16", fontWeight: 600 }}
            />
            <Bar dataKey="spent" fill="#B5552B" barSize={20} radius={[0, 4, 4, 0]} isAnimationActive={false}>
              <LabelList
                dataKey="spent"
                position="right"
                formatter={(v) => formatINR(Number(v))}
                style={{ fill: "#1F1B16", fontSize: 12, fontVariantNumeric: "tabular-nums" }}
              />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      {/* The same numbers as a list, for screen readers and quick tapping */}
      <details className="mt-2 text-sm">
        <summary className="min-h-9 cursor-pointer text-muted-foreground">Show as list</summary>
        <ul className="mt-1 grid gap-1">
          {data.map((d) => (
            <li key={d.id}>
              <Link
                className="flex justify-between gap-4 rounded px-2 py-1 hover:bg-muted"
                href={d.id === "none" ? `/money?project=none&from=${month.from}&to=${month.to}` : `/money?project=${d.id}&from=${month.from}&to=${month.to}`}
              >
                <span>{d.name}</span>
                <span className="tabular">{formatINR(d.spent)}</span>
              </Link>
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
}
