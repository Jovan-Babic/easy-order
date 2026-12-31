"""Issued invoices, storno, list, Excel export and the printed documents (PLAN_FAKTURE.md)."""
import io
import uuid
from datetime import date, timedelta

import pytest
from openpyxl import load_workbook

from helpers import API, activate_invited_user

SELLER = {
    "pib": "101134702", "registration_number": "20869500", "street": "Bulevar 1", "city": "Beograd", "postal_code": "11000",
    "vat_payer": True, "bank_account": "160-0000000012345-98", "invoice_prefix": "FA", "invoice_numbering": "auto",
}


def _world(superadmin, modules=None, **seller):
    suffix = uuid.uuid4().hex[:8]
    email = f"test-fa-{suffix}@easyorder.dev"
    r = superadmin.post(f"{API}/clients", json={"name": f"TEST_Fa_{suffix}", "admin_name": "TEST Fa", "admin_email": email, "modules": modules or []})
    assert r.status_code == 200, r.text
    client = r.json()["client"]
    admin = activate_invited_user(email, r.json()["temporary_password"])
    cur = superadmin.get(f"{API}/clients/{client['id']}").json()
    r = superadmin.put(f"{API}/clients/{client['id']}", json={**cur, **SELLER, **seller})
    assert r.status_code == 200, r.text
    return r.json(), admin


def _customer(admin, **extra):
    r = admin.post(f"{API}/customers", json={
        "name": "TEST_Fa_Kupac <b>", "pib": "100000000", "registration_number": "12345678", "street": "Ulica 5",
        "city": "Novi Sad", "postal_code": "21000", "payment_terms_days": 30, **extra})
    assert r.status_code == 200, r.text
    return r.json()


def _order(user, admin, customer, rates=(20, 10)):
    items = []
    for rate in rates:
        p = admin.post(f"{API}/products", json={"name": f"TEST_Fa_{rate}", "price_no_vat": 100, "vat_rate": rate,
                                                       "barcode": uuid.uuid4().hex[:13], "pieces_per_package": 4}).json()
        items.append({"product_id": p["id"], "ordered_qty": 3})
    r = user.post(f"{API}/orders", json={"customer_id": customer["id"], "items": items})
    assert r.status_code == 200, r.text
    return r.json()


def _ship(admin, order):
    admin.post(f"{API}/orders/{order['id']}/status", json={"status": "in_progress"})
    admin.patch(f"{API}/orders/{order['id']}/items", json={"items": [{"product_id": i["product_id"], "picked_qty": 2} for i in order["items"]]})
    r = admin.post(f"{API}/orders/{order['id']}/status", json={"status": "shipped"})
    assert r.status_code == 200, r.text
    return r.json()


def _issue(admin, oid, **body):
    return admin.post(f"{API}/orders/{oid}/invoice", json=body)


def _doc(user, oid, kind):
    return user.get(f"{API}/orders/{oid}/documents/{kind}")


@pytest.fixture(scope="module")
def plain(superadmin_client):
    """The base package: no warehouse, no SEF."""
    client, admin = _world(superadmin_client)
    yield client, admin
    superadmin_client.delete(f"{API}/clients/{client['id']}")


@pytest.fixture(scope="module")
def warehouse(superadmin_client):
    client, admin = _world(superadmin_client, ["warehouse"])
    yield client, admin
    superadmin_client.delete(f"{API}/clients/{client['id']}")


