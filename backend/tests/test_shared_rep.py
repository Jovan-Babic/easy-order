"""A sales rep working for several clients (one account, one password): picking the client, keeping every client's
data apart, what an admin may change, and the combined visit list. Plan: .claude/DOCS/PLAN_KOMERCIJALISTA_VISE_FIRMI.md"""
import uuid
from datetime import date

import pytest
import requests

from helpers import API, TEST_PASSWORD, activate_invited_user, login

SHARED_LOCKED = "This sales rep's details cannot be changed right now - contact support"


class S:
    clients = []


def _client(sa, modules=("visits",)):
    suffix = uuid.uuid4().hex[:8]
    email = f"test-shr-{suffix}@easyorder.dev"
    r = sa.post(f"{API}/clients", json={"name": f"TEST_Shr_{suffix}", "admin_name": "TEST Shr", "admin_email": email, "modules": list(modules)})
    assert r.status_code == 200, r.text
    S.clients.append(r.json()["client"]["id"])
    return r.json()["client"], activate_invited_user(email, r.json()["temporary_password"])


def _session(token):
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json", "Authorization": f"Bearer {token}"})
    return s


def _switch(session, client_id):
    r = session.post(f"{API}/auth/switch-client", json={"client_id": client_id})
    return r


def _as(client_id):
    """A fresh session of the shared rep working for `client_id`."""
    s = login(S.email, TEST_PASSWORD)
    r = _switch(s, client_id)
    assert r.status_code == 200, r.text
    return _session(r.json()["access_token"])


@pytest.fixture(scope="module", autouse=True)
def world(superadmin_client):
    S.a, S.admin_a = _client(superadmin_client)
    S.b, S.admin_b = _client(superadmin_client)
    S.email = f"test-shr-rep-{uuid.uuid4().hex[:6]}@easyorder.dev"
    r = S.admin_a.post(f"{API}/users", json={"email": S.email, "name": "TEST Marko", "role": "operator", "phone": "060 111"})
    assert r.status_code == 200, r.text
    S.rep_id = r.json()["id"]
    activate_invited_user(S.email, r.json()["temporary_password"])
    # the second client adds the same email: no new account, no password, same answer shape as an invite
    r = S.admin_b.post(f"{API}/users", json={"email": S.email.upper(), "name": "TEST Marko (B)", "role": "operator"})
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["id"] == S.rep_id and body["client_id"] == S.b["id"] and body["name"] == "TEST Marko (B)"
    assert body["temporary_password"] is None and "invite_sent" in body
    # some data in each client
    S.cust_a = S.admin_a.post(f"{API}/customers", json={"name": "TEST_Shr_KupacA"}).json()
    S.cust_b = S.admin_b.post(f"{API}/customers", json={"name": "TEST_Shr_KupacB"}).json()
    S.prod_a = S.admin_a.post(f"{API}/products", json={"name": "TEST_Shr_ArtA", "price_no_vat": 10, "vat_rate": 20}).json()
    S.prod_b = S.admin_b.post(f"{API}/products", json={"name": "TEST_Shr_ArtB", "price_no_vat": 20, "vat_rate": 20}).json()
    yield
    for cid in S.clients:
        superadmin_client.delete(f"{API}/clients/{cid}")


def test_login_lists_the_clients_and_keeps_the_reps_own_name():
    r = requests.post(f"{API}/auth/login", json={"email": S.email, "password": TEST_PASSWORD})
    assert r.status_code == 200, r.text
    user = r.json()["user"]
    assert [c["id"] for c in user["clients"]] == [S.a["id"], S.b["id"]]
    assert all(c["available"] for c in user["clients"])
    assert user["client_id"] in (S.a["id"], S.b["id"])
    assert user["name"] == "TEST Marko"  # the rep's own name, not the one client B gave them
    me = _as(S.b["id"]).get(f"{API}/auth/me").json()
    assert me["client_id"] == S.b["id"] and me["client_name"] == S.b["name"] and me["name"] == "TEST Marko"
    # the last client used is where the next sign-in starts
    again = requests.post(f"{API}/auth/login", json={"email": S.email, "password": TEST_PASSWORD}).json()["user"]
    assert again["client_id"] == S.b["id"]


