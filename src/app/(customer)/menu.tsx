import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { useRouter } from "expo-router";
import { Screen } from "@/components/ui/Screen";
import { getMenuItems } from "@/features/menu/menuService";
import { formatCents } from "@/lib/format";
import { useTheme } from "@/theme/ThemeProvider";

export default function MenuScreen() {
  const [search, setSearch] = useState("");
  const router = useRouter();
  const { mode, theme } = useTheme();
  const colors = theme.colors[mode];
  const menu = useQuery({ queryKey: ["menu"], queryFn: getMenuItems });
  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return (menu.data || []).filter(
      (item) =>
        !term ||
        item.name.toLowerCase().includes(term) ||
        item.description.toLowerCase().includes(term),
    );
  }, [menu.data, search]);

  return (
    <Screen>
      <Text
        style={{
          color: colors.text,
          fontFamily: "Archivo_700Bold",
          fontSize: 30,
        }}
      >
        The menu
      </Text>
      <TextInput
        value={search}
        onChangeText={setSearch}
        placeholder="Search SHISA"
        placeholderTextColor={colors.textMuted}
        style={{
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderWidth: 1,
          borderRadius: theme.radius.pill,
          paddingHorizontal: theme.spacing.lg,
          paddingVertical: theme.spacing.md,
          color: colors.text,
          fontFamily: "DMSans_400Regular",
        }}
      />
      {menu.isLoading && (
        <Text style={{ color: colors.textMuted }}>Loading menu...</Text>
      )}
      {menu.isError && (
        <Text style={{ color: colors.danger }}>Could not load the menu.</Text>
      )}
      {!menu.isLoading && filtered.length === 0 && (
        <Text style={{ color: colors.textMuted }}>
          No dishes match that search.
        </Text>
      )}
      {filtered.map((item) => (
        <Pressable
          key={item.id}
          onPress={() =>
            router.push({ pathname: "/food/[id]", params: { id: item.id } })
          }
          style={{
            backgroundColor: colors.surface,
            borderRadius: theme.radius.lg,
            padding: theme.spacing.lg,
            gap: theme.spacing.sm,
            ...theme.shadow.card,
          }}
        >
          <View
            style={{
              flexDirection: "row",
              justifyContent: "space-between",
              gap: theme.spacing.md,
            }}
          >
            <Text
              style={{
                flex: 1,
                color: colors.text,
                fontFamily: "Archivo_600SemiBold",
                fontSize: 18,
              }}
            >
              {item.name}
            </Text>
            <Text
              style={{
                color: colors.primary,
                fontFamily: "DMSans_600SemiBold",
              }}
            >
              {formatCents(item.price_cents)}
            </Text>
          </View>
          <Text
            numberOfLines={2}
            style={{ color: colors.textMuted, fontFamily: "DMSans_400Regular" }}
          >
            {item.description}
          </Text>
        </Pressable>
      ))}
    </Screen>
  );
}
