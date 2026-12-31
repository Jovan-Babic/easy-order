"""Phase 4 of RBAC_PLAN.md: per-client invoice settings and invoice numbers."""
import uuid
from datetime import datetime
from zoneinfo import ZoneInfo

import pytest

from helpers import API, activate_invited_user


YEAR = datetime.now(ZoneInfo("Europe/Belgrade")).year


class S:
    pass


def _client_payload(**extra):
    suffix = uuid.uuid4().hex[:8]
    return {
        "name": f"TEST_INV_Client_{suffix}",
        "admin_name": "TEST inv admin",
        "admin_email": f"test-inv-{suffix}@easyorder.dev",
        **extra,
    }


def _make_client(superadmin_client, **extra):
    payload = _client_payload(**extra)
    r = superadmin_client.post(f"{API}/clients", json=payload)
    assert r.status_code == 200, r.text
    body = r.json()
    admin = activate_invited_user(payload["admin_email"], body["temporary_password"])
    return body["client"], admin


def _flow(admin, qty=5):
    """Create an order as admin, pack it fully and ship it. Returns the shipped response."""
    prod = admin.post(f"{API}/products", json={"name": "TEST_INV_P", "price_no_vat": 10}).json()
    cust = admin.post(f"{API}/customers", json={"name": "TEST_INV_C"}).json()
    o = admin.post(f"{API}/orders", json={"customer_id": cust["id"], "items": [{"product_id": prod["id"], "ordered_qty": qty}]}).json()
    admin.post(f"{API}/orders/{o['id']}/status", json={"status": "in_progress"})
    admin.patch(f"{API}/orders/{o['id']}/items", json={"items": [{"product_id": prod["id"], "picked_qty": qty}]})
    return o["id"]


def _ship(admin, oid, **extra):
    return admin.post(f"{API}/orders/{oid}/status", json={"status": "shipped", **extra})


class TestClientSettings:
    def test_invalid_prefix_rejected(self, superadmin_client):
        r = superadmin_client.post(f"{API}/clients", json=_client_payload(invoice_prefix="bad prefix!"))
        assert r.status_code == 400

    def test_prefix_uppercased_and_me_endpoint(self, superadmin_client):
        client, admin = _make_client(
            superadmin_client, invoice_prefix="abc", registration_number="20869500", bank_account="160-1-00", logo=""
        )
        assert client["invoice_prefix"] == "ABC" and client["invoice_next_seq"] == 1
        me = admin.get(f"{API}/clients/me")
        assert me.status_code == 200
        assert me.json()["registration_number"] == "20869500" and me.json()["bank_account"] == "160-1-00"

    def test_admin_sets_own_numbering(self, superadmin_client):
        client, admin = _make_client(superadmin_client)
        oid = _flow(admin)
        assert _ship(admin, oid).status_code == 400  # no prefix yet
        url = f"{API}/clients/me/invoicing"
        assert admin.put(url, json={"invoice_prefix": ""}).status_code == 400
        assert admin.put(url, json={"invoice_prefix": "a b"}).status_code == 400
        r = admin.put(url, json={"invoice_prefix": "ab", "invoice_next_seq": 58})
        assert r.status_code == 200 and r.json()["invoice_prefix"] == "AB" and r.json()["name"] == client["name"]
        assert _ship(admin, oid).json()["invoice_number"] == f"AB/0058/{YEAR}"
        # a number that is already taken can't be given again
        assert admin.put(url, json={"invoice_prefix": "AB", "invoice_next_seq": 58}).status_code == 400
        r = admin.put(url, json={"invoice_numbering": "manual"}).json()
        assert r["invoice_numbering"] == "manual" and r["invoice_prefix"] == "AB"
        assert superadmin_client.put(url, json={"invoice_prefix": "X"}).status_code == 403

    def test_only_the_admin_sets_numbering(self, superadmin_client):
        _, admin = _make_client(superadmin_client)
        email = f"test-inv-wh-{uuid.uuid4().hex[:8]}@easyorder.dev"
        temp = admin.post(f"{API}/users", json={"name": "TEST wh", "email": email, "role": "warehouse"}).json()["temporary_password"]
        wh = activate_invited_user(email, temp)
        assert wh.put(f"{API}/clients/me/invoicing", json={"invoice_prefix": "X"}).status_code == 403

    def test_superadmin_has_no_own_client(self, superadmin_client):
        assert superadmin_client.get(f"{API}/clients/me").status_code == 404

    def test_admin_cannot_edit_client(self, superadmin_client):
        client, admin = _make_client(superadmin_client, invoice_prefix="ABC")
        r = admin.put(f"{API}/clients/{client['id']}", json={"name": "x"})
        assert r.status_code == 403

    def test_logo_upload_is_superadmin_only(self, superadmin_client):
        _, admin = _make_client(superadmin_client, invoice_prefix="ABC")
        r = admin.post(f"{API}/upload-image", params={"kind": "client_logo"}, files={"file": ("x.png", b"x", "image/png")},
                       headers={"Content-Type": None})
        assert r.status_code == 403


