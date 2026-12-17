"""Routes (PLAN_OBILASCI.md V3, the admin's plan): a customer goes on one sales rep's route from a day on,
1 / 2 / 4 times a month; the route days are computed, a visit document is written when the day is marked."""
import uuid
from datetime import timedelta

import pytest

from helpers import API, activate_invited_user
from test_visits import _client_with_visits, _rep, _today, S as VS


class S:
    pass


def _d(n):
    return (_today() + timedelta(days=n)).isoformat()


@pytest.fixture(scope="module", autouse=True)
def world(superadmin_client):
    S.client, S.admin = _client_with_visits(superadmin_client)
    S.rep1_id, S.rep1 = _rep(S.admin, "route1")
    S.rep2_id, S.rep2 = _rep(S.admin, "route2")
    S.zone = S.admin.post(f"{API}/zones", json={"name": "Centar"}).json()
    S.c = [S.admin.post(f"{API}/customers", json={"name": f"TEST_Route_{i}"}).json() for i in range(5)]
    yield
    for cid in VS.clients:
        superadmin_client.delete(f"{API}/clients/{cid}")


def _route(user_id, day, items, session=None):
    return (session or S.admin).post(f"{API}/visits/routes", json={"user_id": user_id, "date": day, "items": items})


def _plan(session, start, days, **params):
    q = "&".join(f"{k}={v}" for k, v in params.items())
    return session.get(f"{API}/visits/plan?from={start}&to={_d(days)}&{q}").json()


def test_route_days_follow_the_visits_a_month():
    r = _route(S.rep1_id, _d(1), [
        {"customer_id": S.c[0]["id"], "per_month": 4}, {"customer_id": S.c[1]["id"], "per_month": 2},
        {"customer_id": S.c[2]["id"], "per_month": 1},
    ])
    assert r.status_code == 200, r.text
    assert {row["customer_id"]: row["weekday"] for row in r.json()}[S.c[0]["id"]] == (_today() + timedelta(days=1)).weekday()
    plan = _plan(S.rep1, _d(0), 57)
    days = {}
    for v in plan:
        days.setdefault(v["customer_id"], []).append(v["date"])
    assert days[S.c[0]["id"]] == [_d(1 + 7 * i) for i in range(9)]  # every week
    assert days[S.c[1]["id"]] == [_d(1 + 14 * i) for i in range(5)]  # every 2 weeks
    assert days[S.c[2]["id"]] == [_d(1), _d(29), _d(57)]  # every 4 weeks
    assert all(v["status"] == "planned" and v["per_month"] in (1, 2, 4) for v in plan)
    assert not any(v["date"] < _d(1) for v in plan)  # nothing before the first day
    # the admin sees the same plan of that rep; the other rep sees nothing of it
    assert len(_plan(S.admin, _d(0), 57, user_id=S.rep1_id)) == len(plan)
    assert _plan(S.rep2, _d(0), 57) == []


def test_only_the_admin_makes_routes_and_a_customer_is_on_one_route():
    assert _route(S.rep1_id, _d(2), [{"customer_id": S.c[3]["id"]}], session=S.rep1).status_code == 403
    taken = _route(S.rep2_id, _d(2), [{"customer_id": S.c[0]["id"]}])
    assert taken.status_code == 409 and taken.json()["detail"].startswith("Customer is already on a route: TEST_Route_0")
    assert _route(S.rep2_id, _d(-1), [{"customer_id": S.c[3]["id"]}]).status_code == 400  # past
    assert _route(S.rep2_id, _d(2), [{"customer_id": S.c[3]["id"], "per_month": 3}]).status_code == 422
    assert _route(S.admin.get(f"{API}/auth/me").json()["id"], _d(2), [{"customer_id": S.c[3]["id"]}]).status_code == 404  # not a rep
    assert _route(S.rep2_id, _d(2), [{"customer_id": str(uuid.uuid4())}]).status_code == 404
    ok = _route(S.rep2_id, _d(2), [{"customer_id": S.c[3]["id"]}, {"customer_id": S.c[3]["id"]}])
    assert ok.status_code == 200 and len(ok.json()) == 1 and ok.json()[0]["per_month"] == 4  # default: every week
    everyone = S.admin.get(f"{API}/visits/routes").json()
    assert {r["customer_id"] for r in everyone} >= {S.c[0]["id"], S.c[3]["id"]}
    assert {r["user_id"] for r in S.rep2.get(f"{API}/visits/routes").json()} == {S.rep2_id}


