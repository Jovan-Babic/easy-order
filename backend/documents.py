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


_CSS = """
@page { size: A4; margin: 12mm; }
* { box-sizing: border-box; }
body { font-family: -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; font-size: 12px; line-height: 1.45; color: #111827; background: #fff; margin: 0; padding: 16px; }
@media print { body { padding: 0; } }
.head { display: flex; justify-content: space-between; gap: 24px; border-bottom: 2px solid #111827; padding-bottom: 12px; }
.seller { display: flex; gap: 14px; align-items: flex-start; }
.seller img { max-width: 130px; max-height: 72px; object-fit: contain; }
.company { font-size: 16px; font-weight: 700; }
.doc { text-align: right; }
.title { font-size: 20px; font-weight: 700; }
.number { font-size: 14px; font-weight: 700; }
.muted { color: #4B5563; }
.grid { display: flex; gap: 16px; margin: 14px 0; }
.box { flex: 1; border: 1px solid #D1D5DB; border-radius: 4px; padding: 10px; overflow-wrap: anywhere; }
.box h2 { margin: 0 0 4px; font-size: 11px; font-weight: 600; color: #4B5563; }
.box .name { font-size: 13px; font-weight: 700; }
.facts { width: 100%; } .facts td { padding: 1px 0; vertical-align: top; } .facts td:last-child { text-align: right; font-weight: 600; }
table { border-collapse: collapse; }
.lines { width: 100%; margin-top: 4px; }
.lines th { text-align: left; font-size: 11px; background: #F3F4F6; border-bottom: 1px solid #9CA3AF; padding: 6px; }
.lines td { border-bottom: 1px solid #E5E7EB; padding: 6px; vertical-align: top; overflow-wrap: anywhere; }
.lines tr { page-break-inside: avoid; } thead { display: table-header-group; }
.lines .n { text-align: right; white-space: nowrap; }
.sums { display: flex; justify-content: space-between; gap: 24px; margin-top: 14px; align-items: flex-start; page-break-inside: avoid; }
.recap th, .recap td { padding: 4px 10px 4px 0; text-align: right; } .recap th { font-size: 11px; color: #4B5563; }
.recap th:first-child, .recap td:first-child { text-align: left; }
.total { min-width: 240px; } .total td { padding: 3px 0; } .total td:last-child { text-align: right; padding-left: 20px; white-space: nowrap; }
.total .grand td { border-top: 2px solid #111827; font-size: 15px; font-weight: 700; padding-top: 6px; }
.notes { margin-top: 16px; page-break-inside: avoid; } .notes p { margin: 0 0 4px; }
.signs { display: flex; gap: 32px; margin-top: 44px; page-break-inside: avoid; }
.sign { flex: 1; border-top: 1px solid #6B7280; padding-top: 4px; text-align: center; font-size: 11px; color: #4B5563; }
.sign b { display: block; color: #111827; font-weight: 600; min-height: 16px; }
.stamp { margin: 12px 0 0; border: 2px solid #B91C1C; color: #B91C1C; padding: 8px 10px; border-radius: 4px; font-weight: 700; }
.blank { display: inline-block; min-width: 60px; border-bottom: 1px solid #6B7280; }
"""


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


def _page(title: str, number: str, seller: Dict[str, Any], logo: Optional[str], boxes: str, body: str, stamp: str = "") -> str:
    account = f"<div>Tekući račun: {_e(seller['bank_account'])}</div>" if _text(seller.get("bank_account")) else ""
    return (
        "<!doctype html><html lang='sr-Latn'><head><meta charset='utf-8'>"
        "<meta name='viewport' content='width=device-width, initial-scale=1'>"
        f"<title>{_e(title)} {_e(number)}</title><style>{_CSS}</style></head><body>"
        f"<div class='head'><div class='seller'>{_logo(logo)}<div><div class='company'>{_e(seller.get('name'))}</div>"
        f"{_party_rows(seller)}{account}</div></div>"
        f"<div class='doc'><div class='title'>{_e(title)}</div>"
        + (f"<div class='number'>Broj: {_e(number)}</div>" if number else "")
        + f"</div></div>{stamp}<div class='grid'>{boxes}</div>{body}</body></html>"
    )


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


