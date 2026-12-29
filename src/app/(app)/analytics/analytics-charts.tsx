"use client";

import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function AnalyticsCharts({
  activityByType,
  categoryDistribution,
}: {
  activityByType: Array<{ name: string; minutes: number }>;
  categoryDistribution: Array<{ name: string; goals: number }>;
}) {
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>Activity Minutes by Type</CardTitle>
          <CardDescription>Derived strictly from completed activity records</CardDescription>
        </CardHeader>
        <CardContent className="h-64">
          {activityByType.length === 0 ? (
            <div className="flex h-full items-center justify-center text-xs text-slate-500">
              No completed activity records yet.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={activityByType}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} />
                <YAxis stroke="#94a3b8" fontSize={11} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#0c121b",
                    borderColor: "#1e293b",
                    color: "#e8eef5",
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="minutes" fill="#10b981" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Goals by Life Category</CardTitle>
          <CardDescription>Distribution across your editable life dimensions</CardDescription>
        </CardHeader>
        <CardContent className="h-64">
          {categoryDistribution.length === 0 ? (
            <div className="flex h-full items-center justify-center text-xs text-slate-500">
              No categorised goals yet.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categoryDistribution}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} />
                <YAxis allowDecimals={false} stroke="#94a3b8" fontSize={11} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#0c121b",
                    borderColor: "#1e293b",
                    color: "#e8eef5",
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="goals" fill="#14b8a6" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
