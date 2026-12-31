import React, { useCallback, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Redirect, useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import { BlurView } from "expo-blur";
import * as Haptics from "expo-haptics";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useApp } from "@/src/context/AppContext";
import { useAuth } from "@/src/context/AuthContext";
import { api, ApiError, Customer, isSharedRep, Order, Product, OrderLineInput } from "@/src/api";
import { money } from "@/src/calc";
import { isoToDisplay } from "@/src/utils/expiry";
import { colors, radius, spacing, font, shadow } from "@/src/theme";
import { LangToggle } from "@/src/components/LangToggle";
import { GuideButton } from "@/src/components/GuideButton";
import { Button } from "@/src/components/Button";
import { BarcodeScanner } from "@/src/components/BarcodeScanner";
import { CustomerInfoSheet, customerAddress } from "@/src/components/CustomerInfoSheet";
import { LOGOUT } from "@/constants/testIds";
import { cleanQtyInput, displaySymbol, formatQty, formatQtyWithUnit, isCountUnit, lineUnit, parseQty, unitOf, useUnits } from "@/src/utils/units";
import { errorText } from "@/src/utils/serverErrors";

const FOCUS_REASON_KEY = {
  stock: "focusReasonStock",
  expiry: "focusReasonExpiry",
  promo: "focusReasonPromo",
  other: "focusReasonOther",
} as const;

