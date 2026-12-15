import { Pressable, Text } from "react-native";
import { useTheme } from "@/theme/ThemeProvider";

type PrimaryButtonProps = {
  label: string;
  onPress: () => void;
  disabled?: boolean;
};

export function PrimaryButton({ label, onPress, disabled = false }: PrimaryButtonProps) {
  const { mode, theme } = useTheme();
  const colors = theme.colors[mode];

  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={{
        minHeight: 52,
        alignItems: "center",
        justifyContent: "center",
        borderRadius: theme.radius.md,
        backgroundColor: disabled ? colors.border : colors.primary,
        paddingHorizontal: theme.spacing.xl,
        opacity: disabled ? 0.72 : 1,
      }}
    >
      <Text style={{ color: colors.primaryText, fontFamily: "DMSans_600SemiBold", fontSize: 16 }}>{label}</Text>
    </Pressable>
  );
}