def test_client_without_modules_issues_an_invoice(plain):
    _, admin = plain
    order = _order(admin, admin, _customer(admin))
    oid = order["id"]
    assert oid in [o["id"] for o in admin.get(f"{API}/invoices/waiting").json()]
    preview = admin.post(f"{API}/orders/{oid}/invoice/preview", json={}).json()
    assert preview["errors"] == [] and preview["missing"] == [] and "NACRT" in preview["html"] and preview["sef_hint"] is True
    assert admin.get(f"{API}/orders/{oid}").json()["invoice_number"] is None  # a preview draws no number
    r = _issue(admin, oid)
    assert r.status_code == 200, r.text
    inv = r.json()
    assert inv["number"].startswith("FA/") and inv["status"] == "issued"
    assert (inv["subtotal"], inv["vat"], inv["grand"]) == (600.0, 90.0, 690.0)
    assert date.fromisoformat(inv["due_date"]) - date.fromisoformat(inv["issue_date"]) == timedelta(days=30)
    cur = admin.get(f"{API}/orders/{oid}").json()
    assert cur["invoice_number"] == inv["number"] and cur["invoice_id"] == inv["id"] and cur["delivery_number"].startswith("OTP/")
    assert oid not in [o["id"] for o in admin.get(f"{API}/invoices/waiting").json()]
    assert _issue(admin, oid).status_code == 409


def test_an_invoiced_order_is_frozen_until_the_storno(plain):
    _, admin = plain
    customer = _customer(admin)
    order = _order(admin, admin, customer)
    oid = order["id"]
    first = _issue(admin, oid).json()
    body = {"customer_id": customer["id"], "items": [{"product_id": order["items"][0]["product_id"], "ordered_qty": 1}]}
    assert admin.put(f"{API}/orders/{oid}", json=body).status_code == 409
    assert admin.delete(f"{API}/orders/{oid}").status_code == 409
    assert admin.post(f"{API}/orders/{oid}/status", json={"status": "canceled", "note": "x"}).status_code == 409
    assert admin.post(f"{API}/invoices/{first['id']}/storno", json={"reason": "  "}).status_code == 422
    r = admin.post(f"{API}/invoices/{first['id']}/storno", json={"reason": "Pogrešna količina"})
    assert r.status_code == 200 and r.json()["status"] == "storno"
    assert admin.post(f"{API}/invoices/{first['id']}/storno", json={"reason": "x"}).status_code == 409
    assert admin.delete(f"{API}/orders/{oid}").status_code == 409  # its stornoed invoice stays on record
    assert admin.put(f"{API}/orders/{oid}", json=body).status_code == 200
    second = _issue(admin, oid).json()
    assert second["number"] != first["number"] and second["grand"] == 120.0
    old = admin.get(f"{API}/invoices/{first['id']}/document").json()["html"]
    assert "STORNIRANO" in old and "Pogrešna količina" in old and "690,00" in old


def test_the_invoice_keeps_what_it_stated(plain):
    _, admin = plain
    customer = _customer(admin)
    oid = _order(admin, admin, customer)["id"]
    _issue(admin, oid)
    admin.put(f"{API}/customers/{customer['id']}", json={"name": "TEST_Fa_Drugi", "street": "Nova 9", "city": "Niš"})
    html = _doc(admin, oid, "invoice").json()["html"]
    assert "TEST_Fa_Kupac &lt;b&gt;" in html and "Novi Sad" in html and "Nova 9" not in html
    for text in ("Beograd", "PIB: 101134702", "PIB: 100000000", "Datum prometa", "Datum izdavanja", "20%", "10%", "690,00 RSD"):
        assert text in html, text


def test_missing_data_needs_a_confirmation_and_can_be_completed(plain):
    _, admin = plain
    customer = _customer(admin, pib="", street="", city="")
    oid = _order(admin, admin, customer)["id"]
    r = _issue(admin, oid)
    assert r.status_code == 422 and set(r.json()["detail"]["problems"]) == {"buyer.pib", "buyer.address"}
    inv = _issue(admin, oid, confirm_incomplete=True).json()
    assert set(inv["missing"]) == {"buyer.pib", "buyer.address"}
    assert inv["id"] in [i["id"] for i in admin.get(f"{API}/invoices", params={"status": "incomplete"}).json()]
    admin.put(f"{API}/customers/{customer['id']}", json={"name": "TEST_Fa_Novo", "pib": "100000000", "street": "Ulica 5", "city": "Novi Sad"})
    done = admin.post(f"{API}/invoices/{inv['id']}/complete", json={}).json()
    assert done["missing"] == [] and done["buyer"]["pib"] == "100000000"
    assert done["buyer"]["name"] == customer["name"]  # what was stated does not change
    assert admin.post(f"{API}/invoices/{inv['id']}/complete", json={}).status_code == 409


