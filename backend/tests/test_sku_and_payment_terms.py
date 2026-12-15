"""Product code (šifra artikla) and the customer's payment terms (valuta plaćanja)."""
import io
import uuid

import pytest
from openpyxl import Workbook, load_workbook

from helpers import API


class S:
    products = []
    customers = []


@pytest.fixture(scope="module", autouse=True)
def cleanup(api_client):
    yield
    for pid in S.products:
        api_client.delete(f"{API}/products/{pid}")
    for cid in S.customers:
        api_client.delete(f"{API}/customers/{cid}")


def _sku():
    return f"T-{uuid.uuid4().hex[:8]}"


def _product(api_client, **extra):
    r = api_client.post(f"{API}/products", json={"name": f"TEST_SKU_{uuid.uuid4().hex[:6]}", "price_no_vat": 100, **extra})
    assert r.status_code == 200, r.text
    S.products.append(r.json()["id"])
    return r.json()


def _customer(api_client, **extra):
    r = api_client.post(f"{API}/customers", json={"name": f"TEST_Valuta_{uuid.uuid4().hex[:6]}", **extra})
    assert r.status_code == 200, r.text
    S.customers.append(r.json()["id"])
    return r.json()


def _xlsx(header, rows):
    wb = Workbook()
    ws = wb.active
    ws.append(list(header))
    for r in rows:
        ws.append(list(r))
    buf = io.BytesIO()
    wb.save(buf)
    return buf.getvalue()


def _import(api_client, kind, header, rows, dry_run):
    return api_client.post(
        f"{API}/{kind}/import",
        params={"dry_run": str(dry_run).lower()},
        files={"file": ("uvoz.xlsx", _xlsx(header, rows), "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")},
        headers={"Content-Type": None},
    )


# ---------------------------------------------------------------- product code


def test_sku_is_unique_kept_and_cleared(api_client):
    sku = _sku()
    p = _product(api_client, sku=f"  {sku} ")
    assert p["sku"] == sku
    dup = api_client.post(f"{API}/products", json={"name": "TEST_SKU_dup", "sku": sku})
    assert dup.status_code == 409 and "code" in dup.json()["detail"]
    assert api_client.post(f"{API}/products", json={"name": "TEST_SKU_bad", "sku": "12 34"}).status_code == 400
    r = api_client.put(f"{API}/products/{p['id']}", json={"name": p["name"]})  # not sent = keep
    assert r.status_code == 200 and r.json()["sku"] == sku
    other = _product(api_client)
    assert api_client.put(f"{API}/products/{other['id']}", json={"name": other["name"], "sku": sku}).status_code == 409
    r = api_client.put(f"{API}/products/{p['id']}", json={"name": p["name"], "sku": ""})
    assert r.json()["sku"] is None
    # Freed: another product may take it now.
    assert api_client.put(f"{API}/products/{other['id']}", json={"name": other["name"], "sku": sku}).json()["sku"] == sku
    listed = {x["id"]: x for x in api_client.get(f"{API}/products").json()}
    assert listed[other["id"]]["sku"] == sku


def test_sku_and_payment_terms_are_snapshotted_on_the_order(api_client):
    sku = _sku()
    p = _product(api_client, sku=sku)
    c = _customer(api_client, payment_terms_days=30)
    r = api_client.post(f"{API}/orders", json={"customer_id": c["id"], "items": [{"product_id": p["id"], "ordered_qty": 2}]})
    assert r.status_code == 200, r.text
    order = r.json()
    assert order["items"][0]["sku"] == sku and order["payment_terms_days"] == 30
    # Changing the product and the customer later does not touch the order.
    api_client.put(f"{API}/products/{p['id']}", json={"name": p["name"], "sku": _sku()})
    api_client.put(f"{API}/customers/{c['id']}", json={"name": c["name"], "payment_terms_days": 7})
    again = api_client.get(f"{API}/orders/{order['id']}").json()
    assert again["items"][0]["sku"] == sku and again["payment_terms_days"] == 30
    # Editing the new order takes the customer's current terms.
    r = api_client.put(f"{API}/orders/{order['id']}", json={"customer_id": c["id"], "items": [{"product_id": p["id"], "ordered_qty": 3}]})
    assert r.status_code == 200, r.text
    assert r.json()["payment_terms_days"] == 7
    api_client.delete(f"{API}/orders/{order['id']}")


