import { z } from "zod";
import { supabase } from "@/lib/supabase";

const reportSchema = z.array(z.object({
  report_date: z.string(),
  revenue_cents: z.number().int().nonnegative(),
  completed_order_count: z.number().int().nonnegative(),
  order_count: z.number().int().nonnegative(),
}));

export type ReportDay = z.infer<typeof reportSchema>[number];
export type ReportRange = { from: string; to: string };
export type ReportPeriod = "today" | "week" | "month" | "custom";

const dayMs = 24 * 60 * 60 * 1000;
const sastOffsetMs = 2 * 60 * 60 * 1000;
const periodDays = { today: 1, week: 7, month: 30 };

export function reportRange(period: Exclude<ReportPeriod, "custom">, now = new Date()): ReportRange {
  const today = new Date(now.getTime() + sastOffsetMs).toISOString().slice(0, 10);
  const start = new Date(`${today}T00:00:00+02:00`).getTime();
  return { from: new Date(start - (periodDays[period] - 1) * dayMs).toISOString(), to: new Date(start + dayMs).toISOString() };
}

export function customReportRange(from: string, through: string): ReportRange | null {
  const dates = z.iso.date().array().length(2).safeParse([from, through]);
  if (!dates.success || from > through) return null;
  const start = new Date(`${from}T00:00:00+02:00`).getTime();
  const end = new Date(`${through}T00:00:00+02:00`).getTime() + dayMs;
  if (!Number.isFinite(start) || !Number.isFinite(end)) return null;
  return { from: new Date(start).toISOString(), to: new Date(end).toISOString() };
}

export async function getAdminReport(range: ReportRange) {
  const { data, error } = await supabase.rpc("admin_analytics", { p_from: range.from, p_to: range.to });
  if (error) throw new Error("Could not load the sales report.");
  return reportSchema.parse(data || []);
}

export function reportTotals(days: ReportDay[]) {
  return days.reduce((total, day) => ({
    revenue: total.revenue + day.revenue_cents,
    completed: total.completed + day.completed_order_count,
    orders: total.orders + day.order_count,
  }), { revenue: 0, completed: 0, orders: 0 });
}

const salesSchema = z.array(z.object({
  order_items: z.array(z.object({ menu_item_id: z.string().nullable(), item_name_snapshot: z.string(), quantity: z.number().int().positive() })).nullable(),
}));

export async function getBestSellers(range: ReportRange) {
  const { data, error } = await supabase.from("orders")
    .select("order_items(menu_item_id,item_name_snapshot,quantity)")
    .eq("payment_status", "paid").eq("status", "completed")
    .gte("placed_at", range.from).lt("placed_at", range.to);
  if (error) throw new Error("Could not load best sellers.");
  const counts = new Map<string, { name: string; quantity: number }>();
  salesSchema.parse(data || []).forEach((order) => countItems(order.order_items || [], counts));
  return [...counts.values()].sort((a, b) => b.quantity - a.quantity).slice(0, 5);
}

function countItems(items: NonNullable<z.infer<typeof salesSchema>[number]["order_items"]>, counts: Map<string, { name: string; quantity: number }>) {
  items.forEach((item) => {
    const key = item.menu_item_id || item.item_name_snapshot;
    const current = counts.get(key);
    counts.set(key, { name: item.item_name_snapshot, quantity: (current?.quantity || 0) + item.quantity });
  });
}
