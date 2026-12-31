"""Printed business documents (Serbian): order (narudžbenica), delivery note (otpremnica) and invoice (faktura).

Pure functions, no database and no network. The law prescribes the contents, not the look:
  * invoice - Zakon o PDV, art. 42 (issuer and buyer with address and PIB, place and date of issue, number, kind and
    quantity of goods, date of supply, taxable base, rate and amount of VAT, the ground for not charging VAT);
  * delivery note - Zakon o trgovini, art. 29 (number and date, supplier / recipient / carrier, the addresses the
    goods leave from and go to, goods and quantity, responsible persons with signatures).
The same HTML is printed by the portal and turned into a PDF by the mobile app. Everything typed by users is escaped.
"""
from datetime import date
from html import escape
from typing import Any, Dict, List, Optional

from calc import invoice_amounts

NOT_VAT_PAYER_NOTE = "Izdavalac računa nije obveznik PDV-a. PDV nije obračunat u skladu sa članom 33. Zakona o porezu na dodatu vrednost."


def _text(value: Any) -> str:
    return str(value if value is not None else "").strip()


def party_snapshot(doc: Dict[str, Any]) -> Dict[str, str]:
    """The fields of a company (client or customer) a document states."""
    fields = ("name", "address", "street", "postal_code", "city", "pib", "registration_number", "phone", "email", "bank_account")
    return {f: _text(doc.get(f)) for f in fields}


def full_address(party: Dict[str, Any]) -> str:
    """Street, postal code + city; the old free-text address when the structured one is not complete."""
    street, city = _text(party.get("street")), _text(party.get("city"))
    if street and city:
        return f"{street}, {_text(party.get('postal_code'))} {city}".replace(",  ", ", ")
    return _text(party.get("address")) or ", ".join(p for p in (street, city) if p)


def document_lines(order: Dict[str, Any], by_ordered: bool = False) -> List[Dict[str, Any]]:
    """Lines as an invoice states them, quantity in the product's unit (zero lines are left out)."""
    items = order.get("items", [])
    lines = []
    for amount in invoice_amounts(order, by_ordered)["lines"]:
        item = items[amount["index"]]
        lines.append({
            "sku": item.get("sku"), "name": item.get("name"), "manufacturer": item.get("manufacturer") or "",
            "unit_symbol": item.get("unit_symbol") or "kom", "quantity": amount["quantity"],
            "price": item.get("price_no_vat") or 0,
            "discount": max(0, min(100, (item.get("discount") or 0) + (item.get("additional_discount") or 0))),
            "net": amount["net"], "vat_rate": amount["vat_rate"],
        })
    return lines


def missing_fields(seller: Dict[str, Any], buyer: Dict[str, Any], vat_payer: Optional[bool],
                   lines: List[Dict[str, Any]], vat_note: Optional[str]) -> List[str]:
    """What the law asks for and is not there, as codes: seller.pib, seller.address, buyer.pib, ..., vat_note."""
    missing = []
    for prefix, party in (("seller", seller), ("buyer", buyer)):
        if not _text(party.get("name")):
            missing.append(f"{prefix}.name")
        if not _text(party.get("pib")):
            missing.append(f"{prefix}.pib")
        if not full_address(party):
            missing.append(f"{prefix}.address")
    if not _text(seller.get("city")):
        missing.append("seller.city")  # the place of issue
    # A VAT payer that charges no VAT on a line must say why.
    if vat_payer is not False and any(not line["vat_rate"] for line in lines) and not _text(vat_note):
        missing.append("vat_note")
    return missing


def fmt_money(value: float) -> str:
    return f"{value:,.2f}".replace(",", " ").replace(".", ",").replace(" ", ".")


def fmt_number(value: float) -> str:
    text = f"{value:,.6f}".rstrip("0").rstrip(".")
    return text.replace(",", " ").replace(".", ",").replace(" ", ".") or "0"


def fmt_date(iso: Optional[str]) -> str:
    if not iso:
        return ""
    return date.fromisoformat(iso[:10]).strftime("%d.%m.%Y.")