def _sums(amounts: Dict[str, Any], show_vat: bool, grand_label: str) -> str:
    grand = f"<tr class='grand'><td>{_e(grand_label)}</td><td>{fmt_money(amounts['grand'])} RSD</td></tr>"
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
    body = _priced_lines(invoice["lines"], show_vat) + _sums(amounts, show_vat, "Za uplatu")
    body += _notes(
        None if show_vat else NOT_VAT_PAYER_NOTE,
        f"Osnov za neobračunavanje PDV-a: {invoice['vat_note']}" if show_vat and _text(invoice.get("vat_note")) else None,
        f"Napomena: {invoice['note']}" if _text(invoice.get("note")) else None,
        "Faktura je važeća bez pečata i potpisa.",
    )
    body += _signs(("Fakturu izdao/la", invoice.get("created_by_name")), ("Primio/la", ""))
    return _page("Faktura", _text(invoice.get("number")), invoice["seller"], logo,
                 _buyer_box(invoice["buyer"]) + f"<div class='box'>{facts}</div>", body, stamp)


def order_html(order: Dict[str, Any], seller: Dict[str, Any], buyer: Dict[str, Any], logo: Optional[str],
               order_date: str, vat_payer: Optional[bool]) -> str:
    """The purchase order by the ordered quantities, whatever was shipped later."""
    show_vat = vat_payer is not False
    facts = _facts([
        ("Datum porudžbine", fmt_date(order_date)), ("Poručeno preko", order.get("created_by_name")),
        ("Valuta plaćanja", f"{order['payment_terms_days']} dana" if order.get("payment_terms_days") is not None else ""),
    ])
    body = _priced_lines(document_lines(order, True), show_vat) + _sums(invoice_amounts(order, True), show_vat, "Ukupno")
    body += _notes("Narudžbenica nije faktura i po njoj se ne vrši plaćanje.")
    return _page("Narudžbenica", order["id"][:8].upper(), {**seller, "bank_account": ""}, logo,
                 _buyer_box(buyer, "Naručilac") + f"<div class='box'>{facts}</div>", body)


def delivery_html(order: Dict[str, Any], seller: Dict[str, Any], buyer: Dict[str, Any], logo: Optional[str],
                  delivery_date: Optional[str], final: bool, invoice_number: Optional[str]) -> str:
    """The delivery note, without prices. Not `final` = goods still being packed: a draft with room for the counted quantity."""
    info = order.get("delivery") or {}
    shipped = order.get("status") == "shipped"
    rows, position, has_sku = "", 0, any(_text(i.get("sku")) for i in order.get("items", []))
    for item in order.get("items", []):
        factor = item.get("unit_factor") or 1
        ordered, picked = item.get("ordered_qty") or 0, item.get("picked_qty")
        qty = picked if shipped and picked is not None else ordered
        if final and qty <= 0:
            continue
        position += 1
        if final:
            cells = f"<td class='n'>{fmt_number(qty / factor)}</td>"
        else:
            counted = fmt_number(picked / factor) if picked is not None else "<span class='blank'>&nbsp;</span>"
            cells = f"<td class='n'>{fmt_number(ordered / factor)}</td><td class='n'>{counted}</td>"
        rows += (f"<tr><td class='n'>{position}</td>" + (f"<td>{_e(item.get('sku'))}</td>" if has_sku else "") + _name_cell(item)
                 + f"<td>{_e(item.get('unit_symbol') or 'kom')}</td>{cells}</tr>")
    head = "<th class='n'>#</th>" + ("<th>Šifra</th>" if has_sku else "") + "<th>Naziv</th><th>JM</th>" + (
        "<th class='n'>Količina</th>" if final else "<th class='n'>Naručeno</th><th class='n'>Spakovano</th>")
    facts = _facts([
        ("Datum otpreme", fmt_date(delivery_date)), ("Porudžbina", order["id"][:8].upper()), ("Faktura", invoice_number),
        ("Prevoznik", info.get("carrier") or ("Sopstveni prevoz" if final else "")),
        ("Vozilo", info.get("vehicle")), ("Vozač", info.get("driver")),
    ])
    places = (
        f"<div class='box'><h2>Mesto otpreme</h2>{_e(info.get('from_address') or full_address(seller))}</div>"
        f"<div class='box'><h2>Mesto isporuke</h2>{_e(info.get('address') or full_address(buyer))}</div>"
    )
    body = f"<div class='grid'>{places}</div><table class='lines'><thead><tr>{head}</tr></thead><tbody>{rows}</tbody></table>"
    body += _notes(f"Napomena: {info['note']}" if _text(info.get("note")) else None)
    body += _signs(("Robu izdao/la (ime, prezime i potpis)", order.get("assigned_to_name")),
                   ("Prevoznik (ime, prezime i potpis)", info.get("driver")), ("Robu primio/la (ime, prezime i potpis)", ""))
    stamp = "" if final else "<div class='stamp'>NACRT - roba još nije otpremljena</div>"
    return _page("Otpremnica", _text(order.get("delivery_number")) if final else "", {**seller, "bank_account": ""}, logo,
                 _buyer_box(buyer, "Primalac") + f"<div class='box'>{facts}</div>", body, stamp)
