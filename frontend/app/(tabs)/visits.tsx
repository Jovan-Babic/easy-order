import React, { useCallback, useMemo, useState } from "react";
import { formatDate } from "@/src/utils/format";
import {
  ActivityIndicator, Alert, KeyboardAvoidingView, Linking, Modal, Platform, Pressable, RefreshControl, ScrollView,
  StyleSheet, Text, TextInput, View,
} from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useApp } from "@/src/context/AppContext";
import { useAuth } from "@/src/context/AuthContext";
import { api, ApiError, isSharedRep, Visit } from "@/src/api";
import { colors, radius, spacing, font, shadow } from "@/src/theme";

type Mode = "today" | "week" | "month";

// Dates are plain YYYY-MM-DD strings from the phone's calendar.
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const parse = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
};
const addDays = (s: string, n: number) => {
  const d = parse(s);
  return iso(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n));
};
const weekdayOf = (s: string) => (parse(s).getDay() + 6) % 7; // Monday = 0
const mondayOf = (s: string) => addDays(s, -weekdayOf(s));
const firstOfMonth = (s: string, shift = 0) => {
  const d = parse(s);
  return iso(new Date(d.getFullYear(), d.getMonth() + shift, 1));
};
// 6 weeks, Monday first, around the month of `month` (its first day)
const monthGrid = (month: string) => {
  const start = mondayOf(month);
  return Array.from({ length: 42 }, (_, i) => addDays(start, i));
};
const dmy = (s: string | null) => formatDate(s);
const WEEKDAY: Record<"sr" | "en", string[]> = {
  sr: ["Ponedeljak", "Utorak", "Sreda", "Četvrtak", "Petak", "Subota", "Nedelja"],
  en: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
};
const WEEKDAY_SHORT: Record<"sr" | "en", string[]> = {
  sr: ["Pon", "Uto", "Sre", "Čet", "Pet", "Sub", "Ned"],
  en: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
};
const MONTHS: Record<"sr" | "en", string[]> = {
  sr: ["Januar", "Februar", "Mart", "April", "Maj", "Jun", "Jul", "Avgust", "Septembar", "Oktobar", "Novembar", "Decembar"],
  en: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
};

const detailOf = (e: unknown) => {
  if (e instanceof ApiError) {
    try {
      const body = JSON.parse(e.detail);
      return typeof body.detail === "string" ? body.detail : e.detail;
    } catch {
      return e.detail;
    }
  }
  return "";
};