def test_zero_vat_needs_a_ground(plain):
    _, admin = plain
    oid = _order(admin, admin, _customer(admin), rates=(0,))["id"]
    assert _issue(admin, oid).json()["detail"]["problems"] == ["vat_note"]
    assert _issue(admin, oid, vat_note="Član 24. Zakona o PDV").status_code == 200
    assert "Član 24. Zakona o PDV" in _doc(admin, oid, "invoice").json()["html"]


def test_dates_are_checked(plain):
    _, admin = plain
    oid = _order(admin, admin, _customer(admin))["id"]
    later = (date.today() + timedelta(days=5)).isoformat()
    assert _issue(admin, oid, delivery_date=later).json()["detail"]["problems"] == ["delivery_after_issue"]
    assert _issue(admin, oid, due_date="2020-01-01").json()["detail"]["problems"] == ["due_before_issue"]
    assert _issue(admin, oid, delivery_date="01.02.2026").status_code == 400


def test_company_outside_the_vat_system(superadmin_client):
    client, admin = _world(superadmin_client, vat_payer=False)
    try:
        order = _order(admin, admin, _customer(admin))
        assert order["totals"] == {"subtotal": 600.0, "vat": 0.0, "grand": 600.0}
        assert _issue(admin, order["id"]).json()["grand"] == 600.0
        html = _doc(admin, order["id"], "invoice").json()["html"]
        assert "nije obveznik PDV-a" in html and "Stopa PDV" not in html
        assert "Stopa PDV" not in _doc(admin, order["id"], "order").json()["html"]
    finally:
        superadmin_client.delete(f"{API}/clients/{client['id']}")


def test_manual_numbers_are_never_reused(superadmin_client):
    client, admin = _world(superadmin_client, invoice_numbering="manual")
    try:
        customer = _customer(admin)
        a, b = (_order(admin, admin, customer)["id"] for _ in range(2))
        assert _issue(admin, a).json()["detail"]["problems"] == ["invoice_number"]
        inv = _issue(admin, a, invoice_number="1/2026").json()
        admin.post(f"{API}/invoices/{inv['id']}/storno", json={"reason": "x"})
        assert _issue(admin, b, invoice_number="1/2026").json()["detail"]["problems"] == ["invoice_number_used"]
        assert _issue(admin, b, invoice_number="2/2026").json()["number"] == "2/2026"
    finally:
        superadmin_client.delete(f"{API}/clients/{client['id']}")


def test_shipping_issues_the_invoice_and_taking_it_back_stornoes_it(warehouse):
    _, admin = warehouse
    order = _order(admin, admin, _customer(admin))
    oid = order["id"]
    assert _issue(admin, oid).status_code == 409  # not shipped yet
    assert "NACRT" in _doc(admin, oid, "delivery").json()["html"]
    shipped = _ship(admin, order)
    assert shipped["invoice_id"] and shipped["delivery_number"].startswith("OTP/")
    inv = admin.get(f"{API}/invoices", params={"q": shipped["invoice_number"]}).json()[0]
    assert inv["grand"] == 460.0 and inv["source"] == "shipment"  # by the packed quantity
    r = admin.post(f"{API}/orders/{oid}/status", json={"status": "in_progress", "note": "ispravka"})
    assert r.json()["invoice_number"] is None and r.json()["invoice_id"] is None
    old = admin.get(f"{API}/invoices", params={"q": shipped["invoice_number"]}).json()[0]
    assert old["status"] == "storno" and old["storno_reason"] == "ispravka"
    # the admin corrects what was packed and ships again: the new invoice goes by the new quantity
    admin.patch(f"{API}/orders/{oid}/items", json={"items": [{"product_id": i["product_id"], "picked_qty": 1} for i in order["items"]]})
    again = admin.post(f"{API}/orders/{oid}/status", json={"status": "shipped"}).json()
    assert admin.get(f"{API}/invoices", params={"q": again["invoice_number"]}).json()[0]["grand"] == 230.0
    assert again["invoice_number"] not in (None, shipped["invoice_number"])
    assert again["delivery_number"] == shipped["delivery_number"]


