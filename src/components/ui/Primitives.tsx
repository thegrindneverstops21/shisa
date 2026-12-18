import type { PropsWithChildren } from "react";
import { ActivityIndicator, Pressable, Text, TextInput, View, type TextInputProps } from "react-native";
import { useTheme } from "@/theme/ThemeProvider";

export function AppText({ children, variant = "body" }: PropsWithChildren<{ variant?: "body" | "heading" | "display" | "muted" }>) {
  const { mode, theme } = useTheme();
  const colors = theme.colors[mode];
  const font = variant === "display" ? theme.typography.display : variant === "heading" ? theme.typography.heading : theme.typography.body;
  return <Text style={{ color: variant === "muted" ? colors.textMuted : colors.text, fontFamily: font, fontSize: variant === "display" ? theme.spacing.xl : theme.spacing.lg }}>{children}</Text>;
}

export function Input(props: TextInputProps) {
  const { mode, theme } = useTheme();
  const colors = theme.colors[mode];
  return <TextInput {...props} placeholderTextColor={colors.textMuted} style={[{ color: colors.text, backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: theme.radius.md, padding: theme.spacing.md, fontFamily: theme.typography.body }, props.style]} />;
}

export function Card({ children }: PropsWithChildren) {
  const { mode, theme } = useTheme();
  const colors = theme.colors[mode];
  return <View style={{ backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: theme.radius.lg, padding: theme.spacing.lg, gap: theme.spacing.sm }}>{children}</View>;
}

export function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  const { mode, theme } = useTheme();
  const colors = theme.colors[mode];
  return <Pressable accessibilityRole="button" accessibilityState={{ selected }} onPress={onPress} style={{ backgroundColor: selected ? colors.primary : colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: theme.radius.pill, paddingHorizontal: theme.spacing.lg, paddingVertical: theme.spacing.sm }}>
    <Text style={{ color: selected ? colors.primaryText : colors.text, fontFamily: theme.typography.heading }}>{label}</Text>
  </Pressable>;
}

export function Button({ label, onPress, disabled = false, variant = "primary" }: { label: string; onPress: () => void; disabled?: boolean; variant?: "primary" | "secondary" | "danger" }) {
  const { mode, theme } = useTheme();
  const colors = theme.colors[mode];
  const background = variant === "danger" ? colors.danger : variant === "secondary" ? colors.surface : colors.primary;
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled} onPress={onPress} style={{ alignItems: "center", justifyContent: "center", minHeight: theme.spacing.xxl + theme.spacing.xl, backgroundColor: background, borderRadius: theme.radius.md, paddingHorizontal: theme.spacing.lg, opacity: disabled ? 0.55 : 1 }}>
    <Text style={{ color: variant === "secondary" ? colors.text : colors.primaryText, fontFamily: theme.typography.semibold }}>{label}</Text>
  </Pressable>;
}

export function QuantityControl({ value, onChange, maximum }: { value: number; onChange: (value: number) => void; maximum: number }) {
  const { theme } = useTheme();
  return <View style={{ flexDirection: "row", alignItems: "center", gap: theme.spacing.md }}>
    <Button label="−" variant="secondary" disabled={value <= 1} onPress={() => onChange(value - 1)} />
    <AppText variant="heading">{value}</AppText>
    <Button label="+" variant="secondary" disabled={value >= maximum} onPress={() => onChange(value + 1)} />
  </View>;
}

export function EmptyState({ message }: { message: string }) { return <Card><AppText variant="muted">{message}</AppText></Card>; }

export function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return <Card><AppText>{message}</AppText><Button label="Retry" variant="secondary" onPress={onRetry} /></Card>;
}

export function Skeleton() {
  const { mode, theme } = useTheme();
  return <View accessibilityLabel="Loading" style={{ padding: theme.spacing.lg, backgroundColor: theme.colors[mode].surface, borderRadius: theme.radius.lg }}><ActivityIndicator color={theme.colors[mode].primary} /></View>;
}