# Shared by the three documents; each has its own look on top (see _ORDER_CSS, _DELIVERY_CSS, _INVOICE_CSS).
# The colours are those of the apps (brand, brandSecondary, brandTertiary in frontend/src/theme.ts).
_CSS = """
@page { size: A4; margin: 12mm 12mm 16mm; @bottom-right { content: "Strana " counter(page) " od " counter(pages); font: 10px sans-serif; color: #4B5563; } }
:root { --brand: #1A4D2E; --light: #E8F3EB; --line: #D1EAE0; }
* { box-sizing: border-box; }
body { font-family: -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; font-size: 12px; line-height: 1.45; color: #111827; background: #fff; margin: 0; padding: 16px; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
@media print { body { padding: 0; } }
.seller { display: flex; gap: 24px; justify-content: space-between; align-items: center; } .seller img + div { text-align: right; }
img { max-width: 190px; max-height: 84px; object-fit: contain; }
.company { font-size: 18px; font-weight: 700; color: var(--brand); }
.muted { color: #4B5563; }
.grid { display: flex; gap: 16px; margin: 14px 0; }
.box { flex: 1; padding: 10px; overflow-wrap: anywhere; }
.box h2 { margin: 0 0 4px; font-size: 11px; font-weight: 600; color: var(--brand); }
.box .name { font-size: 13px; font-weight: 700; }
.facts { width: 100%; } .facts td { padding: 1px 0; vertical-align: top; }
table { border-collapse: collapse; }
.lines { width: 100%; margin-top: 4px; }
.lines th { text-align: left; font-size: 11px; padding: 6px; }
.lines td { padding: 6px; vertical-align: top; overflow-wrap: anywhere; }
.lines tr { page-break-inside: avoid; } thead { display: table-header-group; }
.lines .n { text-align: right; white-space: nowrap; }
.notes { margin-top: 16px; page-break-inside: avoid; } .notes p { margin: 0 0 4px; }
.signs { display: flex; gap: 32px; margin-top: 44px; page-break-inside: avoid; }
.sign { flex: 1; border-top: 1px solid #6B7280; padding-top: 4px; text-align: center; font-size: 11px; color: #4B5563; }
.sign b { display: block; color: #111827; font-weight: 600; min-height: 16px; }
.stamp { margin: 12px 0 0; border: 2px solid #B91C1C; color: #B91C1C; padding: 8px 10px; border-radius: 4px; font-weight: 700; }
.blank { display: inline-block; min-width: 60px; border-bottom: 1px solid #6B7280; }
"""

# A light list of goods: what and how much.
_ORDER_CSS = """
.title { font-size: 26px; font-weight: 700; color: var(--brand); margin: 22px 0 2px; }
.grid { background: var(--light); border-radius: 10px; padding: 4px 16px; margin: 10px 0 16px; }
.box { padding: 10px 0; } .facts td:last-child { text-align: right; font-weight: 600; }
.lines th { color: var(--brand); border-bottom: 2px solid var(--brand); } .lines td { border-bottom: 1px solid var(--line); padding: 8px 6px; font-size: 13px; }
.lines .q { font-size: 15px; font-weight: 700; color: var(--brand); }
"""

# The warehouse paper: framed addresses on top, a barcode of the number, a dense list to tick off.
_DELIVERY_CSS = """
body { font-family: Arial, Helvetica, sans-serif; font-size: 11px; color: #000; }
.parties { display: flex; gap: 10px; align-items: stretch; } .parties .logo { flex: 0 0 auto; align-self: center; } .parties img { max-width: 150px; }
.party { flex: 1; display: flex; flex-direction: column; overflow-wrap: anywhere; }
.party h2 { margin: 0; padding: 4px 8px; font-size: 11px; font-weight: 700; background: var(--brand); color: #fff; border-radius: 6px 6px 0 0; }
.party > div { flex: 1; border: 1.5px solid var(--brand); border-top: 0; border-radius: 0 0 6px 6px; padding: 8px; } .party .name { font-weight: 700; }
.top { display: flex; justify-content: space-between; align-items: center; gap: 24px; margin: 16px 0 8px; }
.title { font-size: 20px; font-weight: 700; color: var(--brand); } .code { text-align: center; letter-spacing: 1px; } .code svg { display: block; height: 38px; margin: 0 auto 2px; }
.cols { display: flex; gap: 24px; margin-bottom: 12px; } .cols > table { flex: 1; } .cols td:first-child { font-weight: 700; color: var(--brand); width: 105px; padding-right: 8px; }
.lines { border-top: 2px solid var(--brand); border-bottom: 2px solid var(--brand); } .lines th { background: var(--light); color: var(--brand); border-bottom: 1px solid var(--brand); }
.lines td { padding: 5px 6px; border-bottom: 1px solid #E5E7EB; } .lines .q { font-weight: 700; } .count { margin-top: 6px; font-weight: 700; color: var(--brand); }
"""