def test_each_client_sees_only_its_own_data():
    rep_a, rep_b = _as(S.a["id"]), _as(S.b["id"])
    names_a = {c["name"] for c in rep_a.get(f"{API}/customers").json()}
    names_b = {c["name"] for c in rep_b.get(f"{API}/customers").json()}
    assert "TEST_Shr_KupacA" in names_a and "TEST_Shr_KupacB" not in names_a
    assert "TEST_Shr_KupacB" in names_b and "TEST_Shr_KupacA" not in names_b
    assert {p["name"] for p in rep_a.get(f"{API}/products").json()} == {"TEST_Shr_ArtA"}
    # an order goes to the selected client and carries the name that client knows the rep by
    order_b = rep_b.post(f"{API}/orders", json={"customer_id": S.cust_b["id"], "items": [{"product_id": S.prod_b["id"], "ordered_qty": 2}]})
    assert order_b.status_code == 200, order_b.text
    assert order_b.json()["client_id"] == S.b["id"] and order_b.json()["created_by_name"] == "TEST Marko (B)"
    order_a = rep_a.post(f"{API}/orders", json={"customer_id": S.cust_a["id"], "items": [{"product_id": S.prod_a["id"], "ordered_qty": 1}]}).json()
    assert order_a["created_by_name"] == "TEST Marko"
    # another client's customer / product is refused
    assert rep_a.post(f"{API}/orders", json={"customer_id": S.cust_b["id"], "items": [{"product_id": S.prod_a["id"], "ordered_qty": 1}]}).status_code in (400, 404)
    ids_a = {o["id"] for o in rep_a.get(f"{API}/orders").json()}
    ids_b = {o["id"] for o in rep_b.get(f"{API}/orders").json()}
    assert order_a["id"] in ids_a and order_b.json()["id"] not in ids_a
    assert order_b.json()["id"] in ids_b and order_a["id"] not in ids_b
    assert rep_a.get(f"{API}/orders/{order_b.json()['id']}").status_code == 404
    # the admins see only their own orders
    assert order_b.json()["id"] not in {o["id"] for o in S.admin_a.get(f"{API}/orders").json()}


def test_switching_and_the_client_header():
    s = login(S.email, TEST_PASSWORD)
    assert _switch(s, str(uuid.uuid4())).status_code == 404  # not one of the rep's clients
    rep = _as(S.a["id"])
    r = rep.get(f"{API}/customers", headers={"X-Client-Id": "not-a-client"})
    assert r.status_code == 401
    r = rep.get(f"{API}/customers", headers={"X-Client-Id": S.b["id"]})
    assert {c["name"] for c in r.json()} >= {"TEST_Shr_KupacB"}
    # a plain account ignores the header
    assert S.admin_a.get(f"{API}/customers", headers={"X-Client-Id": S.b["id"]}).status_code == 200
    assert "TEST_Shr_KupacB" not in {c["name"] for c in S.admin_a.get(f"{API}/customers", headers={"X-Client-Id": S.b["id"]}).json()}


def test_what_an_admin_may_change():
    rows_b = {u["id"]: u for u in S.admin_b.get(f"{API}/users").json()}
    rows_a = {u["id"]: u for u in S.admin_a.get(f"{API}/users").json()}
    assert rows_b[S.rep_id]["name"] == "TEST Marko (B)" and rows_b[S.rep_id]["client_id"] == S.b["id"]
    assert rows_a[S.rep_id]["name"] == "TEST Marko"
    assert "clients" not in rows_b[S.rep_id] or rows_b[S.rep_id]["clients"] is None  # nothing says there is another client
    # the name is per client
    r = S.admin_b.put(f"{API}/users/{S.rep_id}", json={"name": "TEST Marko Beograd", "phone": "060 111", "active": True, "role": "operator"})
    assert r.status_code == 200, r.text
    assert r.json()["name"] == "TEST Marko Beograd"
    assert {u["id"]: u for u in S.admin_a.get(f"{API}/users").json()}[S.rep_id]["name"] == "TEST Marko"
    # account details are not theirs to change
    for body in ({"phone": "061 999"}, {"role": "warehouse"}, {"password": "Nova12345"}):
        r = S.admin_b.put(f"{API}/users/{S.rep_id}", json=body)
        assert r.status_code == 403 and r.json()["detail"] == SHARED_LOCKED, (body, r.text)
    r = S.admin_b.post(f"{API}/users/{S.rep_id}/reset-password")
    assert r.status_code == 403 and r.json()["detail"] == SHARED_LOCKED
    # adding the same email again, or an email of an admin, stays "in use"
    assert S.admin_b.post(f"{API}/users", json={"email": S.email, "name": "X", "role": "operator"}).json()["detail"] == "Email already in use"
    admin_a_email = S.admin_a.get(f"{API}/auth/me").json()["email"]
    assert S.admin_b.post(f"{API}/users", json={"email": admin_a_email, "name": "X", "role": "operator"}).status_code == 400
    # a shared account can't become a warehouse worker when added either
    assert S.admin_b.post(f"{API}/users", json={"email": S.email, "name": "X", "role": "warehouse"}).status_code == 400


def test_deactivate_in_one_client_only(superadmin_client):
    rep_b = _as(S.b["id"])
    assert S.admin_b.put(f"{API}/users/{S.rep_id}", json={"active": False}).status_code == 200
    assert rep_b.get(f"{API}/customers").status_code == 401
    login_user = requests.post(f"{API}/auth/login", json={"email": S.email, "password": TEST_PASSWORD}).json()["user"]
    assert login_user["client_id"] == S.a["id"]
    assert {c["id"]: c["available"] for c in login_user["clients"]} == {S.a["id"]: True, S.b["id"]: False}
    s = login(S.email, TEST_PASSWORD)
    assert _switch(s, S.b["id"]).status_code == 403
    assert s.get(f"{API}/customers").status_code == 200  # client A still works
    assert {u["id"]: u for u in S.admin_a.get(f"{API}/users").json()}[S.rep_id]["active"] is True
    assert {u["id"]: u for u in S.admin_b.get(f"{API}/users").json()}[S.rep_id]["active"] is False
    # the superadmin's list shows both clients of the account
    row = next(u for u in superadmin_client.get(f"{API}/users").json() if u["id"] == S.rep_id)
    assert {c["client_id"]: c["active"] for c in row["clients"]} == {S.a["id"]: True, S.b["id"]: False}
    assert S.admin_b.put(f"{API}/users/{S.rep_id}", json={"active": True}).status_code == 200
    assert _switch(login(S.email, TEST_PASSWORD), S.b["id"]).status_code == 200


