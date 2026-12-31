import React from "react";
import { Linking, Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Customer } from "@/src/api";
import { useApp } from "@/src/context/AppContext";
import { colors, font, radius, spacing } from "@/src/theme";

// "Ulica 5, 21000 Novi Sad": the structured address when the portal filled it in, else the free-text one.
export function customerAddress(c: Pick<Customer, "address"> & { street?: string | null; postal_code?: string | null; city?: string | null }): string {
  const place = [c.postal_code, c.city].filter(Boolean).join(" ");
  const structured = [c.street, place].filter(Boolean).join(", ");
  return structured || c.address || "";
}

export function paymentTermsText(days: number | null | undefined, t: (key: any) => string): string {
  if (days == null) return t("paymentTermsNotSet");
  return days === 0 ? t("paymentTermsNow") : t("paymentTermsDaysN").replace("{n}", String(days));
}

// Basic facts about a customer for the sales rep: address (opens the map), phone (calls), email, payment terms.
export function CustomerInfoSheet({ customer, onClose }: { customer: Customer | null; onClose: () => void }) {
  const { t } = useApp();
  const insets = useSafeAreaInsets();
  if (!customer) return null;
  const address = customerAddress(customer);
  const open = (url: string) => Linking.openURL(url).catch(() => {});

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} testID="customer-info-backdrop" />
      <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 12) + spacing.lg }]} testID="customer-info">
        <View style={styles.handle} />
        <View style={styles.titleRow}>
          <Text style={styles.title}>{customer.name}</Text>
          <Pressable onPress={onClose} hitSlop={10} testID="customer-info-close">
            <Ionicons name="close" size={24} color={colors.muted} />
          </Pressable>
        </View>
        <Row
          icon="location-outline"
          label={t("address")}
          value={address}
          onPress={address ? () => open(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`) : undefined}
        />
        <Row icon="call-outline" label={t("phone")} value={customer.phone || ""} onPress={customer.phone ? () => open(`tel:${customer.phone}`) : undefined} />
        <Row icon="mail-outline" label={t("email")} value={customer.email || ""} onPress={customer.email ? () => open(`mailto:${customer.email}`) : undefined} />
        <Row icon="time-outline" label={t("paymentTerms")} value={paymentTermsText(customer.payment_terms_days, t)} />
        {!!customer.pib && <Row icon="document-text-outline" label={t("pib")} value={customer.pib} />}
      </View>
    </Modal>
  );
}

function Row({ icon, label, value, onPress }: { icon: keyof typeof Ionicons.glyphMap; label: string; value: string; onPress?: () => void }) {
  return (
    <Pressable style={styles.row} onPress={onPress} disabled={!onPress}>
      <Ionicons name={icon} size={20} color={colors.brand} style={styles.rowIcon} />
      <View style={{ flex: 1 }}>
        <Text style={styles.rowLabel}>{label}</Text>
        <Text style={[styles.rowValue, !value && styles.rowEmpty, !!onPress && styles.rowLink]}>{value || "-"}</Text>
      </View>
      {!!onPress && <Ionicons name="open-outline" size={16} color={colors.muted} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.35)" },
  sheet: {
    backgroundColor: colors.surfaceSecondary,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
  },
  handle: { width: 40, height: 5, borderRadius: 3, backgroundColor: colors.border, alignSelf: "center", marginBottom: spacing.md },
  titleRow: { flexDirection: "row", alignItems: "center", gap: spacing.md, marginBottom: spacing.sm },
  title: { flex: 1, fontSize: font.xl, fontWeight: "800", color: colors.onSurface },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  rowIcon: { width: 24 },
  rowLabel: { fontSize: font.sm, color: colors.muted },
  rowValue: { fontSize: font.lg, fontWeight: "600", color: colors.onSurface },
  rowLink: { color: colors.brand },
  rowEmpty: { color: colors.muted, fontWeight: "400" },
});