# The accounting document: a solid title bar and table head, the amount to pay stands out.
_INVOICE_CSS = """
.bar { display: flex; justify-content: space-between; align-items: center; background: var(--brand); color: #fff; border-radius: 10px; padding: 12px 16px; margin: 16px 0 0; }
.title { font-size: 22px; font-weight: 700; } .number { font-size: 16px; font-weight: 700; }
.box { border: 1px solid var(--line); border-radius: 10px; } .facts td:last-child { text-align: right; font-weight: 600; }
.lines th { background: var(--brand); color: #fff; } .lines td { border-bottom: 1px solid var(--line); } .lines tbody tr:nth-child(even) { background: var(--light); }
.sums { display: flex; justify-content: space-between; gap: 24px; margin-top: 14px; align-items: flex-start; page-break-inside: avoid; }
.recap th, .recap td { padding: 4px 10px 4px 0; text-align: right; } .recap th { font-size: 11px; color: var(--brand); }
.recap th:first-child, .recap td:first-child { text-align: left; }
.total { min-width: 270px; } .total td { padding: 4px 10px; } .total td:last-child { text-align: right; white-space: nowrap; }
.total .grand td { background: var(--brand); color: #fff; font-size: 16px; font-weight: 700; padding: 8px 10px; }
.total .grand td:first-child { border-radius: 8px 0 0 8px; } .total .grand td:last-child { border-radius: 0 8px 8px 0; }
"""


# Code 128 (set B): the bar and space widths of the symbols 0-106.
_CODE128 = (
    "212222 222122 222221 121223 121322 131222 122213 122312 132212 221213 221312 231212 112232 122132 122231 113222 123122 123221 "
    "223211 221132 221231 213212 223112 312131 311222 321122 321221 312212 322112 322211 212123 212321 232121 111323 131123 131321 "
    "112313 132113 132311 211313 231113 231311 112133 112331 132131 113123 113321 133121 313121 211331 231131 213113 213311 213131 "
    "311123 311321 331121 312113 312311 332111 314111 221411 431111 111224 111422 121124 121421 141122 141221 112214 112412 122114 "
    "122411 142112 142211 241211 221114 413111 241112 134111 111242 121142 121241 114212 124112 124211 411212 421112 421211 212141 "
    "214121 412121 111143 111341 131141 114113 114311 411113 411311 113141 114131 311141 411131 211412 211214 211232 2331112"
).split()


def code128_svg(text: str) -> str:
    """The text (plain ASCII) as a Code 128 barcode; empty when it cannot be written in one."""
    if not text or not all(32 <= ord(c) < 127 for c in text):
        return ""
    codes = [104] + [ord(c) - 32 for c in text]
    codes += [(104 + sum(i * c for i, c in enumerate(codes[1:], start=1))) % 103, 106]
    x, bars = 10, ""  # 10 modules of quiet zone
    for symbol in codes:
        for i, width in enumerate(_CODE128[symbol]):
            if i % 2 == 0:
                bars += f"<rect x='{x}' y='0' width='{width}' height='40'/>"
            x += int(width)
    return f"<svg viewBox='0 0 {x + 10} 40' width='{(x + 10) * 1.3:.0f}' height='38' preserveAspectRatio='none' shape-rendering='crispEdges'>{bars}</svg>"


def _e(value: Any) -> str:
    return escape(_text(value), quote=True)


def _logo(url: Optional[str]) -> str:
    url = _text(url)
    return f'<img src="{escape(url, quote=True)}" alt="">' if url.startswith(("https://", "http://")) else ""


def _ids(party: Dict[str, Any]) -> str:
    parts = []
    if _text(party.get("pib")):
        parts.append(f"PIB: {_e(party['pib'])}")
    if _text(party.get("registration_number")):
        parts.append(f"Matični broj: {_e(party['registration_number'])}")
    return " · ".join(parts)


def _party_rows(party: Dict[str, Any], contact: bool = True) -> str:
    rows = [_e(full_address(party)), _ids(party)]
    if contact:
        rows.append(" · ".join(_e(party[k]) for k in ("phone", "email") if _text(party.get(k))))
    return "".join(f"<div>{row}</div>" for row in rows if row)


