import { createContext, useContext, useMemo, useState, type PropsWithChildren } from "react";
import { useColorScheme } from "react-native";
import { tokens, type ThemeMode } from "./tokens";

type ThemeContextValue = {
  mode: ThemeMode;
  theme: typeof tokens;
  setMode: (mode: ThemeMode) => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: PropsWithChildren) {
  const systemMode = useColorScheme();
  const [mode, setMode] = useState<ThemeMode>(systemMode === "dark" ? "dark" : "light");
  const value = useMemo(() => ({ mode, theme: tokens, setMode }), [mode]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error("useTheme must be used inside ThemeProvider");
  return context;
}