function OrderCatalogScreen() {
  const { t, showToast } = useApp();
  const units = useUnits();
  const { logout, user, askClient } = useAuth();
  const sharedRep = isSharedRep(user);
  const router = useRouter();
  const { edit, customer: customerParam, visit: visitParam } = useLocalSearchParams<{ edit?: string; customer?: string; visit?: string }>();
  const appliedCustomer = useRef<string | null>(null);
  // Set while editing a still-new order (opened from History): the catalog is
  // prefilled from it and "confirm" saves with PUT instead of creating.
  const [editingOrder, setEditingOrder] = useState<Order | null>(null);
  const appliedEdit = useRef<string | null>(null);
  const insets = useSafeAreaInsets();
  const safeBottom = Math.max(insets.bottom, 12);
  const footerBottomPadding = insets.bottom > 0 ? Math.max(4, Math.round(insets.bottom * 0.4)) : 4;

  const [products, setProducts] = useState<Product[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [selected, setSelected] = useState<Customer | null>(null);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [additionalDiscountSel, setAdditionalDiscountSel] = useState<Record<string, number>>({});
  const [additionalDiscountPickerFor, setAdditionalDiscountPickerFor] = useState<Product | null>(null);
  const [zoomImage, setZoomImage] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [picking, setPicking] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [confirmingOrder, setConfirmingOrder] = useState(false);
  const [search, setSearch] = useState("");
  const [productSearch, setProductSearch] = useState("");
  const [infoFor, setInfoFor] = useState<Customer | null>(null);
  const [focusOnly, setFocusOnly] = useState(false);
  const [scanOpen, setScanOpen] = useState(false);
  const [manuFilter, setManuFilter] = useState<string>("__all__");

  const load = useCallback(async () => {
    try {
      setError(false);
      setLoading(true);
      const [p, c] = await Promise.all([api.listProducts(), api.listCustomers()]);
      setProducts(p);
      setCustomers(c);
      if (customerParam && appliedCustomer.current !== customerParam) {
        // Opened from the visit plan: the shop is already chosen.
        appliedCustomer.current = customerParam;
        setSelected(c.find((x) => x.id === customerParam) ?? null);
      }
      if (edit && appliedEdit.current !== edit) {
        appliedEdit.current = edit;
        const order = await api.getOrder(edit);
        setEditingOrder(order);
        setSelected(c.find((x) => x.id === order.customer_id) ?? null);
        setDrafts(Object.fromEntries(order.items.map((i) => [i.product_id, formatQty(i.ordered_qty, lineUnit(i))])));
        setAdditionalDiscountSel(
          Object.fromEntries(order.items.map((i) => [i.product_id, i.additional_discount ?? 0]))
        );
      }
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [edit, customerParam]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  // Quantities are typed in the product's unit (kg, l, m); only pieces are limited to digits.
  const setQty = (id: string, value: string) => {
    const unit = unitOf(units, products.find((p) => p.id === id)?.unit);
    setDrafts((prev) => ({ ...prev, [id]: cleanQtyInput(value, unit) }));
  };

  const effectiveDiscount = (supplierDiscount: number, additionalDiscount: number) => {
    return Math.max(0, Math.min(100, supplierDiscount + additionalDiscount));
  };

  const filteredCustomers = useMemo(
    () =>
      customers.filter((c) =>
        c.name.toLowerCase().includes(search.toLowerCase())
      ),
    [customers, search]
  );

  // "2,5" (kg) counts too - the same parsing as the confirmation list and the submit.
  const orderedCount = useMemo(
    () => Object.values(drafts).filter((q) => Number(String(q ?? "").replace(",", ".")) > 0).length,
    [drafts]
  );

  const manufacturers = useMemo(() => {
    const set = new Set<string>();
    products.forEach((p) => {
      if (p.manufacturer) set.add(p.manufacturer);
    });
    return Array.from(set).sort();
  }, [products]);

  const focusCount = useMemo(() => products.filter((p) => p.active !== false && !!p.focus).length, [products]);
  const focusInOrder = useMemo(
    () => products.some((p) => !!p.focus && Number(String(drafts[p.id] ?? "").replace(",", ".")) > 0),
    [products, drafts]
  );

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    const list = products.filter((p) => {
      if (p.active === false) return false;
      if (focusOnly && !p.focus) return false;
      const matchManu = manuFilter === "__all__" || (p.manufacturer || "") === manuFilter;
      const matchSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        (p.sku || "").toLowerCase().includes(q) ||
        (p.manufacturer || "").toLowerCase().includes(q) ||
        (p.barcode || "").toLowerCase() === q;
      return matchManu && matchSearch;
    });
    // Goods in focus first (the sort is stable, so the rest keeps its order).
    return [...list].sort((a, b) => Number(!!b.focus) - Number(!!a.focus));
  }, [products, manuFilter, productSearch, focusOnly]);

  const stopEditing = (clearDrafts = true) => {
    setEditingOrder(null);
    appliedEdit.current = null;
    router.setParams({ edit: undefined });
    if (clearDrafts) {
      setDrafts({});
      setAdditionalDiscountSel({});
      setSelected(null);
    }
  };

  const submitOrder = async () => {
    if (!selected) return;
    // Only what the rep decides - the backend snapshots name/price/VAT from
    // the stored product, so stale catalog data here can't end up on an order.
    const typed = products.filter((p) => Number(String(drafts[p.id] ?? "").replace(",", ".")) > 0);
    // The backend takes whole base units (g, ml, mm): "3,5" kg -> 3500.
    const items: OrderLineInput[] = typed.map((p) => ({
      product_id: p.id,
      ordered_qty: parseQty(drafts[p.id], unitOf(units, p.unit)) ?? 0,
      discount: p.discount ?? 0,
      additional_discount: additionalDiscountSel[p.id] ?? 0,
    }));
    if (items.length === 0) return;
    if (items.some((i) => i.ordered_qty <= 0)) {
      showToast(t("invalidQuantity"));
      return;
    }
    // Same limit as the backend (1 000 000 of the product's unit per line): a barcode typed into the quantity
    // field stops here.
    if (typed.some((p, i) => items[i].ordered_qty > 1_000_000 * (unitOf(units, p.unit).factor || 1))) {
      showToast(t("quantityTooLarge"));
      return;
    }
    try {
      setSubmitting(true);
      const order = editingOrder
        ? await api.updateOrder(editingOrder.id, { customer_id: selected.id, items })
        : await api.createOrder({ customer_id: selected.id, items });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      // An order placed from a planned visit completes that visit (best effort: the order is already saved).
      if (!editingOrder && visitParam) api.visitDone(visitParam, { order_id: order.id }).catch(() => {});
      if (editingOrder) stopEditing(false);
      setDrafts({});
      setConfirmingOrder(false);
      router.push({ pathname: "/invoice", params: { id: order.id } });
    } catch (e) {
      // Drafts are kept so nothing has to be re-entered. A 400 means the
      // catalog changed meanwhile (product removed, discount no longer
      // allowed) - reload it so the rep sees the current state.
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      if (e instanceof ApiError) {
        showToast(`${t("orderFailed")}: ${errorText(e, "")}`);
        if (e.status === 400) load();
      } else {
        showToast(t("networkError"));
      }
    } finally {
      setSubmitting(false);
    }
  };

  const confirm = () => {
    if (!selected || orderedCount === 0) return;
    setConfirmingOrder(true);
  };

  const canConfirm = !!selected && orderedCount > 0;

  const confirmationItems = useMemo(() => {
    return products
      .filter((p) => Number(String(drafts[p.id] ?? "").replace(",", ".")) > 0)
      .map((p) => {
        const unit = unitOf(units, p.unit);
        const qty = `${drafts[p.id]}${isCountUnit(unit) ? "" : ` ${displaySymbol(unit.symbol)}`}`;
        const supplierDiscount = p.discount ?? 0;
        const selectedAdditionalDiscount = additionalDiscountSel[p.id] ?? 0;
        const totalDiscount = effectiveDiscount(supplierDiscount, selectedAdditionalDiscount);
        return {
          id: p.id,
          name: p.name,
          qty,
          supplierDiscount,
          selectedAdditionalDiscount,
          totalDiscount,
        };
      });
  }, [products, drafts, additionalDiscountSel, units]);

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + spacing.sm }]}>
        <View style={styles.headerRow}>
          {sharedRep ? (
            // A rep of several clients always sees which one they work for; a tap goes back to the choice.
            <Pressable
              testID="switch-client-button"
              style={styles.clientPill}
              onPress={() => {
                const started = !!selected || Object.values(drafts).some((v) => v && v !== "0");
                if (!started) return askClient();
                Alert.alert(t("switchClient"), t("switchClientDiscard"), [
                  { text: t("cancel"), style: "cancel" },
                  { text: t("continueLabel"), onPress: askClient },
                ]);
              }}
            >
              <Ionicons name="business" size={16} color={colors.onBrand} />
              <Text style={styles.clientPillText} numberOfLines={1}>{user?.client_name}</Text>
              <Ionicons name="swap-horizontal" size={16} color={colors.onBrand} />
            </Pressable>
          ) : (
            <Text style={styles.appName}>Easy Order</Text>
          )}
          <View style={styles.headerActions}>
            <GuideButton />
            <LangToggle />
            <Pressable
              testID={LOGOUT.button}
              onPress={() => logout()}
              style={styles.logoutBtn}
              hitSlop={8}
            >
              <Ionicons name="log-out-outline" size={22} color={colors.muted} />
            </Pressable>
          </View>
        </View>
        {editingOrder && (
          <View style={styles.editBanner}>
            <Text style={styles.editBannerText}>{t("editingOrder")}</Text>
            <Pressable testID="cancel-edit" onPress={() => stopEditing()} hitSlop={8}>
              <Text style={styles.editBannerCancel}>{t("cancelEdit")}</Text>
            </Pressable>
          </View>
        )}
        <View style={styles.customerRow}>
          <Pressable
            testID="customer-picker-button"
            style={[styles.customerBtn, { flex: 1 }]}
            onPress={() => setPicking(true)}
          >
            <Ionicons name="business-outline" size={20} color={colors.brand} />
            <Text
              style={[styles.customerBtnText, !selected && { color: colors.muted }]}
              numberOfLines={1}
            >
              {selected ? selected.name : t("selectCustomer")}
            </Text>
            <Ionicons name="chevron-down" size={18} color={colors.muted} />
          </Pressable>
          {selected && (
            <Pressable
              testID="customer-info-button"
              style={styles.customerInfoBtn}
              onPress={() => setInfoFor(selected)}
              accessibilityLabel={t("customerInfo")}
              hitSlop={6}
            >
              <Ionicons name="information-circle-outline" size={26} color={colors.brand} />
            </Pressable>
          )}
        </View>
        <View style={styles.productSearchBox}>
          <Ionicons name="search" size={18} color={colors.muted} />
          <TextInput
            testID="product-search-input"
            placeholder={`${t("products")} / ${t("productSku")} / ${t("manufacturer")}`}
            placeholderTextColor={colors.muted}
            value={productSearch}
            onChangeText={setProductSearch}
            style={styles.productSearchInput}
          />
          <Pressable testID="scan-product-search" onPress={() => setScanOpen(true)} hitSlop={10}>
            <Ionicons name="barcode-outline" size={22} color={colors.brand} />
          </Pressable>
          {productSearch.length > 0 && (
            <Pressable testID="clear-product-search" onPress={() => setProductSearch("")} hitSlop={10}>
              <Ionicons name="close-circle" size={18} color={colors.muted} />
            </Pressable>
          )}
        </View>
        <BarcodeScanner
          visible={scanOpen}
          onClose={() => setScanOpen(false)}
          onScanned={(code) => {
            setProductSearch(code);
            setManuFilter("__all__");
            setScanOpen(false);
          }}
        />
        {(manufacturers.length > 0 || focusCount > 0) && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.chipRow}
            contentContainerStyle={styles.chipRowContent}
          >
            {focusCount > 0 && (
              <Pressable
                testID="focus-chip"
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  setFocusOnly((v) => !v);
                }}
                style={[styles.chip, styles.focusChip, focusOnly && styles.focusChipActive]}
              >
                <Ionicons name="star" size={14} color={focusOnly ? "#fff" : colors.warning} />
                <Text style={[styles.chipText, { color: focusOnly ? "#fff" : colors.warning }]}>
                  {" "}{t("focusFilter")} ({focusCount})
                </Text>
              </Pressable>
            )}
            {[{ key: "__all__", label: t("allManufacturers") }, ...manufacturers.map((m) => ({ key: m, label: m }))].map(
              (c) => {
                const active = manuFilter === c.key;
                return (
                  <Pressable
                    key={c.key}
                    testID={`manu-chip-${c.key}`}
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => {});
                      setManuFilter(c.key);
                    }}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>{c.label}</Text>
                  </Pressable>
                );
              }
            )}
          </ScrollView>
        )}
      </View>

      {/* Body */}
      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.brand} size="large" />
          <Text style={styles.mutedText}>{t("loading")}</Text>
        </View>
      ) : error ? (
        <View style={styles.center}>
          <Ionicons name="cloud-offline-outline" size={48} color={colors.muted} />
          <Button title={t("retry")} onPress={load} variant="secondary" style={{ marginTop: spacing.lg }} testID="retry-button" />
        </View>
      ) : products.length === 0 ? (
        <View style={styles.center}>
          <Ionicons name="cube-outline" size={56} color={colors.borderStrong} />
          <Text style={styles.mutedText}>{t("noProducts")}</Text>
        </View>
      ) : (
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          keyboardVerticalOffset={0}
        >
          <FlatList
            data={filteredProducts}
            keyExtractor={(p) => p.id}
            // Cards read drafts/discount picks from state - re-render on change.
            extraData={{ drafts, additionalDiscountSel }}
            contentContainerStyle={{
              padding: spacing.lg,
              paddingBottom: footerBottomPadding + 96,
            }}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            showsVerticalScrollIndicator={false}
            // Keeps a focused quantity input from being unmounted while typing.
            removeClippedSubviews={false}
            initialNumToRender={8}
            windowSize={7}
            ListEmptyComponent={
              <View style={{ alignItems: "center", paddingTop: spacing.xxxl }}>
                <Ionicons name="search-outline" size={48} color={colors.borderStrong} />
                <Text style={styles.mutedText}>{t("noProducts")}</Text>
              </View>
            }
            renderItem={({ item: p }) => {
              const supplierDiscount = p.discount ?? 0;
              const selectedAdditionalDiscount = additionalDiscountSel[p.id] ?? 0;
              const totalDiscount = effectiveDiscount(supplierDiscount, selectedAdditionalDiscount);
              const tracked = p.stock_qty != null;
              const unit = unitOf(units, p.unit);
              const countUnit = isCountUnit(unit);
              // While editing, this order's own quantity is inside "reserved".
              const ownQty = editingOrder?.items.find((i) => i.product_id === p.id)?.ordered_qty ?? 0;
              // Stock and availability are whole base units (g, ml, mm, kom).
              const available = tracked ? (p.available_qty ?? 0) + ownQty : 0;
              const overStock =
                tracked && Number(String(drafts[p.id] ?? "").replace(",", ".")) * unit.factor > available;
              return (
                <View style={[styles.card, p.focus && styles.cardFocus]} testID={`product-card-${p.id}`}>
                  {p.focus && (
                    <View style={styles.focusBox} testID={`focus-${p.id}`}>
                      <View style={styles.focusHead}>
                        <Ionicons name="star" size={14} color={colors.warning} />
                        <Text style={styles.focusBadgeText}>
                          {t("focusBadge")} · {t(FOCUS_REASON_KEY[p.focus.reason] ?? "focusReasonOther")}
                        </Text>
                      </View>
                      {!!p.focus.note && <Text style={styles.focusNote}>{p.focus.note}</Text>}
                      {p.focus.expiry_date && (
                        <Text style={styles.focusExpiry}>
                          {t("focusExpires")
                            .replace("{date}", isoToDisplay(p.focus.expiry_date))
                            .replace("{qty}", formatQtyWithUnit(p.focus.expiry_qty ?? 0, unit))}
                        </Text>
                      )}
                      {!!p.focus.recommended_discount && (
                        <View style={styles.focusRecRow}>
                          <Text style={styles.focusRec}>
                            {t("focusRecommended").replace("{pct}", String(p.focus.recommended_discount))}
                          </Text>
                          {selectedAdditionalDiscount === p.focus.recommended_discount ? (
                            <Text style={styles.focusApplied}>{t("focusApplied")}</Text>
                          ) : (
                            <Pressable
                              testID={`focus-apply-${p.id}`}
                              hitSlop={8}
                              onPress={() => {
                                Haptics.selectionAsync().catch(() => {});
                                setAdditionalDiscountSel((prev) => ({ ...prev, [p.id]: p.focus!.recommended_discount ?? 0 }));
                              }}
                            >
                              <Text style={styles.focusApply}>{t("focusApply")}</Text>
                            </Pressable>
                          )}
                        </View>
                      )}
                    </View>
                  )}
                  <View style={styles.cardTop}>
                    <Pressable
                      testID={`product-image-${p.id}`}
                      onPress={() => p.image && setZoomImage(p.image)}
                    >
                      <Image
                        source={{ uri: p.image || undefined }}
                        style={styles.pImage}
                        contentFit="cover"
                        transition={200}
                      />
                      <View style={styles.zoomHint}>
                        <Ionicons name="expand-outline" size={12} color="#fff" />
                      </View>
                    </Pressable>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.pName}>{p.name}</Text>
                      {!!p.sku && (
                        <View style={styles.skuBox} testID={`product-sku-${p.id}`}>
                          <Text style={styles.skuLabel}>{t("productSku")}</Text>
                          <Text style={styles.skuValue}>{p.sku}</Text>
                        </View>
                      )}
                      {!!p.manufacturer && (
                        <Text style={styles.pManufacturer}>{p.manufacturer}</Text>
                      )}
                      <View style={styles.metaRow}>
                        <Meta label={t("priceNoVat")} value={`${money(p.price_no_vat ?? 0)}${countUnit ? "" : ` / ${displaySymbol(unit.symbol)}`}`} />
                        {countUnit && <Meta label={t("piecesPerPackage")} value={String(p.pieces_per_package ?? 0)} />}
                        {countUnit && <Meta label={t("transportPackage")} value={String(p.boxes_per_transport ?? 0)} />}
                      </View>
                      {tracked && (
                        <Text style={[styles.stockLine, available <= 0 && { color: colors.warning }]} testID={`stock-${p.id}`}>
                          {t("stockOnHand")}: {formatQtyWithUnit(p.stock_qty, unit)} · {t("stockAvailable")}: {formatQtyWithUnit(available, unit)}
                        </Text>
                      )}
                    </View>
                  </View>

                  <View style={styles.inputsRow}>
                    <View style={styles.discountBadge}>
                      <Text style={styles.fieldLabel}>{t("supplierDiscount")}</Text>
                      <View style={styles.discountReadOnly} testID={`supplier-discount-${p.id}`}>
                        <Text style={styles.discountValue}>{supplierDiscount}%</Text>
                      </View>
                    </View>
                    <View style={styles.discountBadge}>
                      <Text style={styles.fieldLabel}>{t("additionalDiscount")}</Text>
                      <Pressable
                        testID={`additional-discount-dropdown-${p.id}`}
                        style={styles.discountDropdown}
                        onPress={() => {
                          Haptics.selectionAsync().catch(() => {});
                          setAdditionalDiscountPickerFor(p);
                        }}
                      >
                        <Text style={styles.discountValue} testID={`additional-discount-value-${p.id}`}>
                          {selectedAdditionalDiscount}%
                        </Text>
                        <Ionicons name="chevron-down" size={16} color={colors.muted} />
                      </Pressable>
                    </View>
                    <Field
                      label={countUnit ? t("orderedPieces") : `${t("quantity")} (${displaySymbol(unit.symbol)})`}
                      value={drafts[p.id] || ""}
                      onChangeText={(v) => setQty(p.id, v)}
                      testID={`qty-input-${p.id}`}
                      placeholder="0"
                      highlight
                    />
                  </View>

                  {overStock && <Text style={styles.footerWarn}>{t("stockOverWarning")}</Text>}
                  <View style={styles.totalDiscountRow}>
                    <Text style={styles.totalDiscountLabel}>{t("totalDiscount")}</Text>
                    <Text style={styles.totalDiscountValue} testID={`effective-discount-${p.id}`}>
                      {totalDiscount.toFixed(2)}%
                    </Text>
                  </View>
                  <Text style={styles.totalDiscountHint}>{t("totalDiscountFormula")}</Text>
                </View>
              );
            }}
          />

          {/* Sticky confirm */}
          <BlurView intensity={40} tint="light" style={[styles.footer, { paddingBottom: footerBottomPadding }]}>
            {orderedCount > 0 && (
              <Text style={styles.footerHint} testID="ordered-count">
                {orderedCount} {orderedCount === 1 ? t("item") : t("items")}
              </Text>
            )}
            {canConfirm ? (
              <Button
                title={t("confirm")}
                icon="checkmark-circle"
                onPress={confirm}
                disabled={false}
                loading={submitting}
                testID="confirm-button"
                style={styles.confirmButton}
              />
            ) : (
              <View style={styles.confirmPlaceholder}>
                <Text style={styles.confirmPlaceholderText}>
                  {!selected ? t("selectCustomerFirst") : t("noProducts")}
                </Text>
              </View>
            )}
            {!selected && (
              <Text style={styles.footerWarn}>{t("selectCustomerFirst")}</Text>
            )}
          </BlurView>
        </KeyboardAvoidingView>
      )}

      {/* Customer picker modal */}
      <Modal visible={picking} transparent animationType="slide" onRequestClose={() => setPicking(false)}>
        <Pressable style={styles.backdrop} onPress={() => setPicking(false)} />
        <View style={[styles.sheet, { paddingBottom: safeBottom + spacing.lg }]}>
          <View style={styles.sheetHandle} />
          <Text style={styles.sheetTitle}>{t("selectCustomer")}</Text>
          <View style={styles.searchBox}>
            <Ionicons name="search" size={18} color={colors.muted} />
            <TextInput
              testID="customer-search-input"
              placeholder={t("search")}
              placeholderTextColor={colors.muted}
              value={search}
              onChangeText={setSearch}
              style={styles.searchInput}
            />
          </View>
          <FlatList
            data={filteredCustomers}
            keyExtractor={(c) => c.id}
            keyboardShouldPersistTaps="handled"
            ListEmptyComponent={
              <Text style={[styles.mutedText, { textAlign: "center", marginTop: spacing.xl }]}>
                {t("noCustomers")}
              </Text>
            }
            renderItem={({ item }) => (
              <Pressable
                testID={`customer-option-${item.id}`}
                style={styles.custRow}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  setSelected(item);
                  setPicking(false);
                }}
              >
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>
                    {item.name.slice(0, 1).toUpperCase()}
                  </Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.custName}>{item.name}</Text>
                  {!!customerAddress(item) && <Text style={styles.custSub} numberOfLines={1}>{customerAddress(item)}</Text>}
                </View>
                {selected?.id === item.id && (
                  <Ionicons name="checkmark-circle" size={22} color={colors.brand} />
                )}
                <Pressable
                  testID={`customer-info-${item.id}`}
                  onPress={() => setInfoFor(item)}
                  hitSlop={8}
                  accessibilityLabel={t("customerInfo")}
                  style={{ paddingLeft: spacing.sm }}
                >
                  <Ionicons name="information-circle-outline" size={24} color={colors.muted} />
                </Pressable>
              </Pressable>
            )}
          />
        </View>
      </Modal>

      {/* After the picker: opened from a picker row it must stack on top of it. */}
      <CustomerInfoSheet customer={infoFor} onClose={() => setInfoFor(null)} />

      <Modal
        visible={!!additionalDiscountPickerFor}
        transparent
        animationType="fade"
        onRequestClose={() => setAdditionalDiscountPickerFor(null)}
      >
        <Pressable style={styles.centerBackdrop} onPress={() => setAdditionalDiscountPickerFor(null)}>
          {additionalDiscountPickerFor && (
          <View style={styles.discountMenu}>
            <Text style={styles.discountMenuTitle}>{additionalDiscountPickerFor?.name}</Text>
            {Array.from(
              new Set([
                ...(additionalDiscountPickerFor?.additional_discounts && additionalDiscountPickerFor.additional_discounts.length > 0
                  ? additionalDiscountPickerFor.additional_discounts
                  : [0]),
                // the discount recommended while the product is in focus may be outside the product's own list
                ...(additionalDiscountPickerFor?.focus?.recommended_discount ? [additionalDiscountPickerFor.focus.recommended_discount] : []),
              ])
            )
              .sort((a, b) => a - b)
              .map((opt) => {
              const pid = additionalDiscountPickerFor!.id;
              const current = additionalDiscountSel[pid] ?? 0;
              const active = current === opt;
              return (
                <Pressable
                  key={String(opt)}
                  testID={`additional-discount-option-${opt}`}
                  style={[styles.discountOption, active && styles.discountOptionActive]}
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    setAdditionalDiscountSel((prev) => ({ ...prev, [pid]: opt }));
                    setAdditionalDiscountPickerFor(null);
                  }}
                >
                  <Text style={[styles.discountOptionText, active && styles.discountOptionTextActive]}>
                    {opt}%
                  </Text>
                  {active && <Ionicons name="checkmark" size={18} color={colors.brand} />}
                </Pressable>
              );
            })}
          </View>
          )}
        </Pressable>
      </Modal>

      <Modal
        visible={confirmingOrder}
        transparent
        animationType="fade"
        onRequestClose={() => setConfirmingOrder(false)}
      >
        <Pressable style={styles.centerBackdrop} onPress={() => setConfirmingOrder(false)}>
          <Pressable style={styles.confirmModal} onPress={() => {}}>
            <Text style={styles.confirmModalTitle}>{t("confirm")}</Text>
            <Text style={styles.confirmModalText}>
              {selected ? t("confirmOrderQuestion").replace("{name}", selected.name) : ""}
            </Text>
            {sharedRep && (
              <Text style={styles.confirmModalClient} testID="confirm-client">{t("clientLabel")}: {user?.client_name}</Text>
            )}
            <Text style={styles.confirmModalMeta}>{t("itemsInOrder").replace("{n}", String(orderedCount))}</Text>
            {confirmationItems.length > 0 && (
              <View style={styles.confirmItemsList}>
                {confirmationItems.map((it) => (
                  <View key={it.id} style={styles.confirmItemRow}>
                    <Text style={styles.confirmItemName} numberOfLines={1}>{it.name} x {it.qty}</Text>
                    <Text style={styles.confirmItemDiscounts}>
                      {t("supplierDiscount")}: {it.supplierDiscount}%  |  {t("additionalDiscount")}: {it.selectedAdditionalDiscount}%  |  {t("totalDiscount")}: {it.totalDiscount.toFixed(2)}%
                    </Text>
                  </View>
                ))}
              </View>
            )}
            {focusCount > 0 && !focusInOrder && (
              <Text style={styles.confirmFocusHint}>{t("focusNoneInOrder").replace("{n}", String(focusCount))}</Text>
            )}
            <View style={styles.confirmModalActions}>
              <Button
                title={t("cancel")}
                variant="secondary"
                onPress={() => setConfirmingOrder(false)}
                style={styles.modalSecondaryButton}
              />
              <Button
                title={t("confirm")}
                onPress={submitOrder}
                loading={submitting}
                style={styles.modalPrimaryButton}
              />
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Fullscreen image zoom */}
      <Modal
        visible={!!zoomImage}
        transparent
        animationType="fade"
        onRequestClose={() => setZoomImage(null)}
      >
        <Pressable style={styles.zoomBackdrop} testID="image-zoom-overlay" onPress={() => setZoomImage(null)}>
          <Image
            source={{ uri: zoomImage || undefined }}
            style={styles.zoomImage}
            contentFit="contain"
          />
          <View style={[styles.zoomClose, { top: insets.top + spacing.md }]}>
            <Ionicons name="close" size={28} color="#fff" />
          </View>
        </Pressable>
      </Modal>
    </View>
  );
}