def _facts(rows: List[tuple]) -> str:
    body = "".join(f"<tr><td class='muted'>{_e(k)}</td><td>{_e(v)}</td></tr>" for k, v in rows if _text(v))
    return f"<table class='facts'>{body}</table>"


def _html(title: str, css: str, body: str) -> str:
    return (
        "<!doctype html><html lang='sr-Latn'><head><meta charset='utf-8'>"
        "<meta name='viewport' content='width=device-width, initial-scale=1'>"
        f"<title>{_e(title)}</title><style>{_CSS}{css}</style></head><body>{body}</body></html>"
    )


def _seller(seller: Dict[str, Any], logo: Optional[str], account: bool = False) -> str:
    bank = f"<div>Tekući račun: {_e(seller['bank_account'])}</div>" if account and _text(seller.get("bank_account")) else ""
    return (f"<div class='seller'>{_logo(logo)}<div><div class='company'>{_e(seller.get('name'))}</div>"
            f"{_party_rows(seller)}{bank}</div></div>")


def _buyer_box(buyer: Dict[str, Any], label: str = "Kupac") -> str:
    return f"<div class='box'><h2>{label}</h2><div class='name'>{_e(buyer.get('name'))}</div>{_party_rows(buyer)}</div>"


def _name_cell(line: Dict[str, Any]) -> str:
    maker = f"<div class='muted'>{_e(line['manufacturer'])}</div>" if _text(line.get("manufacturer")) else ""
    return f"<td>{_e(line['name'])}{maker}</td>"


def _priced_lines(lines: List[Dict[str, Any]], show_vat: bool) -> str:
    has_sku = any(_text(line.get("sku")) for line in lines)
    head = "<th class='n'>#</th>" + ("<th>Šifra</th>" if has_sku else "") + (
        "<th>Naziv</th><th>JM</th><th class='n'>Količina</th>"
        f"<th class='n'>{'Cena bez PDV' if show_vat else 'Cena'}</th><th class='n'>Rabat</th>"
        f"<th class='n'>{'Osnovica' if show_vat else 'Iznos'}</th>"
    ) + ("<th class='n'>PDV</th>" if show_vat else "")
    rows = ""
    for index, line in enumerate(lines, start=1):
        rows += (
            f"<tr><td class='n'>{index}</td>" + (f"<td>{_e(line.get('sku'))}</td>" if has_sku else "") + _name_cell(line)
            + f"<td>{_e(line['unit_symbol'])}</td><td class='n'>{fmt_number(line['quantity'])}</td>"
            f"<td class='n'>{fmt_money(line['price'])}</td><td class='n'>{fmt_number(line['discount'])}%</td>"
            f"<td class='n'>{fmt_money(line['net'])}</td>"
            + (f"<td class='n'>{fmt_number(line['vat_rate'])}%</td>" if show_vat else "") + "</tr>"
        )
    return f"<table class='lines'><thead><tr>{head}</tr></thead><tbody>{rows}</tbody></table>"


def _sums(amounts: Dict[str, Any], show_vat: bool) -> str:
    grand = f"<tr class='grand'><td>Za uplatu</td><td>{fmt_money(amounts['grand'])} RSD</td></tr>"
    if not show_vat:
        return f"<div class='sums'><div></div><table class='total'>{grand}</table></div>"
    recap = "".join(
        f"<tr><td>{fmt_number(c['vat_rate'])}%</td><td>{fmt_money(c['taxable'])}</td><td>{fmt_money(c['vat'])}</td></tr>"
        for c in amounts["categories"]
    )
    return (
        "<div class='sums'><table class='recap'><thead><tr><th>Stopa PDV</th><th>Osnovica</th><th>Iznos PDV</th></tr></thead>"
        f"<tbody>{recap}</tbody></table><table class='total'>"
        f"<tr><td>Ukupna osnovica</td><td>{fmt_money(amounts['subtotal'])} RSD</td></tr>"
        f"<tr><td>Ukupan PDV</td><td>{fmt_money(amounts['vat'])} RSD</td></tr>{grand}</table></div>"
    )


def _signs(*people: tuple) -> str:
    return "<div class='signs'>" + "".join(f"<div class='sign'><b>{_e(name)}</b>{_e(role)}</div>" for role, name in people) + "</div>"


def _notes(*texts: Optional[str]) -> str:
    rows = "".join(f"<p>{_e(text)}</p>" for text in texts if _text(text))
    return f"<div class='notes'>{rows}</div>" if rows else ""


