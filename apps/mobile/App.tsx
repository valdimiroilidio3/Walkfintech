import { StatusBar } from "expo-status-bar";
import { SafeAreaView, StyleSheet, Text, View } from "react-native";
import { WALK_TOKENS } from "./src/theme/tokens";

export default function App() {
  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="dark" />
      <View style={styles.card}>
        <Text style={styles.kicker}>WALK FINTECH · DEMO</Text>
        <Text style={styles.title}>Money without borders</Text>
        <Text style={styles.subtitle}>
          Cliente móvel Expo/React Native ligado à API WALK com armazenamento seguro e idempotência.
        </Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: WALK_TOKENS.colors.surfaceSubtle,
    justifyContent: "center",
    padding: WALK_TOKENS.spacing.lg,
  },
  card: {
    backgroundColor: WALK_TOKENS.colors.surface,
    borderRadius: WALK_TOKENS.radii.lg,
    padding: WALK_TOKENS.spacing.lg,
    borderWidth: 1,
    borderColor: WALK_TOKENS.colors.border,
  },
  kicker: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1.4,
    color: WALK_TOKENS.colors.green,
    marginBottom: WALK_TOKENS.spacing.sm,
  },
  title: {
    fontSize: 24,
    fontWeight: "700",
    color: WALK_TOKENS.colors.ink,
    marginBottom: WALK_TOKENS.spacing.sm,
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 20,
    color: WALK_TOKENS.colors.inkMuted,
  },
});
