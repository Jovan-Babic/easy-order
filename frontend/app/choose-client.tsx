import React, { useState } from "react";
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useApp } from "@/src/context/AppContext";
import { useAuth } from "@/src/context/AuthContext";
import { ApiError } from "@/src/api";
import { colors, radius, spacing, font, shadow } from "@/src/theme";

// A sales rep who works for several clients picks the one they work for now (RouteGuard shows this after sign-in
// and on every app start, unless "remember until the end of the day" was ticked). Every screen after it shows only
// that client's catalog, customers and orders.
export default function ChooseClientScreen() {
  const { t } = useApp();
  const { user, chooseClient, logout } = useAuth();
  const insets = useSafeAreaInsets();
  const [remember, setRemember] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  const clients = [...(user?.clients ?? [])].sort((a, b) =>
    a.id === user?.client_id ? -1 : b.id === user?.client_id ? 1 : 0
  );

  const pick = async (id: string) => {
    setBusy(id);
    try {
      await chooseClient(id, remember);
    } catch (e) {
      // 403/404: the client got locked or the rep was removed meanwhile; anything else is a network problem.
      Alert.alert(e instanceof ApiError ? t("chooseClientFailed") : t("networkError"));
    } finally {
      setBusy(null);
    }
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top + spacing.lg }]}>
      <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: spacing.xxxl }}>
        <Text style={styles.title}>{t("chooseClientTitle")}</Text>
        <Text style={styles.hint}>{t("chooseClientHint")}</Text>
        {clients.map((c) => {
          const last = c.id === user?.client_id;
          return (
            <Pressable
              key={c.id}
              testID={`choose-client-${c.id}`}
              disabled={!c.available || busy !== null}
              onPress={() => pick(c.id)}
              style={[styles.card, last && c.available && styles.cardLast, !c.available && { opacity: 0.5 }]}
            >
              <Ionicons name="business" size={26} color={c.available ? colors.brand : colors.muted} />
              <View style={{ flex: 1 }}>
                <Text style={styles.name} numberOfLines={2}>{c.name}</Text>
                <Text style={styles.meta}>
                  {!c.available
                    ? t("chooseClientUnavailable")
                    : c.visits_today > 0
                    ? t("chooseClientVisits").replace("{n}", String(c.visits_today))
                    : ""}
                </Text>
              </View>
              {last && c.available && <Text style={styles.badge}>{t("chooseClientLast")}</Text>}
              {busy === c.id ? (
                <ActivityIndicator color={colors.brand} />
              ) : (
                <Ionicons name="chevron-forward" size={20} color={colors.muted} />
              )}
            </Pressable>
          );
        })}
        <Pressable style={styles.remember} onPress={() => setRemember((v) => !v)} testID="choose-client-remember">
          <Ionicons name={remember ? "checkbox" : "square-outline"} size={24} color={colors.brand} />
          <Text style={styles.rememberText}>{t("chooseClientRemember")}</Text>
        </Pressable>
        <Pressable style={styles.logout} onPress={() => logout()} testID="choose-client-logout">
          <Ionicons name="log-out-outline" size={20} color={colors.muted} />
          <Text style={styles.logoutText}>{t("logout")}</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  title: { fontSize: font.xl, fontWeight: "800", color: colors.onSurface },
  hint: { fontSize: font.base, color: colors.onSurfaceSecondary, marginTop: spacing.sm, marginBottom: spacing.lg },
  card: {
    flexDirection: "row", alignItems: "center", gap: spacing.md, backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.lg, padding: spacing.lg, marginBottom: spacing.md, borderWidth: 1, borderColor: colors.border, ...shadow.card,
  },
  cardLast: { borderColor: colors.brand, borderWidth: 2 },
  name: { fontSize: font.lg, fontWeight: "800", color: colors.onSurface },
  meta: { fontSize: font.sm, color: colors.muted, marginTop: 2 },
  badge: {
    fontSize: font.sm, fontWeight: "700", color: colors.brand, backgroundColor: colors.brandSecondary,
    paddingHorizontal: spacing.sm, paddingVertical: 2, borderRadius: radius.pill, overflow: "hidden",
  },
  remember: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginTop: spacing.md },
  rememberText: { fontSize: font.base, color: colors.onSurface, fontWeight: "600" },
  logout: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginTop: spacing.xl, alignSelf: "center" },
  logoutText: { fontSize: font.base, color: colors.muted, fontWeight: "600" },
});
