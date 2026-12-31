import React, { useState } from "react";
import { Alert, StyleSheet, Text, TextInput, View } from "react-native";

import { api, ClientInfo } from "@/src/api";
import { Button } from "@/src/components/Button";
import { useApp } from "@/src/context/AppContext";
import { colors, font, radius, spacing } from "@/src/theme";
import { errorText } from "@/src/utils/serverErrors";

// Shown while the company has no invoice prefix: nothing can be shipped until its admin sets one.
export function InvoicePrefixCard({ client, canEdit, onSaved }: { client: ClientInfo; canEdit: boolean; onSaved: (c: ClientInfo) => void }) {
  const { t } = useApp();
  const [prefix, setPrefix] = useState("");
  const [next, setNext] = useState(String(client.invoice_next_seq ?? 1));
  const [busy, setBusy] = useState(false);
  const valid = prefix !== "" && Number(next) >= (client.invoice_next_seq ?? 1);

  const save = async () => {
    setBusy(true);
    try {
      onSaved(await api.setInvoicePrefix(prefix, Number(next)));
    } catch (e) {
      Alert.alert(t("somethingWentWrong"), errorText(e, t("networkError")));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.card} testID="invoice-prefix-card">
      <Text style={styles.title}>{t("noInvoicePrefix")}</Text>
      <Text style={styles.text}>{t(canEdit ? "noInvoicePrefixAdmin" : "noInvoicePrefixAsk")}</Text>
      {canEdit && (
        <>
          <Text style={styles.label}>{t("invoicePrefix")}</Text>
          <TextInput
            testID="invoice-prefix"
            style={styles.input}
            value={prefix}
            maxLength={10}
            autoCapitalize="characters"
            autoCorrect={false}
            onChangeText={(v) => setPrefix(v.toUpperCase().replace(/[^A-Z0-9]/g, ""))}
          />
          <Text style={styles.label}>{t("nextInvoiceNumber")}</Text>
          <TextInput
            testID="invoice-next"
            style={styles.input}
            value={next}
            maxLength={7}
            keyboardType="number-pad"
            onChangeText={(v) => setNext(v.replace(/[^0-9]/g, ""))}
          />
          {valid && <Text style={styles.text}>{`${t("nextInvoiceWillBe")} ${prefix}/${String(Number(next)).padStart(4, "0")}/${new Date().getFullYear()}`}</Text>}
          <Button title={t("save")} testID="invoice-prefix-save" loading={busy} disabled={busy || !valid} onPress={save} />
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.warning,
    padding: spacing.md,
    marginBottom: spacing.md,
    gap: spacing.sm,
  },
  title: { fontSize: font.lg, fontWeight: "700", color: colors.onSurface },
  text: { fontSize: font.base, color: colors.onSurfaceSecondary },
  label: { fontSize: font.sm, fontWeight: "600", color: colors.onSurface },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.md,
    backgroundColor: colors.surface,
    color: colors.onSurface,
    fontSize: font.base,
  },
});