function Meta({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.meta}>
      <Text style={styles.metaLabel}>{label}</Text>
      <Text style={styles.metaValue}>{value}</Text>
    </View>
  );
}

function Field({
  label,
  value,
  onChangeText,
  testID,
  placeholder,
  highlight,
}: {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  testID: string;
  placeholder?: string;
  highlight?: boolean;
}) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        testID={testID}
        value={value}
        onChangeText={onChangeText}
        keyboardType="numeric"
        placeholder={placeholder}
        placeholderTextColor={colors.borderStrong}
        style={[styles.input, highlight && styles.inputHighlight]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  header: {
    backgroundColor: colors.surfaceSecondary,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: spacing.md,
  },
  appName: { fontSize: font.xxl, fontWeight: "800", color: colors.onSurface },
  headerActions: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  logoutBtn: { padding: spacing.xs },
  editBanner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: colors.brandSecondary,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    marginBottom: spacing.sm,
  },
  editBannerText: { fontSize: font.base, fontWeight: "700", color: colors.brand },
  editBannerCancel: { fontSize: font.base, fontWeight: "700", color: colors.error },
  customerBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: colors.brandSecondary,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
  customerBtnText: { flex: 1, fontSize: font.lg, fontWeight: "700", color: colors.brand },
  customerRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  customerInfoBtn: {
    backgroundColor: colors.brandSecondary,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
  },
  skuBox: {
    flexDirection: "row",
    alignSelf: "flex-start",
    alignItems: "center",
    gap: spacing.xs,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    marginTop: 2,
    marginBottom: spacing.xs,
    backgroundColor: colors.surface,
  },
  skuLabel: { fontSize: font.sm, color: colors.muted },
  skuValue: { fontSize: font.sm, fontWeight: "700", color: colors.onSurface, fontVariant: ["tabular-nums"] },
  productSearchBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    marginTop: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  productSearchInput: { flex: 1, paddingVertical: spacing.md, fontSize: font.base, color: colors.onSurface },
  discountBadge: { flex: 1 },
  discountReadOnly: {
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    backgroundColor: colors.surface,
  },
  discountDropdown: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    backgroundColor: colors.surfaceTertiary,
  },
  discountValue: { fontSize: font.lg, fontWeight: "700", color: colors.onSurfaceSecondary },
  zoomHint: {
    position: "absolute",
    right: 4,
    bottom: 4,
    backgroundColor: "rgba(0,0,0,0.55)",
    borderRadius: radius.sm,
    padding: 3,
  },
  centerBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.4)",
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.xl,
  },
  discountMenu: {
    width: "80%",
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.lg,
    padding: spacing.md,
    ...shadow.card,
  },
  discountMenuTitle: {
    fontSize: font.base,
    fontWeight: "800",
    color: colors.onSurface,
    marginBottom: spacing.sm,
    paddingHorizontal: spacing.sm,
  },
  discountOption: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
  },
  discountOptionActive: { backgroundColor: colors.brandSecondary },
  discountOptionText: { fontSize: font.lg, fontWeight: "700", color: colors.onSurfaceSecondary },
  discountOptionTextActive: { color: colors.brand },
  zoomBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.92)",
    alignItems: "center",
    justifyContent: "center",
  },
  zoomImage: { width: "100%", height: "80%" },
  zoomClose: {
    position: "absolute",
    right: spacing.lg,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(255,255,255,0.15)",
    alignItems: "center",
    justifyContent: "center",
  },
  chipRow: { marginTop: spacing.md, height: 56 },
  chipRowContent: { gap: spacing.sm, paddingRight: spacing.md, alignItems: "center" },
  chip: {
    flexShrink: 0,
    height: 36,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surfaceSecondary,
    alignItems: "center",
    justifyContent: "center",
  },
  chipActive: { backgroundColor: colors.brand, borderColor: colors.brand },
  chipText: { fontSize: font.base, fontWeight: "700", color: colors.onSurfaceSecondary },
  chipTextActive: { color: "#fff" },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: spacing.xl },
  mutedText: { color: colors.muted, fontSize: font.base, marginTop: spacing.md },
  card: {
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.lg,
    padding: spacing.md,
    marginBottom: spacing.lg,
    ...shadow.card,
  },
  cardTop: { flexDirection: "row", gap: spacing.md },
  pImage: {
    width: 72,
    height: 72,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceTertiary,
  },
  pName: { fontSize: font.lg, fontWeight: "800", color: colors.onSurface, marginBottom: spacing.xs },
  pManufacturer: { fontSize: font.sm, fontWeight: "600", color: colors.brand, marginBottom: spacing.sm },
  metaRow: { flexDirection: "row", gap: spacing.sm },
  meta: { flex: 1 },
  metaLabel: { fontSize: 10, color: colors.muted, fontWeight: "600" },
  metaValue: { fontSize: font.base, color: colors.onSurfaceSecondary, fontWeight: "700" },
  inputsRow: { flexDirection: "row", gap: spacing.md, marginTop: spacing.md },
  totalDiscountRow: {
    marginTop: spacing.sm,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: colors.brandSecondary,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  totalDiscountLabel: { fontSize: font.sm, color: colors.brand, fontWeight: "700" },
  totalDiscountValue: { fontSize: font.base, color: colors.brand, fontWeight: "800" },
  totalDiscountHint: {
    marginTop: 4,
    fontSize: 11,
    color: colors.muted,
    fontWeight: "600",
  },
  fieldLabel: { fontSize: font.sm, color: colors.onSurfaceTertiary, fontWeight: "600", marginBottom: spacing.xs },
  input: {
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    fontSize: font.lg,
    fontWeight: "700",
    color: colors.onSurface,
    backgroundColor: colors.surface,
  },
  inputHighlight: { borderColor: colors.brand, backgroundColor: colors.brandSecondary },
  footer: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: spacing.lg,
    paddingTop: 4,
    paddingBottom: 4,
    borderTopWidth: 0.5,
    borderTopColor: colors.border,
    backgroundColor: "rgba(255,255,255,0.92)",
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.12,
    shadowRadius: 12,
    elevation: 8,
  },
  confirmButton: {
    minHeight: 55,
    borderRadius: radius.md,
    shadowColor: colors.brand,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.16,
    shadowRadius: 6,
    elevation: 4,
  },
  confirmPlaceholder: {
    minHeight: 58,
    borderRadius: radius.lg,
    backgroundColor: colors.surfaceTertiary,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
    opacity: 0.9,
  },
  confirmPlaceholderText: {
    color: colors.muted,
    fontWeight: "700",
    fontSize: font.base,
    textAlign: "center",
  },
  confirmModal: {
    width: "88%",
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.lg,
    padding: spacing.md,
    ...shadow.card,
  },
  confirmModalTitle: {
    fontSize: font.xl,
    fontWeight: "800",
    color: colors.onSurface,
    marginBottom: spacing.xs,
  },
  confirmModalText: {
    fontSize: font.base,
    color: colors.onSurfaceSecondary,
    lineHeight: 20,
    marginBottom: spacing.xs,
  },
  confirmModalMeta: {
    fontSize: font.sm,
    color: colors.muted,
    marginBottom: spacing.sm,
  },
  confirmItemsList: {
    maxHeight: 180,
    marginBottom: spacing.sm,
    padding: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    gap: spacing.xs,
  },
  confirmItemRow: {
    paddingBottom: spacing.xs,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  confirmItemName: {
    fontSize: font.sm,
    color: colors.onSurface,
    fontWeight: "700",
  },
  confirmItemDiscounts: {
    marginTop: 2,
    fontSize: 11,
    color: colors.onSurfaceSecondary,
    fontWeight: "600",
  },
  confirmModalActions: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  modalSecondaryButton: {
    flex: 1,
  },
  modalPrimaryButton: {
    flex: 1,
  },
  footerHint: { textAlign: "center", color: colors.brand, fontWeight: "700", marginBottom: spacing.xs },
  focusChip: { flexDirection: "row", borderColor: colors.warning },
  focusChipActive: { backgroundColor: colors.warning, borderColor: colors.warning },
  cardFocus: { borderWidth: 1.5, borderColor: colors.warning },
  focusBox: {
    backgroundColor: "#FFF7E6",
    borderRadius: radius.md,
    padding: spacing.sm,
    marginBottom: spacing.sm,
    gap: 2,
  },
  focusHead: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  focusBadgeText: { fontSize: font.sm, fontWeight: "800", color: colors.warning },
  focusNote: { fontSize: font.sm, color: colors.onSurface },
  focusExpiry: { fontSize: font.sm, fontWeight: "700", color: colors.error },
  focusRecRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.md },
  focusRec: { flex: 1, fontSize: font.sm, color: colors.onSurface },
  focusApply: { fontSize: font.sm, fontWeight: "800", color: colors.brand },
  focusApplied: { fontSize: font.sm, fontWeight: "700", color: colors.success },
  clientPill: {
    flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: colors.brand, borderRadius: radius.pill,
    paddingHorizontal: spacing.md, paddingVertical: 6, flexShrink: 1, marginRight: spacing.sm,
  },
  clientPillText: { color: colors.onBrand, fontWeight: "800", fontSize: font.base, flexShrink: 1 },
  confirmModalClient: { fontSize: font.base, fontWeight: "800", color: colors.brand, marginTop: spacing.sm },
  confirmFocusHint: { fontSize: font.sm, color: colors.warning, fontWeight: "700", marginTop: spacing.sm },
  stockLine: { fontSize: font.sm, color: colors.muted, marginTop: spacing.xs },
  footerWarn: { textAlign: "center", color: colors.warning, fontSize: font.sm, marginTop: spacing.sm },
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.35)" },
  sheet: {
    backgroundColor: colors.surfaceSecondary,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    maxHeight: "75%",
  },
  sheetHandle: {
    width: 40,
    height: 5,
    borderRadius: 3,
    backgroundColor: colors.border,
    alignSelf: "center",
    marginBottom: spacing.md,
  },
  sheetTitle: { fontSize: font.xl, fontWeight: "800", color: colors.onSurface, marginBottom: spacing.md },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    marginBottom: spacing.md,
  },
  searchInput: { flex: 1, paddingVertical: spacing.md, fontSize: font.base, color: colors.onSurface },
  custRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.brandTertiary,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { color: colors.brand, fontWeight: "800", fontSize: font.lg },
  custName: { fontSize: font.lg, fontWeight: "700", color: colors.onSurface },
  custSub: { fontSize: font.sm, color: colors.muted },
});

// The app opens on "/" which is this screen for everyone, so warehouse staff
// (who don't order anything) are sent to their own home tab instead.
export default function OrderCatalog() {
  const { user } = useAuth();
  if (user?.role === "warehouse") return <Redirect href="/home" />;
  // Keyed by the client: switching the company of a shared sales rep starts the catalog over (no product, customer
  // or started order of the previous company stays on screen).
  return <OrderCatalogScreen key={user?.client_id ?? ""} />;
}