def invoice_html(invoice: Dict[str, Any], logo: Optional[str] = None, draft: bool = False) -> str:
    """The invoice from its own snapshot (never from the current order, customer or company)."""
    show_vat = invoice.get("vat_payer") is not False
    amounts = {k: invoice[k] for k in ("categories", "subtotal", "vat", "grand")}
    stamp = ""
    if draft:
        stamp = "<div class='stamp'>NACRT - faktura još nije izdata</div>"
    elif invoice.get("status") == "storno":
        reason = f": {_e(invoice['storno_reason'])}" if _text(invoice.get("storno_reason")) else ""
        stamp = f"<div class='stamp'>STORNIRANO {fmt_date(invoice.get('storno_date'))}{reason}</div>"
    facts = _facts([
        ("Mesto izdavanja", invoice["seller"].get("city")), ("Datum izdavanja", fmt_date(invoice["issue_date"])),
        ("Datum prometa", fmt_date(invoice.get("delivery_date"))), ("Rok plaćanja", fmt_date(invoice.get("due_date"))),
        ("Otpremnica", invoice.get("delivery_number")), ("Poziv na broj", invoice.get("number")),
    ])
    body = _priced_lines(invoice["lines"], show_vat) + _sums(amounts, show_vat)
    body += _notes(
        None if show_vat else NOT_VAT_PAYER_NOTE,
        f"Osnov za neobračunavanje PDV-a: {invoice['vat_note']}" if show_vat and _text(invoice.get("vat_note")) else None,
        f"Napomena: {invoice['note']}" if _text(invoice.get("note")) else None,
        "Faktura je važeća bez pečata i potpisa.",
    )
    body += _signs(("Fakturu izdao/la", invoice.get("created_by_name")), ("Primio/la", ""))
    number = _text(invoice.get("number"))
    head = (f"{_seller(invoice['seller'], logo, account=True)}"
            f"<div class='bar'><div class='title'>Faktura</div><div class='number'>{f'Broj: {_e(number)}' if number else ''}</div></div>")
    boxes = f"<div class='grid'>{_buyer_box(invoice['buyer'])}<div class='box'>{facts}</div></div>"
    return _html(f"Faktura {number}".strip(), _INVOICE_CSS, head + stamp + boxes + body)


def order_html(order: Dict[str, Any], seller: Dict[str, Any], buyer: Dict[str, Any], logo: Optional[str], order_date: str) -> str:
    """The purchase order: goods and ordered quantities, whatever was shipped later. No prices."""
    number = order["id"][:8].upper()
    facts = _facts([
        ("Broj", number), ("Datum porudžbine", fmt_date(order_date)), ("Poručeno preko", order.get("created_by_name")),
        ("Valuta plaćanja", f"{order['payment_terms_days']} dana" if order.get("payment_terms_days") is not None else ""),
    ])
    items = order.get("items", [])
    has_sku = any(_text(i.get("sku")) for i in items)
    rows = "".join(
        f"<tr><td class='n'>{index}</td>" + (f"<td>{_e(item.get('sku'))}</td>" if has_sku else "") + _name_cell(item)
        + f"<td class='n q'>{fmt_number((item.get('ordered_qty') or 0) / (item.get('unit_factor') or 1))}</td>"
        f"<td>{_e(item.get('unit_symbol') or 'kom')}</td></tr>"
        for index, item in enumerate(items, start=1)
    )
    head = "<th class='n'>#</th>" + ("<th>Šifra</th>" if has_sku else "") + "<th>Naziv</th><th class='n'>Količina</th><th>JM</th>"
    return _html(f"Narudžbenica {number}", _ORDER_CSS, (
        f"{_seller(seller, logo)}<div class='title'>Narudžbenica</div>"
        f"<div class='grid'>{_buyer_box(buyer, 'Naručilac')}<div class='box'>{facts}</div></div>"
        f"<table class='lines'><thead><tr>{head}</tr></thead><tbody>{rows}</tbody></table>"
        + _notes("Narudžbenica nije faktura i po njoj se ne vrši plaćanje.")
    ))


def _framed(label: str, name: Any, rows: str) -> str:
    return f"<div class='party'><h2>{label}</h2><div><div class='name'>{_e(name)}</div>{rows}</div></div>"