def test_product_import_matches_by_sku(api_client):
    sku = _sku()
    p = _product(api_client, sku=sku)
    new_sku = _sku()
    header = ("Šifra", "Naziv", "Cena bez PDV")
    r = _import(api_client, "products", header, [
        (sku, "TEST_SKU_preimenovan", 150),          # matched by code -> update
        (new_sku, f"TEST_SKU_novi_{new_sku}", 99),   # new product with a code
        (new_sku, "TEST_SKU_ponovo", 1),             # same code twice in the file
        ("bad code", "TEST_SKU_los", 1),
    ], dry_run=False)
    assert r.status_code == 200, r.text
    rows = r.json()["rows"]
    assert [x["action"] for x in rows] == ["update", "create", "error", "error"]
    assert rows[0]["sku"] == sku
    listed = {x["id"]: x for x in api_client.get(f"{API}/products").json()}
    assert listed[p["id"]]["name"] == "TEST_SKU_preimenovan" and listed[p["id"]]["price_no_vat"] == 150
    created = next(x for x in listed.values() if x.get("sku") == new_sku)
    S.products.append(created["id"])
    # Matched by name, but the product already carries another code: refused, never overwritten.
    r = _import(api_client, "products", header, [(_sku(), "TEST_SKU_preimenovan", 1)], dry_run=True)
    assert r.json()["rows"][0]["action"] == "error"
    assert "different product code" in r.json()["rows"][0]["errors"][0]


def test_product_template_has_the_code_column(api_client):
    r = api_client.get(f"{API}/products/import-template")
    ws = load_workbook(io.BytesIO(r.content)).active
    assert ws.cell(row=1, column=1).value == "Šifra" and ws.cell(row=2, column=1).value == "PRIMER-1"


# ---------------------------------------------------------------- payment terms


def test_customer_payment_terms_keep_and_clear(api_client):
    c = _customer(api_client, payment_terms_days=15)
    assert c["payment_terms_days"] == 15
    r = api_client.put(f"{API}/customers/{c['id']}", json={"name": c["name"]})  # an older client: field not sent
    assert r.json()["payment_terms_days"] == 15
    r = api_client.put(f"{API}/customers/{c['id']}", json={"name": c["name"], "payment_terms_days": 0})
    assert r.json()["payment_terms_days"] == 0  # cash / on delivery
    r = api_client.put(f"{API}/customers/{c['id']}", json={"name": c["name"], "payment_terms_days": None})
    assert r.json()["payment_terms_days"] is None
    assert api_client.put(f"{API}/customers/{c['id']}", json={"name": c["name"], "payment_terms_days": 400}).status_code == 422
    assert api_client.post(f"{API}/customers", json={"name": "TEST_Valuta_neg", "payment_terms_days": -1}).status_code == 422


def test_customer_import_payment_terms(api_client):
    name = f"TEST_Valuta_uvoz_{uuid.uuid4().hex[:6]}"
    header = ("Naziv", "Valuta plaćanja (dana)")
    r = _import(api_client, "customers", header, [(name, 30), (f"{name}_los", "pet")], dry_run=False)
    assert r.status_code == 200, r.text
    assert [x["action"] for x in r.json()["rows"]] == ["create", "error"]
    found = next(c for c in api_client.get(f"{API}/customers").json() if c["name"] == name)
    S.customers.append(found["id"])
    assert found["payment_terms_days"] == 30
    # An empty cell keeps the stored value.
    r = _import(api_client, "customers", header, [(name, None)], dry_run=False)
    assert r.json()["rows"][0]["action"] == "update"
    found = next(c for c in api_client.get(f"{API}/customers").json() if c["name"] == name)
    assert found["payment_terms_days"] == 30