def test_a_stornoed_invoice_of_a_shipped_order_is_issued_again(warehouse):
    _, admin = warehouse
    shipped = _ship(admin, _order(admin, admin, _customer(admin)))
    admin.post(f"{API}/invoices/{shipped['invoice_id']}/storno", json={"reason": "pogrešan rok"})
    assert shipped["id"] in [o["id"] for o in admin.get(f"{API}/invoices/waiting").json()]
    r = _issue(admin, shipped["id"])
    assert r.status_code == 200 and r.json()["number"] != shipped["invoice_number"] and r.json()["grand"] == 460.0


def test_delivery_note(warehouse, plain):
    _, admin = warehouse
    order = _order(admin, admin, _customer(admin))
    info = {"address": "Magacin kupca 7, Zemun", "carrier": "Prevoz DOO, PIB 100000001", "vehicle": "BG-123-AA", "driver": "Petar Petrović"}
    assert admin.put(f"{API}/orders/{order['id']}/delivery", json=info).status_code == 409  # nobody packs it yet
    _ship(admin, order)
    assert admin.put(f"{API}/orders/{order['id']}/delivery", json=info).status_code == 200
    html = _doc(admin, order["id"], "delivery").json()["html"]
    for text in (*info.values(), "Bulevar 1, 11000 Beograd", "Matični broj: 20869500", "Robu primio/la", "OTP/", "EAN kod", order["items"][0]["barcode"], "<svg"):
        assert text in html, text
    assert "NACRT" not in html and "RSD" not in html
    # Without the warehouse module the delivery note is made by hand, from the ordered quantities.
    _, admin = plain
    oid = _order(admin, admin, _customer(admin))["id"]
    assert "NACRT" in _doc(admin, oid, "delivery").json()["html"]
    assert admin.put(f"{API}/orders/{oid}/delivery", json={}).json()["delivery_number"].startswith("OTP/")
    assert "NACRT" not in _doc(admin, oid, "delivery").json()["html"]


def test_roles(superadmin_client, plain, warehouse):
    _, admin = plain
    r = admin.post(f"{API}/users", json={"email": f"test-fa-op-{uuid.uuid4().hex[:8]}@easyorder.dev", "name": "TEST rep", "role": "operator"})
    rep = activate_invited_user(r.json()["email"], r.json()["temporary_password"])
    customer = _customer(admin)
    own, other = _order(rep, admin, customer)["id"], _order(admin, admin, customer)["id"]
    assert _issue(rep, own).status_code == 403
    assert _doc(rep, own, "invoice").status_code == 404
    order_html = _doc(rep, own, "order").json()["html"]
    assert "Narudžbenica nije faktura" in order_html and "690,00" not in order_html and "PDV" not in order_html
    _issue(admin, own)
    assert _doc(rep, own, "invoice").status_code == 200
    assert _doc(rep, other, "order").status_code == 404
    assert rep.get(f"{API}/invoices").status_code == 403 and rep.get(f"{API}/invoices/export").status_code == 403
    foreign = warehouse[1]
    inv = admin.get(f"{API}/orders/{own}").json()["invoice_id"]
    assert foreign.get(f"{API}/invoices/{inv}/document").status_code == 404
    assert foreign.post(f"{API}/invoices/{inv}/storno", json={"reason": "x"}).status_code == 404
    assert _doc(foreign, own, "order").status_code == 404