def delivery_html(order: Dict[str, Any], seller: Dict[str, Any], buyer: Dict[str, Any], logo: Optional[str],
                  delivery_date: Optional[str], final: bool, invoice_number: Optional[str], rep_phone: Optional[str] = None) -> str:
    """The delivery note: goods with their barcodes and packages, no prices. Not `final` = goods still being packed: a
    draft with room for the counted quantity."""
    info = order.get("delivery") or {}
    shipped = order.get("status") == "shipped"
    lines = []
    for item in order.get("items", []):
        ordered, picked = item.get("ordered_qty") or 0, item.get("picked_qty")
        qty = picked if shipped and picked is not None else ordered
        if not (final and qty <= 0):
            lines.append((item, item.get("unit_factor") or 1, ordered, picked, qty))
    has = {key: any(_text(line[0].get(key)) for line in lines) for key in ("sku", "barcode")}
    has_packs = any((line[0].get("pieces_per_package") or 0) > 0 for line in lines)
    rows = ""
    for position, (item, factor, ordered, picked, qty) in enumerate(lines, start=1):
        per_pack = item.get("pieces_per_package") or 0
        packs = f"{qty / per_pack:.2f}".replace(".", ",") if per_pack > 0 else ""
        if final:
            cells = f"<td class='n q'>{fmt_number(qty / factor)}</td>"
        else:
            counted = fmt_number(picked / factor) if picked is not None else "<span class='blank'>&nbsp;</span>"
            cells = f"<td class='n q'>{fmt_number(ordered / factor)}</td><td class='n'>{counted}</td>"
        rows += (
            f"<tr><td class='n'>{position}</td>" + "".join(f"<td>{_e(item.get(k))}</td>" for k in ("sku", "barcode") if has[k])
            + f"<td>{_e(item.get('name'))}</td><td>{_e(item.get('unit_symbol') or 'kom')}</td>{cells}"
            + (f"<td class='n'>{packs}</td>" if has_packs else "") + "</tr>"
        )
    head = (
        "<th class='n'>Rbr</th>" + ("<th>Šifra artikla</th>" if has["sku"] else "") + ("<th>EAN kod</th>" if has["barcode"] else "")
        + "<th>Naziv artikla</th><th>Mera</th>"
        + ("<th class='n'>Količina</th>" if final else "<th class='n'>Naručeno</th><th class='n'>Spakovano</th>")
        + ("<th class='n'>Pak.</th>" if has_packs else "")
    )
    number = _text(order.get("delivery_number")) if final else ""
    parties = (
        "<div class='parties'>" + (f"<div class='logo'>{_logo(logo)}</div>" if _logo(logo) else "")
        + _framed("Isporučilac", seller.get("name"), _party_rows(seller, contact=False))
        + _framed("Primalac", buyer.get("name"), _party_rows(buyer))
        + _framed("Mesto isporuke", buyer.get("name"), f"<div>{_e(info.get('address') or full_address(buyer))}</div>") + "</div>"
    )
    barcode = code128_svg(number)
    top = (f"<div class='top'><div class='title'>Otpremnica{f': {_e(number)}' if number else ''}</div>"
           + (f"<div class='code'>{barcode}{_e(number)}</div>" if barcode else "") + "</div>")
    rep = " ".join(_text(v) for v in (order.get("created_by_name"), rep_phone) if _text(v))
    facts = "<div class='cols'>" + _facts([
        ("Porudžbina", order["id"][:8].upper()), ("Faktura", invoice_number), ("Komercijalista", rep),
        ("Datum otpreme", fmt_date(delivery_date)),
    ]) + _facts([
        ("Mesto otpreme", info.get("from_address") or full_address(seller)),
        ("Prevoznik", info.get("carrier") or ("Sopstveni prevoz" if final else "")),
        ("Vozač", info.get("driver")), ("Reg. br. vozila", info.get("vehicle")),
    ]) + "</div>"
    body = f"<table class='lines'><thead><tr>{head}</tr></thead><tbody>{rows}</tbody></table><div class='count'>Ukupno stavki: {len(lines)}</div>"
    body += _notes(f"Napomena: {info['note']}" if _text(info.get("note")) else None)
    body += _signs(("Robu izdao/la (ime, prezime i potpis)", order.get("assigned_to_name")),
                   ("Prevoznik (ime, prezime i potpis)", info.get("driver")), ("Robu primio/la (ime, prezime i potpis)", ""))
    stamp = "" if final else "<div class='stamp' style='margin-bottom:12px'>NACRT - roba još nije otpremljena</div>"
    return _html(f"Otpremnica {number}".strip(), _DELIVERY_CSS, parties + top + stamp + facts + body)