def test_routes_and_combined_visit_list():
    today = date.today().isoformat()
    for admin, cust in ((S.admin_a, S.cust_a), (S.admin_b, S.cust_b)):
        r = admin.post(f"{API}/visits/routes", json={"user_id": S.rep_id, "date": today, "items": [{"customer_id": cust["id"], "per_month": 4}]})
        assert r.status_code == 200, r.text
    # the admin of B sees the rep under B's name in its route list
    stops = S.admin_b.get(f"{API}/visits/routes").json()
    assert stops[0]["user_name"] == "TEST Marko Beograd"
    rep_a = _as(S.a["id"])
    # the per-client plan stays per client
    assert {v["customer_name"] for v in rep_a.get(f"{API}/visits/plan", params={"from": today, "to": today}).json()} == {"TEST_Shr_KupacA"}
    mine = rep_a.get(f"{API}/visits/my-plan", params={"from": today, "to": today})
    assert mine.status_code == 200, mine.text
    by_client = {v["client_id"]: v for v in mine.json()}
    assert set(by_client) == {S.a["id"], S.b["id"]}
    assert by_client[S.b["id"]]["client_name"] == S.b["name"]
    # the visit of client B is marked from the session of client A, naming B in the header
    vb = by_client[S.b["id"]]
    assert rep_a.post(f"{API}/visits/{vb['id']}/done", json={}).status_code == 404
    r = rep_a.post(f"{API}/visits/{vb['id']}/done", json={"note": "ok"}, headers={"X-Client-Id": S.b["id"]})
    assert r.status_code == 200, r.text
    statuses = {v["client_id"]: v["status"] for v in rep_a.get(f"{API}/visits/my-plan", params={"from": today, "to": today}).json()}
    assert statuses == {S.a["id"]: "planned", S.b["id"]: "done"}
    # the client picker counts today's visits
    clients = {c["id"]: c for c in rep_a.get(f"{API}/auth/me").json()["clients"]}
    assert clients[S.a["id"]]["visits_today"] == 1 and clients[S.b["id"]]["visits_today"] == 1
    # admins can't use the combined list
    assert S.admin_a.get(f"{API}/visits/my-plan", params={"from": today, "to": today}).status_code == 403


def test_seats_count_in_every_client():
    used = {r["role"]: r["used"] for r in S.admin_b.get(f"{API}/clients/me/seats").json()["seats"]}
    assert used["operator"] >= 1


def test_removing_from_one_client_keeps_the_account(superadmin_client):
    # B has an order of the rep: deleting is refused, as for any user with orders
    assert S.admin_b.delete(f"{API}/users/{S.rep_id}").status_code == 409
    # a third client adds and removes the rep: the account goes back to A + B
    _, admin_c = _client(superadmin_client)
    r = admin_c.post(f"{API}/users", json={"email": S.email, "name": "TEST Marko C", "role": "operator"})
    assert r.status_code == 200, r.text
    assert len(requests.post(f"{API}/auth/login", json={"email": S.email, "password": TEST_PASSWORD}).json()["user"]["clients"]) == 3
    assert admin_c.delete(f"{API}/users/{S.rep_id}").status_code == 200
    assert S.rep_id not in {u["id"] for u in admin_c.get(f"{API}/users").json()}
    user = requests.post(f"{API}/auth/login", json={"email": S.email, "password": TEST_PASSWORD}).json()["user"]
    assert [c["id"] for c in user["clients"]] == [S.a["id"], S.b["id"]]


def test_one_client_left_is_a_plain_account_again(superadmin_client):
    _, admin_d = _client(superadmin_client)
    email = f"test-shr-solo-{uuid.uuid4().hex[:6]}@easyorder.dev"
    r = S.admin_a.post(f"{API}/users", json={"email": email, "name": "TEST Solo", "role": "operator"})
    rep_id = r.json()["id"]
    activate_invited_user(email, r.json()["temporary_password"])
    assert admin_d.post(f"{API}/users", json={"email": email, "name": "TEST Solo D", "role": "operator"}).status_code == 200
    assert admin_d.delete(f"{API}/users/{rep_id}").status_code == 200
    user = requests.post(f"{API}/auth/login", json={"email": email, "password": TEST_PASSWORD}).json()["user"]
    assert user.get("clients") is None and user["client_id"] == S.a["id"]
    # plain again: the admin of A edits the account as before
    assert S.admin_a.put(f"{API}/users/{rep_id}", json={"phone": "062 000"}).status_code == 200
