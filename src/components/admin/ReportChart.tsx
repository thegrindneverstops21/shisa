import { Text, View } from "react-native";
import Svg, { Rect } from "react-native-svg";
import type { ReportDay } from "@/features/admin/reportingService";
import { formatCents } from "@/lib/format";
import { useTheme } from "@/theme/ThemeProvider";

export function ReportChart({ days }: { days: ReportDay[] }) {
  const { mode, theme } = useTheme();
  const colors = theme.colors[mode];
  const maximum = Math.max(1, ...days.map((day) => day.revenue_cents));
  const width = 600;
  const height = 160;
  const step = width / Math.max(days.length, 1);
  return <View style={{ backgroundColor: colors.surface, borderRadius: theme.radius.lg, padding: theme.spacing.lg, gap: theme.spacing.sm }}>
    <Text style={{ color: colors.text, fontFamily: theme.typography.heading }}>Daily revenue</Text>
    <Svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" accessibilityLabel="Daily paid revenue chart">
      {days.map((day, index) => {
        const barHeight = day.revenue_cents / maximum * height;
        return <Rect key={day.report_date} x={index * step + step * 0.15} y={height - barHeight} width={step * 0.7} height={barHeight} fill={colors.primary} />;
      })}
    </Svg>
    <Text style={{ color: colors.textMuted }}>{days.length ? `${days[0].report_date} – ${days[days.length - 1].report_date} · Peak ${formatCents(maximum === 1 ? 0 : maximum)}` : "No report days in this range."}</Text>
  </View>;
}
