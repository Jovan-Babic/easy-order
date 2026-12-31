import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import * as Clipboard from "expo-clipboard";
import * as MailComposer from "expo-mail-composer";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import * as Haptics from "expo-haptics";
import dayjs from "dayjs";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useApp } from "@/src/context/AppContext";
import { api, ClientInfo, Order, OrderDocument, OrderItem } from "@/src/api";
import { DocumentKind, asDocument, buildInvoiceText, invoiceTerms } from "@/src/invoice";
import { customerAddress as addressOf, paymentTermsText } from "@/src/components/CustomerInfoSheet";
import { formatQtyWithUnit, lineUnit, perUnit } from "@/src/utils/units";
import { computeTotals, effectiveDiscountPct, effectiveQty, invoiceLines, isShipped, lineNet, money } from "@/src/calc";
import { colors, radius, spacing, font, shadow } from "@/src/theme";
import { Button } from "@/src/components/Button";

export default function InvoiceScreen() {
  const { t, lang, showToast } = useApp();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const safeBottom = Math.max(insets.bottom, 12);
  const { id } = useLocalSearchParams<{ id: string }>();

  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [customerEmail, setCustomerEmail] = useState<string>("");
  const [customerPib, setCustomerPib] = useState<string>("");
  const [customerPhone, setCustomerPhone] = useState<string>("");
  const [customerAddress, setCustomerAddress] = useState<string>("");
  const [seller, setSeller] = useState<ClientInfo | null>(null);
  const [kind, setKind] = useState<DocumentKind>("order");
  const [invoice, setInvoice] = useState<OrderDocument | null>(null);
  const [customerTerms, setCustomerTerms] = useState<number | null>(null);

  const load = useCallback(async () => {
    if (!id) {
      // Opened without an order (a bare link): there is nothing to show.
      router.replace("/history");
      return;
    }
    try {
      setLoading(true);
      const o = await api.getOrder(id);
      setOrder(o);
      setKind(o.invoice_id ? "invoice" : "order");
      const [customers, client, doc] = await Promise.all([
        api.listCustomers(),
        api.getMyClient().catch(() => null), // the superadmin has no company
        o.invoice_id ? api.getOrderDocument(id, "invoice").catch(() => null) : null,
      ]);
      setSeller(client);
      setInvoice(doc);
      const c = customers.find((x) => x.id === o.customer_id);
      setCustomerEmail(c?.email || "");
      setCustomerPib(c?.pib || "");
      setCustomerPhone(c?.phone || "");
      setCustomerAddress(c ? addressOf(c) : "");
      setCustomerTerms(c?.payment_terms_days ?? null);
    } finally {
      setLoading(false);
    }
  }, [id, router]);

  useEffect(() => {
    load();
  }, [load]);

  const company = seller?.name ?? "";
  const contact = { pib: customerPib, phone: customerPhone, address: customerAddress, email: customerEmail, payment_terms_days: customerTerms };
  const terms = order ? invoiceTerms(order, contact) : null;
  const shown = order ? asDocument(order, kind) : null;
  const totals = shown ? computeTotals(shown) : null;
  const day = (iso?: string | null) => (iso ? dayjs(iso).format("DD.MM.YYYY") : "");
  const title = t(kind === "invoice" ? "invoiceTitle" : "orderTitle");
  const text = () =>
    buildInvoiceText(order!, kind, lang, { ...contact, company, supply_date: invoice?.delivery_date, due_date: invoice?.due_date });
  // The same document as in the portal, made by the backend (company, logo, VAT per rate).
  const makePdf = async () => {
    const doc = await api.getOrderDocument(order!.id, kind);
    return (await Print.printToFileAsync({ html: doc.html })).uri;
  };

  const copy = async () => {
    if (!order) return;
    await Clipboard.setStringAsync(text());
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    showToast(t("copied"));
  };

  const sendEmail = async () => {
    if (!order) return;
    const body = text();
    const subject = [title, shown?.invoice_number, company || order.customer_name].filter(Boolean).join(" - ");
    const available = await MailComposer.isAvailableAsync().catch(() => false);
    if (available) {
      let attachments: string[] = [];
      try {
        attachments = [await makePdf()];
      } catch {
        showToast(t("pdfError")); // the email still opens, with the text only
      }
      await MailComposer.composeAsync({
        recipients: customerEmail ? [customerEmail] : [],
        subject,
        body,
        attachments,
      });
    } else {
      const url = `mailto:${customerEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
      Linking.openURL(url);
    }
  };

  const exportPdf = async () => {
    if (!order) return;
    try {
      const uri = await makePdf();
      const canShare = await Sharing.isAvailableAsync().catch(() => false);
      if (canShare) {
        await Sharing.shareAsync(uri, { mimeType: "application/pdf", UTI: "com.adobe.pdf" });
      } else {
        showToast(uri);
      }
    } catch {
      showToast(t("pdfError"));
    }
  };

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top + spacing.sm }]}>
        <Pressable testID="invoice-back" onPress={() => router.back()} hitSlop={12} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color={colors.onSurface} />
        </Pressable>
        <Text style={styles.headerTitle}>{t(kind === "invoice" ? "invoice" : "purchaseOrder")}</Text>
        <View style={{ width: 24 }} />
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.brand} size="large" />
        </View>
      ) : !order || !shown ? (
        <View style={styles.center}>
          <Text style={styles.mutedText}>—</Text>
        </View>
      ) : (
        <>
          <ScrollView
            contentContainerStyle={{ padding: spacing.lg, paddingBottom: safeBottom + 120 }}
            showsVerticalScrollIndicator={false}
          >
            {!!order.invoice_id && (
              <View style={styles.kinds}>
                {(["invoice", "order"] as const).map((k) => (
                  <Pressable key={k} testID={`document-${k}`} onPress={() => setKind(k)} style={[styles.kind, kind === k && styles.kindActive]}>
                    <Text style={[styles.kindText, kind === k && styles.kindTextActive]}>{t(k === "invoice" ? "invoice" : "purchaseOrder")}</Text>
                  </Pressable>
                ))}
              </View>
            )}
            <View style={styles.receipt} testID="invoice-receipt">
              <View style={styles.seller}>
                {!!seller?.logo && <Image source={{ uri: seller.logo }} style={styles.logo} contentFit="contain" contentPosition="left center" testID="invoice-logo" />}
                <Text style={styles.company}>{company || "Easy Order"}</Text>
                {!!seller && <SellerLines seller={seller} account={kind === "invoice"} />}
              </View>

              {kind === "invoice" ? (
                <View style={styles.bar}>
                  <Text style={styles.barTitle}>{t("invoice")}</Text>
                  <Text style={styles.barNumber}>{shown.invoice_number}</Text>
                </View>
              ) : (
                <>
                  <Text style={styles.orderTitle}>{t("purchaseOrder")}</Text>
                  <Text style={styles.note}>{t("orderPricesNote")}</Text>
                </>
              )}

              <View style={[styles.box, kind === "order" && styles.boxLight]}>
                <Text style={styles.boxLabel}>{t("customer")}</Text>
                <Text style={styles.boxName}>{order.customer_name}</Text>
                {[customerAddress, customerPib && `${t("pib")}: ${customerPib}`, customerPhone, customerEmail].map(
                  (line, i) => !!line && <Text key={i} style={styles.small}>{line}</Text>
                )}
              </View>
              <View style={[styles.box, kind === "order" && styles.boxLight]}>
                {shown.invoiced_at ? (
                  <>
                    <Row label={t("invoiceDate")} value={day(shown.invoiced_at)} />
                    {!!invoice?.delivery_date && <Row label={t("supplyDate")} value={day(invoice.delivery_date)} />}
                    {!!invoice?.due_date && <Row label={t("dueDate")} value={day(invoice.due_date)} />}
                    <Row label={t("orderDate")} value={dayjs(order.created_at).format("DD.MM.YYYY HH:mm")} />
                  </>
                ) : (
                  <Row label={t("date")} value={dayjs(order.created_at).format("DD.MM.YYYY HH:mm")} />
                )}
                {terms != null && <Row label={t("paymentTerms")} value={paymentTermsText(terms, t)} />}
              </View>

              <View style={styles.lines}>
                {invoiceLines(shown).map((it, i) => (
                  <Line key={i} item={it} index={i} shipped={isShipped(shown)} striped={kind === "invoice" && i % 2 === 1} />
                ))}
              </View>

              <View style={styles.totalsBlock} testID="invoice-totals">
                <Row label={t("subtotal")} value={money(totals!.subtotal)} />
                <Row label={t("vat")} value={money(totals!.vat)} />
                <View style={[styles.grandRow, kind === "order" && styles.grandRowLight]}>
                  <Text style={[styles.grandLabel, kind === "order" && styles.grandTextLight]}>{t(kind === "invoice" ? "amountToPay" : "grandTotal")}</Text>
                  <Text style={[styles.grandValue, kind === "order" && styles.grandTextLight]} testID="grand-total">{money(totals!.grand)} RSD</Text>
                </View>
              </View>
            </View>
          </ScrollView>

          <View style={[styles.footer, { paddingBottom: safeBottom + spacing.sm }]}>
            <View style={styles.footerRow}>
              <Button title={t("sendEmail")} icon="mail" onPress={sendEmail} testID="send-email-button" style={{ flex: 1 }} />
              <Button title={t("exportPdf")} icon="document-text" variant="secondary" onPress={exportPdf} testID="export-pdf-button" style={{ flex: 1 }} />
            </View>
            <View style={{ height: spacing.sm }} />
            <Button title={t("copyInvoice")} icon="copy" variant="secondary" onPress={copy} testID="copy-invoice-button" />
          </View>
        </>
      )}
    </View>
  );
}

function SellerLines({ seller, account }: { seller: ClientInfo; account: boolean }) {
  const { t } = useApp();
  const lines = [
    addressOf(seller),
    [seller.pib && `${t("pib")}: ${seller.pib}`, seller.registration_number && `${t("registrationNumberShort")}: ${seller.registration_number}`]
      .filter(Boolean)
      .join(" · "),
    account && seller.bank_account ? `${t("bankAccount")}: ${seller.bank_account}` : "",
  ];
  return <>{lines.map((line, i) => !!line && <Text key={i} style={styles.small}>{line}</Text>)}</>;
}

// One product: what and how much on top, how the amount came about below.
function Line({ item, index, shipped, striped }: { item: OrderItem; index: number; shipped: boolean; striped: boolean }) {
  const { t } = useApp();
  const parts = [item.discount ?? 0, item.additional_discount ?? 0].filter((d) => d > 0);
  const discount = parts.length > 1 ? `${effectiveDiscountPct(item)}% (${parts.join("% + ")}%)` : `${effectiveDiscountPct(item)}%`;
  return (
    <View style={[styles.line, striped && styles.lineStriped]} testID={`invoice-item-${index}`}>
      <View style={styles.lineTop}>
        <Text style={styles.itemName}>{index + 1}. {item.name}</Text>
        <Text style={styles.itemQty}>{formatQtyWithUnit(effectiveQty(item, shipped), lineUnit(item))}</Text>
      </View>
      {!!(item.sku || item.manufacturer) && <Text style={styles.small}>{[item.sku, item.manufacturer].filter(Boolean).join(" · ")}</Text>}
      <Text style={styles.small}>{`${t("priceNoVat")}: ${money(item.price_no_vat ?? 0)}${perUnit(item)}`}</Text>
      <View style={styles.lineTop}>
        <Text style={[styles.small, { flex: 1 }]}>
          {[parts.length > 0 && `${t("lineDiscount")} ${discount}`, `${t("vat")} ${item.vat_rate ?? 0}%`].filter(Boolean).join(" · ")}
        </Text>
        <Text style={styles.itemAmount}>{money(lineNet(item, shipped))}</Text>
      </View>
    </View>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
    backgroundColor: colors.surfaceSecondary,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  backBtn: { padding: 2 },
  headerTitle: { fontSize: font.xl, fontWeight: "800", color: colors.onSurface },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  mutedText: { color: colors.muted },
  receipt: {
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.lg,
    padding: spacing.lg,
    ...shadow.card,
  },
  seller: { gap: 2 },
  logo: { width: 180, height: 64, marginBottom: spacing.sm },
  company: { fontSize: font.lg, fontWeight: "800", color: colors.brand },
  small: { fontSize: font.sm, color: colors.onSurfaceTertiary },
  bar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: colors.brand,
    borderRadius: radius.md,
    padding: spacing.md,
    marginTop: spacing.lg,
  },
  barTitle: { fontSize: font.xl, fontWeight: "800", color: colors.onBrand },
  barNumber: { flexShrink: 1, fontSize: font.lg, fontWeight: "700", color: colors.onBrand },
  orderTitle: { fontSize: font.xl, fontWeight: "800", color: colors.brand, marginTop: spacing.lg },
  note: { fontSize: font.sm, color: colors.muted },
  box: { borderWidth: 1, borderColor: colors.brandTertiary, borderRadius: radius.md, padding: spacing.md, marginTop: spacing.md, gap: 2 },
  boxLight: { backgroundColor: colors.brandSecondary, borderColor: colors.brandSecondary },
  boxLabel: { fontSize: font.sm, fontWeight: "700", color: colors.brand },
  boxName: { fontSize: font.lg, fontWeight: "800", color: colors.onSurface },
  lines: { marginTop: spacing.lg, borderTopWidth: 2, borderTopColor: colors.brand },
  line: { paddingVertical: spacing.md, paddingHorizontal: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.brandTertiary, gap: 2 },
  lineStriped: { backgroundColor: colors.brandSecondary },
  lineTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", gap: spacing.sm },
  itemName: { flex: 1, fontSize: font.base, fontWeight: "700", color: colors.onSurface },
  itemQty: { fontSize: font.base, fontWeight: "800", color: colors.brand },
  itemAmount: { fontSize: font.base, fontWeight: "800", color: colors.onSurface },
  kinds: { flexDirection: "row", gap: spacing.sm, marginBottom: spacing.md },
  kind: {
    flex: 1,
    alignItems: "center",
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceSecondary,
  },
  kindActive: { borderColor: colors.brand, backgroundColor: colors.brand },
  kindText: { fontSize: font.base, fontWeight: "700", color: colors.onSurfaceSecondary },
  kindTextActive: { color: colors.onBrand },
  totalsBlock: { gap: spacing.xs, marginTop: spacing.md },
  grandRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: colors.brand,
    borderRadius: radius.md,
    marginTop: spacing.sm,
    padding: spacing.md,
  },
  grandRowLight: { backgroundColor: colors.brandSecondary },
  grandLabel: { fontSize: font.base, fontWeight: "800", color: colors.onBrand },
  grandValue: { fontSize: font.lg, fontWeight: "800", color: colors.onBrand },
  grandTextLight: { color: colors.brand },
  footerRow: {
    flexDirection: "row",
    gap: spacing.sm,
    alignItems: "stretch",
  },
  row: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 2 },
  rowLabel: { fontSize: font.base, color: colors.muted },
  rowValue: { fontSize: font.base, color: colors.onSurfaceSecondary, fontWeight: "600" },
  footer: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.lg,
    backgroundColor: colors.surfaceSecondary,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    ...shadow.card,
  },
});