class TestAutoNumbering:
    def test_sequence_continues_and_starts_at_next_seq(self, superadmin_client):
        client, admin = _make_client(superadmin_client, invoice_prefix="ABC", invoice_next_seq=41)
        assert client["invoice_next_seq"] == 41
        first = _ship(admin, _flow(admin))
        assert first.status_code == 200, first.text
        assert first.json()["invoice_number"] == f"ABC/0041/{YEAR}" and first.json()["invoice_seq"] == 41
        second = _ship(admin, _flow(admin))
        assert second.json()["invoice_number"] == f"ABC/0042/{YEAR}"
        cur = superadmin_client.get(f"{API}/clients/{client['id']}").json()
        assert cur["invoice_next_seq"] == 43

    def test_counter_only_goes_up(self, superadmin_client):
        client, admin = _make_client(superadmin_client, invoice_prefix="ABC", invoice_next_seq=10)
        cur = superadmin_client.get(f"{API}/clients/{client['id']}").json()
        r = superadmin_client.put(f"{API}/clients/{client['id']}", json={**cur, "invoice_next_seq": 5})
        assert r.status_code == 400
        r = superadmin_client.put(f"{API}/clients/{client['id']}", json={**cur, "invoice_next_seq": 20})
        assert r.status_code == 200 and r.json()["invoice_next_seq"] == 20

    def test_no_prefix_blocks_shipping_and_burns_nothing(self, superadmin_client):
        client, admin = _make_client(superadmin_client)
        oid = _flow(admin)
        r = _ship(admin, oid)
        assert r.status_code == 400
        cur = superadmin_client.get(f"{API}/clients/{client['id']}").json()
        assert cur["invoice_next_seq"] == 1
        superadmin_client.put(f"{API}/clients/{client['id']}", json={**cur, "invoice_prefix": "ZZ"})
        assert _ship(admin, oid).json()["invoice_number"] == f"ZZ/0001/{YEAR}"

    def test_rejected_orders_do_not_use_numbers(self, superadmin_client):
        _, admin = _make_client(superadmin_client, invoice_prefix="ABC")
        oid = _flow(admin)
        admin.post(f"{API}/orders/{oid}/status", json={"status": "rejected", "note": "x"})
        assert _ship(admin, _flow(admin)).json()["invoice_number"] == f"ABC/0001/{YEAR}"

    def test_reship_after_override_gets_a_new_number(self, superadmin_client):
        """Taking a shipped order back stornoes its invoice; the next shipment is a new invoice with a new number."""
        _, admin = _make_client(superadmin_client, invoice_prefix="ABC")
        oid = _flow(admin)
        assert _ship(admin, oid).json()["invoice_number"] == f"ABC/0001/{YEAR}"
        back = admin.post(f"{API}/orders/{oid}/status", json={"status": "in_progress", "note": "ispravka"})
        assert back.status_code == 200 and back.json()["invoice_number"] is None
        again = _ship(admin, oid)
        assert again.json()["invoice_number"] == f"ABC/0002/{YEAR}"
        assert _ship(admin, _flow(admin)).json()["invoice_number"] == f"ABC/0003/{YEAR}"

    def test_invoice_date_is_set_with_the_number(self, superadmin_client):
        """The invoice date comes with the number, so numbers and dates run in the same order."""
        _, admin = _make_client(superadmin_client, invoice_prefix="ABC")
        oid = _flow(admin)
        before = admin.get(f"{API}/orders/{oid}").json()
        assert before["invoiced_at"] is None
        first = _ship(admin, oid).json()
        assert first["invoiced_at"] and first["invoiced_at"] == first["shipped_at"]
        admin.post(f"{API}/orders/{oid}/status", json={"status": "in_progress", "note": "ispravka"})
        again = _ship(admin, oid).json()
        assert again["invoiced_at"] == again["shipped_at"] and again["invoiced_at"] > first["invoiced_at"]
        assert again["shipped_at"] >= first["shipped_at"]
        later = _ship(admin, _flow(admin)).json()
        assert later["invoice_number"] == f"ABC/0003/{YEAR}" and later["invoiced_at"] >= again["invoiced_at"]

    def test_manual_number_gets_an_invoice_date_too(self, superadmin_client):
        _, admin = _make_client(superadmin_client, invoice_numbering="manual")
        r = _ship(admin, _flow(admin), invoice_number="M-1")
        assert r.status_code == 200 and r.json()["invoiced_at"]