// The sales rep's route (made by the admin on the portal): today, this and next week, and a month calendar.
export default function VisitsScreen() {
  const { t, lang, showToast } = useApp();
  const { user, switchClient } = useAuth();
  // A rep of several clients sees every client's visits here at once (each card names its client).
  const shared = isSharedRep(user);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const today = iso(new Date());
  const week = mondayOf(today);

  const [mode, setMode] = useState<Mode>("today");
  const [month, setMonth] = useState(firstOfMonth(today));
  const [day, setDay] = useState(today);
  const [plan, setPlan] = useState<Visit[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [failed, setFailed] = useState(false);
  // note dialog: marking done (note optional) or skipping (reason required)
  const [dialog, setDialog] = useState<{ visit: Visit; action: "done" | "skip" } | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  const grid = useMemo(() => monthGrid(month), [month]);
  const load = useCallback(async () => {
    try {
      setFailed(false);
      // the last two weeks (what was left behind), the next two weeks and the shown month
      const from = [addDays(today, -14), grid[0]].sort()[0];
      const to = [addDays(week, 13), grid[grid.length - 1]].sort()[1];
      setPlan(await (shared ? api.visitsMyPlan(from, to) : api.visitsPlan(from, to)));
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [today, week, grid, shared]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const behind = plan.filter((v) => v.status === "planned" && v.date < today && v.date >= addDays(today, -14));
  const todays = plan.filter((v) => v.date === today);
  const twoWeeks = useMemo(() => Array.from({ length: 14 }, (_, i) => addDays(week, i)), [week]);
  const weekCount = plan.filter((v) => v.date >= week && v.date <= addDays(week, 13)).length;

  const inMonth = plan.filter((v) => v.date.slice(0, 7) === month.slice(0, 7));
  const marks = useMemo(() => {
    const out: Record<string, { total: number; done: number }> = {};
    for (const v of plan) {
      const m = (out[v.date] ??= { total: 0, done: 0 });
      m.total += 1;
      if (v.status === "done") m.done += 1;
    }
    return out;
  }, [plan]);

  const confirmDialog = async () => {
    if (!dialog) return;
    if (dialog.action === "skip" && !note.trim()) return;
    setBusy(true);
    try {
      const clientId = shared ? dialog.visit.client_id : undefined;
      if (dialog.action === "done") await api.visitDone(dialog.visit.id, { note: note.trim() || undefined }, clientId);
      else await api.visitSkip(dialog.visit.id, note.trim(), clientId);
      setDialog(null);
      setNote("");
      showToast(t("visitsSaved"));
      await load();
    } catch (e) {
      Alert.alert(detailOf(e) || t("visitsSaved"));
    } finally {
      setBusy(false);
    }
  };

  const openMaps = (v: { street: string; city: string; address?: string }) => {
    const query = [v.street, v.city].filter(Boolean).join(", ") || v.address || "";
    Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`).catch(() => {});
  };

  // A visit of another client: the app moves to that client first, so the catalog shows its products and prices.
  const newOrder = (v: Visit) => {
    const open = () => router.navigate({ pathname: "/", params: { customer: v.customer_id, visit: v.id } });
    if (!shared || !v.client_id || v.client_id === user?.client_id) return open();
    Alert.alert(t("switchClient"), `${t("switchClientTo").replace("{name}", v.client_name ?? "")}\n${t("switchClientDiscard")}`, [
      { text: t("cancel"), style: "cancel" },
      {
        text: t("continueLabel"),
        onPress: async () => {
          try {
            await switchClient(v.client_id!);
            open();
          } catch {
            Alert.alert(t("chooseClientFailed"));
          }
        },
      },
    ]);
  };

  const statusText = { planned: t("visitsStatusPlanned"), done: t("visitsStatusDone"), skipped: t("visitsStatusSkipped") } as const;
  const statusColor = { planned: colors.muted, done: colors.success, skipped: colors.warning } as const;

  const renderVisit = (v: Visit) => (
    <View key={v.id} style={styles.card} testID={`visit-${v.id}`}>
      <View style={styles.cardHead}>
        <Ionicons name="storefront-outline" size={20} color={colors.brand} />
        <Text style={styles.cardTitle} numberOfLines={2}>{v.customer_name}</Text>
        <Text style={[styles.status, { color: statusColor[v.status] }]}>{statusText[v.status]}</Text>
      </View>
      <Text style={styles.sub}>{[v.street, v.city].filter(Boolean).join(", ") || v.address}</Text>
      <View style={styles.metaRow}>
        {shared && v.client_name ? <Text style={[styles.chip, styles.clientChip]}>{v.client_name}</Text> : null}
        {v.zone_name && <Text style={styles.chip}>{v.zone_name}</Text>}
        {v.per_month ? <Text style={styles.chip}>{t("visitsPerMonth").replace("{n}", String(v.per_month))}</Text> : null}
        <Text style={styles.meta}>{v.last_order ? t("visitsLastOrder").replace("{d}", dmy(v.last_order)) : t("visitsNoOrderYet")}</Text>
      </View>
      {v.date !== today && mode === "today" && <Text style={styles.meta}>{WEEKDAY[lang][weekdayOf(v.date)]}, {dmy(v.date)}</Text>}
      {v.note && <Text style={styles.note}>„{v.note}“</Text>}
      {v.status === "planned" && v.date <= today && (
        <View style={styles.actions}>
          {v.phone ? (
            <Action icon="call" label={t("visitsCall")} onPress={() => Linking.openURL(`tel:${v.phone}`).catch(() => {})} />
          ) : null}
          <Action icon="navigate" label={t("visitsNavigate")} onPress={() => openMaps(v)} />
          <Action icon="cart" label={t("visitsOrder")} onPress={() => newOrder(v)} />
          <Action icon="checkmark-circle" label={t("visitsDone")} primary onPress={() => { setNote(""); setDialog({ visit: v, action: "done" }); }} />
          <Action icon="close-circle-outline" label={t("visitsSkip")} onPress={() => { setNote(""); setDialog({ visit: v, action: "skip" }); }} />
        </View>
      )}
    </View>
  );

  const monthDone = inMonth.filter((v) => v.status === "done").length;
  const monthSkipped = inMonth.filter((v) => v.status === "skipped").length;
  const dayList = plan.filter((v) => v.date === day);

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top + spacing.sm }]}>
        <Text style={styles.headerTitle}>{t("visits")}</Text>
        <View style={styles.segment}>
          {(["today", "week", "month"] as Mode[]).map((m) => (
            <Pressable key={m} onPress={() => setMode(m)} style={[styles.segBtn, mode === m && styles.segBtnOn]} testID={`visits-mode-${m}`}>
              <Text style={[styles.segText, mode === m && styles.segTextOn]}>{m === "today" ? t("visitsToday") : m === "week" ? t("visitsWeek") : t("visitsMonth")}</Text>
            </Pressable>
          ))}
        </View>
      </View>

      {loading ? (
        <View style={styles.center}><ActivityIndicator color={colors.brand} size="large" /></View>
      ) : failed ? (
        <View style={styles.center}><Ionicons name="cloud-offline-outline" size={48} color={colors.muted} /></View>
      ) : (
        <ScrollView
          contentContainerStyle={{ padding: spacing.lg, paddingBottom: spacing.xxxl }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={colors.brand} />}
        >
          {mode === "today" && (
            <>
              {todays.length > 0 && (
                <Text style={styles.summary}>
                  {t("visitsMonthSummary")
                    .replace("{done}", String(todays.filter((v) => v.status === "done").length))
                    .replace("{total}", String(todays.length))
                    .replace("{skipped}", String(todays.filter((v) => v.status === "skipped").length))}
                </Text>
              )}
              {todays.length === 0 && <Text style={styles.empty}>{t("visitsNothingToday")}</Text>}
              {todays.map(renderVisit)}
              {behind.length > 0 && (
                <>
                  <Text style={styles.section}>{t("visitsBehind")}</Text>
                  {behind.map(renderVisit)}
                </>
              )}
            </>
          )}

          {mode === "week" && (
            <>
              {weekCount === 0 && <Text style={styles.empty}>{t("visitsNothingWeek")}</Text>}
              {twoWeeks.map((d, i) => {
                const list = plan.filter((v) => v.date === d);
                return (
                  <View key={d}>
                    {(i === 0 || i === 7) && weekCount > 0 && (
                      <Text style={styles.weekTitle}>{i === 0 ? t("visitsThisWeek") : t("visitsNextWeek")}</Text>
                    )}
                    {list.length > 0 && (
                      <>
                        <Text style={[styles.section, d === today && { color: colors.brand }]}>
                          {WEEKDAY[lang][weekdayOf(d)]}, {dmy(d)} · {list.length}
                        </Text>
                        {list.map(renderVisit)}
                      </>
                    )}
                  </View>
                );
              })}
            </>
          )}

          {mode === "month" && (
            <>
              <View style={styles.calCard} testID="visits-calendar">
                <View style={styles.calHead}>
                  <Pressable onPress={() => setMonth(firstOfMonth(month, -1))} hitSlop={10}>
                    <Ionicons name="chevron-back" size={22} color={colors.brand} />
                  </Pressable>
                  <Text style={styles.calTitle}>{MONTHS[lang][parse(month).getMonth()]} {month.slice(0, 4)}</Text>
                  <Pressable onPress={() => setMonth(firstOfMonth(month, 1))} hitSlop={10}>
                    <Ionicons name="chevron-forward" size={22} color={colors.brand} />
                  </Pressable>
                </View>
                <View style={styles.calRow}>
                  {WEEKDAY_SHORT[lang].map((w) => (
                    <Text key={w} style={styles.calWeekday}>{w}</Text>
                  ))}
                </View>
                {[0, 1, 2, 3, 4, 5].map((r) => (
                  <View key={r} style={styles.calRow}>
                    {grid.slice(r * 7, r * 7 + 7).map((d) => {
                      const m = marks[d];
                      const sel = d === day;
                      const other = d.slice(0, 7) !== month.slice(0, 7);
                      const allDone = m && m.done === m.total;
                      return (
                        <Pressable
                          key={d}
                          onPress={() => setDay(d)}
                          style={[styles.calDay, sel && styles.calDaySel, d === today && !sel && styles.calDayToday, other && { opacity: 0.35 }]}
                          testID={`cal-${d}`}
                        >
                          <Text style={[styles.calNum, sel && { color: colors.onBrand }]}>{Number(d.slice(8))}</Text>
                          {m ? (
                            <Text style={[styles.calMark, sel ? { color: colors.onBrand } : { color: allDone ? colors.success : colors.warning }]}>
                              {m.done}/{m.total}
                            </Text>
                          ) : null}
                        </Pressable>
                      );
                    })}
                  </View>
                ))}
              </View>
              <Text style={styles.summary}>
                {t("visitsMonthSummary")
                  .replace("{done}", String(monthDone))
                  .replace("{total}", String(inMonth.length))
                  .replace("{skipped}", String(monthSkipped))}
              </Text>
              <Text style={styles.section}>{WEEKDAY[lang][weekdayOf(day)]}, {dmy(day)}</Text>
              {dayList.length === 0 && <Text style={styles.empty}>{t("visitsDayEmpty")}</Text>}
              {dayList.map(renderVisit)}
            </>
          )}
        </ScrollView>
      )}

      <Modal visible={!!dialog} transparent animationType="fade" onRequestClose={() => setDialog(null)}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.cardTitle}>{dialog?.visit.customer_name}</Text>
            <TextInput
              value={note}
              onChangeText={setNote}
              placeholder={dialog?.action === "skip" ? t("visitsSkipReason") : t("visitsNote")}
              multiline
              maxLength={500}
              style={styles.input}
              testID="visit-note-input"
            />
            <View style={styles.actions}>
              <Action icon="checkmark" primary label={dialog?.action === "skip" ? t("visitsSkip") : t("visitsDone")} onPress={confirmDialog} disabled={busy || (dialog?.action === "skip" && !note.trim())} />
              <Action icon="close" label={t("visitsDiscard")} onPress={() => setDialog(null)} />
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

function Action({ icon, label, onPress, primary, disabled }: { icon: React.ComponentProps<typeof Ionicons>["name"]; label: string; onPress: () => void; primary?: boolean; disabled?: boolean }) {
  return (
    <Pressable onPress={onPress} disabled={disabled} style={[styles.action, primary && styles.actionPrimary, disabled && { opacity: 0.5 }]}>
      <Ionicons name={icon} size={16} color={primary ? colors.onBrand : colors.brand} />
      <Text style={[styles.actionText, primary && { color: colors.onBrand }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  header: { paddingHorizontal: spacing.lg, paddingBottom: spacing.md, backgroundColor: colors.surfaceSecondary, borderBottomWidth: 1, borderBottomColor: colors.border },
  headerTitle: { fontSize: font.xl, fontWeight: "800", color: colors.onSurface, marginBottom: spacing.sm },
  segment: { flexDirection: "row", backgroundColor: colors.surfaceTertiary, borderRadius: radius.pill, padding: 3 },
  segBtn: { flex: 1, alignItems: "center", paddingVertical: spacing.sm, borderRadius: radius.pill },
  segBtnOn: { backgroundColor: colors.brand },
  segText: { fontWeight: "700", color: colors.onSurfaceSecondary },
  segTextOn: { color: colors.onBrand },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  section: { fontSize: font.sm, fontWeight: "800", color: colors.muted, textTransform: "uppercase", marginTop: spacing.sm, marginBottom: spacing.sm },
  empty: { color: colors.muted, fontSize: font.base, marginVertical: spacing.lg },
  card: { backgroundColor: colors.surfaceSecondary, borderRadius: radius.lg, padding: spacing.lg, marginBottom: spacing.md, ...shadow.card },
  cardHead: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  cardTitle: { flex: 1, fontSize: font.base, fontWeight: "800", color: colors.onSurface },
  status: { fontSize: font.sm, fontWeight: "800" },
  sub: { fontSize: font.base, color: colors.onSurfaceSecondary, marginTop: spacing.xs },
  metaRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginTop: spacing.xs, flexWrap: "wrap" },
  chip: { fontSize: font.sm, color: colors.brand, backgroundColor: colors.brandSecondary, paddingHorizontal: spacing.sm, paddingVertical: 2, borderRadius: radius.pill, overflow: "hidden" },
  meta: { fontSize: font.sm, color: colors.muted },
  clientChip: { color: colors.onBrand, backgroundColor: colors.brand, fontWeight: "700" },
  note: { fontSize: font.sm, color: colors.muted, fontStyle: "italic", marginTop: spacing.xs },
  warn: { fontSize: font.sm, color: colors.warning, marginTop: spacing.xs },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, marginTop: spacing.md },
  action: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.brand },
  actionPrimary: { backgroundColor: colors.brand },
  actionText: { fontSize: font.sm, fontWeight: "700", color: colors.brand },
  summary: { fontSize: font.sm, fontWeight: "700", color: colors.onSurface, marginVertical: spacing.sm },
  weekTitle: { fontSize: font.lg, fontWeight: "800", color: colors.onSurface, marginTop: spacing.md, marginBottom: spacing.xs },
  calCard: { backgroundColor: colors.surfaceSecondary, borderRadius: radius.lg, padding: spacing.md, ...shadow.card },
  calHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: spacing.sm },
  calTitle: { fontSize: font.base, fontWeight: "800", color: colors.onSurface },
  calRow: { flexDirection: "row" },
  calWeekday: { flex: 1, textAlign: "center", fontSize: font.sm, fontWeight: "700", color: colors.muted, paddingVertical: 4 },
  calDay: { flex: 1, alignItems: "center", paddingVertical: 6, margin: 1, borderRadius: radius.md, minHeight: 46 },
  calDaySel: { backgroundColor: colors.brand },
  calDayToday: { borderWidth: 1, borderColor: colors.brand },
  calNum: { fontSize: font.base, fontWeight: "700", color: colors.onSurface },
  calMark: { fontSize: 11, fontWeight: "800", marginTop: 2 },
  modalBackdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.4)", justifyContent: "center", padding: spacing.xl },
  modalCard: { backgroundColor: colors.surfaceSecondary, borderRadius: radius.lg, padding: spacing.lg },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.md, marginTop: spacing.md, minHeight: 72, textAlignVertical: "top", color: colors.onSurface },
});
