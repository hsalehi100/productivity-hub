import { navigationItems } from "@productivity/schemas";
import { Feather } from "@expo/vector-icons";
import { Pressable, StyleSheet, View } from "react-native";
import type { ViewStyle } from "react-native";

type TabId = (typeof navigationItems)[number]["id"];

interface NavigationTabsProps {
  active: TabId;
  onChange: (id: TabId) => void;
  style?: ViewStyle;
}

const iconMap: Record<string, keyof typeof Feather.glyphMap> = {
  dashboard: "grid",
  tasks: "check-square",
  calendar: "calendar",
  notes: "file-text",
  settings: "settings"
};

export function NavigationTabs({ active, onChange, style }: NavigationTabsProps) {
  return (
    <View style={[styles.container, style]}>
      {navigationItems.map((item) => {
        const isActive = active === item.id;
        const iconName = iconMap[item.id] ?? "circle";
        return (
          <Pressable
            key={item.id}
            onPress={() => onChange(item.id)}
            style={[styles.tab, isActive && styles.tabActive]}
            accessibilityRole="button"
            accessibilityLabel={item.label}
          >
            <Feather name={iconName} size={20} color={isActive ? "#0f172a" : "#475569"} />
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    gap: 8,
    backgroundColor: "#ffffff",
    borderRadius: 24,
    padding: 10,
    shadowColor: "#0f172a",
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 6,
    borderWidth: 1,
    borderColor: "#e2e8f0"
  },
  tab: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 12,
    borderRadius: 18,
    backgroundColor: "#fff"
  },
  tabActive: {
    backgroundColor: "#dbeafe"
  }
});