class TestManualNumbering:
    def test_manual_requires_unique_number(self, superadmin_client):
        _, admin = _make_client(superadmin_client, invoice_numbering="manual")
        a, b = _flow(admin), _flow(admin)
        assert _ship(admin, a).status_code == 400  # number required
        ok = _ship(admin, a, invoice_number="2026-001")
        assert ok.status_code == 200 and ok.json()["invoice_number"] == "2026-001"
        assert ok.json()["invoice_seq"] is None
        dup = _ship(admin, b, invoice_number="2026-001")
        assert dup.status_code == 409
        assert _ship(admin, b, invoice_number="2026-002").status_code == 200

    def test_same_number_allowed_in_another_client(self, superadmin_client):
        _, admin1 = _make_client(superadmin_client, invoice_numbering="manual")
        _, admin2 = _make_client(superadmin_client, invoice_numbering="manual")
        assert _ship(admin1, _flow(admin1), invoice_number="1").status_code == 200
        assert _ship(admin2, _flow(admin2), invoice_number="1").status_code == 200


def test_a_new_year_starts_from_one(monkeypatch):
    """The endless series is taken over by the year it was last used in; 1 January starts a new one."""
    mongomock_motor = pytest.importorskip("mongomock_motor")
    import asyncio
    from datetime import date

    import server

    async def run():
        db = mongomock_motor.AsyncMongoMockClient()["yearly"]
        monkeypatch.setattr(server, "db", db)
        await db.clients.insert_many([{"id": "c", "invoice_prefix": "SL"}, {"id": "n", "invoice_prefix": "NN"}])
        await db.counters.insert_many([{"_id": "invoice:c", "seq": 7}, {"_id": "delivery:c", "seq": 9}, {"_id": "invoice:n", "seq": 41},
                                       {"_id": "proforma:2026", "seq": 3}])
        await db.invoices.insert_one({"client_id": "c", "number": "SL/0007", "issue_date": "2026-12-30"})
        out = []

        async def draw(client_id):
            out.append((await server._assign_invoice_number({"client_id": client_id}, None))["invoice_number"])

        monkeypatch.setattr(server, "_belgrade_today", lambda: date(2026, 12, 31))
        await server._migrate_yearly_counters()
        await server._migrate_yearly_counters()
        await draw("c")
        await draw("n")
        monkeypatch.setattr(server, "_belgrade_today", lambda: date(2027, 1, 1))
        await draw("c")
        await draw("c")
        return out, {c["_id"]: c["seq"] async for c in db.counters.find({})}

    out, counters = asyncio.run(run())
    assert out == ["SL/0008/2026", "NN/0042/2026", "SL/0001/2027", "SL/0002/2027"]
    assert counters["delivery:c:2026"] == 9 and counters["proforma:2026"] == 3 and "invoice:c" not in counters