def test_list_and_excel_export(superadmin_client):
    client, admin = _world(superadmin_client)
    try:
        good, formula = _customer(admin), _customer(admin, name="=1+1 TEST_Fa")
        first = _issue(admin, _order(admin, admin, good)["id"]).json()
        second = _issue(admin, _order(admin, admin, formula, rates=(20,))["id"]).json()
        admin.post(f"{API}/invoices/{second['id']}/storno", json={"reason": "greška"})
        r = admin.get(f"{API}/invoices", params={"limit": 1})
        assert r.headers["X-Total-Count"] == "2" and [i["number"] for i in r.json()] == [second["number"]]
        assert [i["id"] for i in admin.get(f"{API}/invoices", params={"status": "issued"}).json()] == [first["id"]]
        tomorrow = (date.today() + timedelta(days=2)).isoformat()
        assert admin.get(f"{API}/invoices", params={"from_date": tomorrow}).json() == []
        r = admin.get(f"{API}/invoices/export")
        assert r.status_code == 200
        ws = load_workbook(io.BytesIO(r.content)).active
        rows = [dict(zip([c.value for c in ws[1]], [c.value for c in row])) for row in ws.iter_rows(min_row=2)]
        assert [x["Broj fakture"] for x in rows] == [first["number"], second["number"], "Ukupno bez storniranih"]
        assert (rows[0]["Osnovica 20%"], rows[0]["PDV 20%"], rows[0]["Osnovica 10%"], rows[0]["PDV 10%"]) == (300, 60, 300, 30)
        assert rows[1]["Status"] == "Stornirana" and rows[1]["Kupac"] == "=1+1 TEST_Fa"
        assert ws.cell(row=3, column=5).data_type == "s"
        assert rows[2]["Ukupno"] == 690  # the stornoed one is not in the total
    finally:
        superadmin_client.delete(f"{API}/clients/{client['id']}")


def test_migration_gives_old_orders_their_invoice(monkeypatch):
    """Orders numbered before the `invoices` collection: shipped = issued, taken back = stornoed and free for a new number."""
    mongomock_motor = pytest.importorskip("mongomock_motor")
    import asyncio

    import server

    async def run():
        db = mongomock_motor.AsyncMongoMockClient()["migration"]
        monkeypatch.setattr(server, "db", db)
        await db.clients.insert_one({"id": "c", "name": "Firma", "vat_payer": False})
        line = {"product_id": "p", "name": "P", "price_no_vat": 100, "vat_rate": 20, "ordered_qty": 1, "picked_qty": 1}
        base = {"client_id": "c", "customer_id": "k", "customer_name": "Kupac", "items": [line], "shipped_at": "2026-10-20T09:00:00+00:00",
                "invoiced_at": "2026-10-20T09:00:00+00:00", "created_at": "2026-10-19T09:00:00+00:00"}
        await db.orders.insert_many([
            {**base, "id": "a", "status": "shipped", "invoice_number": "A/1"},
            {**base, "id": "b", "status": "in_progress", "invoice_number": "A/2"},
            {**base, "id": "d", "status": "new", "invoice_number": "A/3", "shipped_at": None},
        ])
        await server._migrate_invoices()
        await server._migrate_invoices()  # once only
        docs = {d["order_id"]: d async for d in db.invoices.find({})}
        orders = {o["id"]: o async for o in db.orders.find({})}
        return docs, orders

    docs, orders = asyncio.run(run())
    assert set(docs) == {"a", "b"}
    assert docs["a"]["status"] == "issued" and docs["a"]["grand"] == 120.0 and orders["a"]["invoice_id"] == docs["a"]["id"]
    assert docs["a"]["issue_date"] == "2026-10-20"
    assert docs["b"]["status"] == "storno" and orders["b"]["invoice_number"] is None and orders["b"]["invoice_id"] is None
    assert orders["d"]["invoice_number"] == "A/3"
