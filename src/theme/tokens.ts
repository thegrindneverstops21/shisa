export const palette = {
  ember: "#F04A23",
  amber: "#FFB627",
  saffron: "#FFD166",
  coal: "#191715",
  ink: "#25211F",
  cream: "#FFF8ED",
  paper: "#FFFCF7",
  green: "#2F7D5B",
  red: "#C43D35",
  white: "#FFFFFF",
  black: "#000000",
} as const;

export const tokens = {
  colors: {
    light: {
      background: palette.cream,
      surface: palette.paper,
      surfaceRaised: palette.white,
      text: palette.ink,
      textMuted: "#706861",
      primary: palette.ember,
      primaryText: palette.white,
      accent: palette.amber,
      border: "#E7DED2",
      success: palette.green,
      danger: palette.red,
      overlay: "rgba(25, 23, 21, 0.55)",
    },
    dark: {
      background: palette.coal,
      surface: "#262220",
      surfaceRaised: "#302B28",
      text: "#FFF8ED",
      textMuted: "#C2B7AC",
      primary: "#FF6040",
      primaryText: palette.white,
      accent: palette.amber,
      border: "#423B36",
      success: "#58A77F",
      danger: "#EF786F",
      overlay: "rgba(0, 0, 0, 0.68)",
    },
  },
  spacing: { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 },
  radius: { sm: 8, md: 14, lg: 20, pill: 999 },
  typography: {
    display: "Archivo_700Bold",
    heading: "Archivo_600SemiBold",
    body: "DMSans_400Regular",
    semibold: "DMSans_600SemiBold",
  },
  shadow: {
    card: {
      shadowColor: "#000000",
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.08,
      shadowRadius: 18,
      elevation: 4,
    },
  },
  motion: { fast: 120, normal: 220, slow: 360 },
} as const;

export type ThemeMode = "light" | "dark";
export type ThemeTokens = typeof tokens;