def test_marking_a_route_day_done_or_skipped():
    plan = _plan(S.rep1, _d(0), 8)
    first = next(v for v in plan if v["customer_id"] == S.c[0]["id"])
    assert first["id"].startswith("route:")
    assert S.rep2.post(f"{API}/visits/{first['id']}/done", json={}).status_code == 404  # not their route
    assert S.rep1.post(f"{API}/visits/{first['id']}/skip", json={"note": ""}).status_code == 422  # a note is required
    done = S.rep1.post(f"{API}/visits/{first['id']}/done", json={"note": "ok"})
    assert done.status_code == 200 and done.json()["status"] == "done" and done.json()["route_stop_id"]
    assert S.rep1.post(f"{API}/visits/{first['id']}/done", json={}).status_code == 409  # only once
    again = [v for v in _plan(S.rep1, _d(0), 8) if v["customer_id"] == S.c[0]["id"] and v["date"] == first["date"]]
    assert len(again) == 1 and again[0]["status"] == "done" and not again[0]["id"].startswith("route:")
    second = next(v for v in _plan(S.rep1, _d(0), 8) if v["customer_id"] == S.c[0]["id"] and v["date"] != first["date"])
    skipped = S.rep1.post(f"{API}/visits/{second['id']}/skip", json={"note": "zatvoreno"})
    assert skipped.status_code == 200 and skipped.json()["status"] == "skipped"
    # a day that is not on the route, and route visits are neither moved nor removed
    assert S.rep1.post(f"{API}/visits/route:{first['route_stop_id']}:{_d(2)}/done", json={}).status_code == 404
    third = next(v for v in _plan(S.rep1, _d(9), 20) if v["customer_id"] == S.c[0]["id"])
    assert S.rep1.delete(f"{API}/visits/{third['id']}").status_code == 409
    assert S.rep1.put(f"{API}/visits/{skipped.json()['id']}", json={"date": _d(20)}).status_code == 409


def test_change_frequency_move_and_remove_from_route():
    stop = next(r for r in S.admin.get(f"{API}/visits/routes?user_id={S.rep1_id}").json() if r["customer_id"] == S.c[1]["id"])
    assert S.rep1.put(f"{API}/visits/routes/{stop['id']}", json={"per_month": 4}).status_code == 403
    upd = S.admin.put(f"{API}/visits/routes/{stop['id']}", json={"per_month": 4, "date": _d(3)})
    assert upd.status_code == 200 and upd.json()["per_month"] == 4 and upd.json()["start_date"] == _d(3)
    days = [v["date"] for v in _plan(S.rep1, _d(0), 20) if v["customer_id"] == S.c[1]["id"]]
    assert days == [_d(3), _d(10), _d(17)]
    assert S.admin.delete(f"{API}/visits/routes/{stop['id']}").status_code == 200
    assert not [v for v in _plan(S.rep1, _d(0), 20) if v["customer_id"] == S.c[1]["id"]]
    # free again: may go on another rep's route
    assert _route(S.rep2_id, _d(4), [{"customer_id": S.c[1]["id"], "per_month": 2}]).status_code == 200


def test_visited_now_completes_todays_route_visit():
    r = _route(S.rep1_id, _d(0), [{"customer_id": S.c[4]["id"]}])
    assert r.status_code == 200
    v = S.rep1.post(f"{API}/visits", json={"customer_id": S.c[4]["id"]})
    assert v.status_code == 200 and v.json()["route_stop_id"] == r.json()[0]["id"] and v.json()["date"] == _d(0)
    today = [x for x in _plan(S.rep1, _d(0), 0) if x["customer_id"] == S.c[4]["id"]]
    assert len(today) == 1 and today[0]["status"] == "done"


def test_inactive_customer_drops_out_and_deleting_the_customer_removes_the_stop():
    c = S.admin.post(f"{API}/customers", json={"name": "TEST_Route_tmp"}).json()
    assert _route(S.rep2_id, _d(1), [{"customer_id": c["id"]}]).status_code == 200
    S.admin.put(f"{API}/customers/{c['id']}", json={"name": c["name"], "active": False})
    assert not [v for v in _plan(S.rep2, _d(0), 8) if v["customer_id"] == c["id"]]
    assert S.admin.delete(f"{API}/customers/{c['id']}").status_code == 200
    assert not [r for r in S.admin.get(f"{API}/visits/routes").json() if r["customer_id"] == c["id"]]


def test_zone_membership_and_delete_keeps_customers():
    z2 = S.admin.post(f"{API}/zones", json={"name": "Periferija"}).json()
    r = S.admin.put(f"{API}/zones/{S.zone['id']}/customers", json={"add": [S.c[0]["id"], S.c[1]["id"]]})
    assert r.status_code == 200 and r.json()["customer_count"] == 2
    # moving a customer to another zone takes it out of the old one
    assert S.admin.put(f"{API}/zones/{z2['id']}/customers", json={"add": [S.c[1]["id"]]}).json()["customer_count"] == 1
    counts = {z["name"]: z["customer_count"] for z in S.admin.get(f"{API}/zones").json()}
    assert counts["Centar"] == 1 and counts["Periferija"] == 1
    assert S.admin.put(f"{API}/zones/{S.zone['id']}/customers", json={"remove": [S.c[0]["id"]]}).json()["customer_count"] == 0
    assert S.rep1.put(f"{API}/zones/{z2['id']}/customers", json={"add": [S.c[2]["id"]]}).status_code == 403
    assert S.admin.put(f"{API}/zones/{z2['id']}/customers", json={"add": [str(uuid.uuid4())]}).status_code == 404
    assert S.admin.delete(f"{API}/zones/{z2['id']}").status_code == 200  # in use: the customers just lose the zone
    moved = next(c for c in S.admin.get(f"{API}/customers").json() if c["id"] == S.c[1]["id"])
    assert moved.get("zone_id") is None
    assert [r for r in S.admin.get(f"{API}/visits/routes").json() if r["customer_id"] == S.c[1]["id"]]  # route stays
