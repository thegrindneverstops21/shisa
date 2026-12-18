import type { PropsWithChildren } from "react";
import Animated, { FadeIn, FadeInDown, ReduceMotion } from "react-native-reanimated";
import { useTheme } from "@/theme/ThemeProvider";

export function AnimatedSection({ children, expressive = false }: PropsWithChildren<{ expressive?: boolean }>) {
  const { theme } = useTheme();
  const entrance = expressive ? FadeInDown.duration(theme.motion.normal) : FadeIn.duration(theme.motion.fast);
  return <Animated.View entering={entrance.reduceMotion(ReduceMotion.System)}>{children}</Animated.View>;
}
