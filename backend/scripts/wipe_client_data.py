"""Wipe every client's data (a fresh start), optionally keeping one client's company and accounts.

What goes:
  * every client (except --keep-client) with its users, payments / charges, subscription history,
    billing emails and notes;
  * the business data of EVERY client, the kept one included: customers, products, orders,
    stock, batches, movements, e-invoices, visits, routes, zones, focus, targets, invoice counters;
  * the product images and client logos on Cloudinary (folders easy-order/products and
    easy-order/clients), except the kept client's logo;
  * login attempts and password reset tokens of deleted users, audit entries of deleted clients
    (--clear-audit clears the whole log).

What stays: superadmin accounts, plans, units, system settings (price list, payment details),
website inquiries, the proforma numbering, and with --keep-client that client, its accounts
(admins, warehouse, sales reps), its subscription and charges.

Dry run by default: it only counts. --apply deletes, after you type the database name.
Make a backup first (Atlas snapshot or `mongodump --uri "$MONGO_URL" --db "$DB_NAME"`).

    cd backend
    python scripts/wipe_client_data.py --keep-client "backi dukat"           # what would go
    python scripts/wipe_client_data.py --keep-client "backi dukat" --apply   # delete
    python scripts/wipe_client_data.py --all                                 # what would go: everything
    python scripts/wipe_client_data.py --all --apply                         # only superadmins + settings stay

Needs MONGO_URL, DB_NAME and the Cloudinary env vars (backend/.env is loaded).
"""
import argparse
import os
import sys
import unicodedata
from pathlib import Path
from urllib.parse import urlsplit

from dotenv import load_dotenv
from pymongo import MongoClient

load_dotenv(Path(__file__).resolve().parent.parent / ".env")

CLOUDINARY_FOLDERS = ("easy-order/products", "easy-order/clients")  # PRODUCT_IMAGE_FOLDER, CLIENT_LOGO_FOLDER

# Business data: deleted for every client, the kept one too.
BUSINESS = (
    "customers", "products", "orders", "stock_batches", "stock_movements", "einvoices",
    "visits", "route_stops", "zones", "focus_items", "targets",
)
# Company / billing data: deleted only for the clients that go.
COMPANY = ("payments", "subscription_events", "billing_emails", "client_notes")


def plain(text: str) -> str:
    text = (text or "").lower().replace("đ", "dj")
    return "".join(c for c in unicodedata.normalize("NFKD", text) if not unicodedata.combining(c))


def cloudinary_setup():
    try:
        import cloudinary
        import cloudinary.api
    except ImportError:
        return None
    cloudinary.config(secure=True)
    if not cloudinary.config().cloud_name:
        cloudinary.config(
            cloud_name=os.environ.get("CLOUDINARY_CLOUD_NAME"),
            api_key=os.environ.get("CLOUDINARY_API_KEY"),
            api_secret=os.environ.get("CLOUDINARY_API_SECRET"),
            secure=True,
        )
    return cloudinary if cloudinary.config().api_secret else None


def cloudinary_images(cloudinary, folder):
    cursor = None
    while True:
        page = cloudinary.api.resources(
            type="upload", resource_type="image", prefix=f"{folder}/", max_results=500, next_cursor=cursor
        )
        yield from page.get("resources", [])
        cursor = page.get("next_cursor")
        if not cursor:
            return


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--keep-client", help="part of the name of the one client that stays (accents ignored)")
    parser.add_argument("--clear-audit", action="store_true", help="clear the whole audit log")
    parser.add_argument("--all", action="store_true",
                        help="no client stays; also clears the audit log, announcements, website inquiries and "
                             "the proforma numbering (only superadmins, plans, units and settings remain)")
    parser.add_argument("--skip-cloudinary", action="store_true", help="leave the images alone")
    parser.add_argument("--apply", action="store_true", help="actually delete (default: dry run)")
    args = parser.parse_args()
    if args.all:
        if args.keep_client:
            parser.error("--all keeps no client; leave out --keep-client")
        args.clear_audit = True

    db_name = os.environ["DB_NAME"]
    db = MongoClient(os.environ["MONGO_URL"])[db_name]
    host = urlsplit(os.environ["MONGO_URL"]).hostname
    print(f"Database: {db_name} on {host}")

    clients = list(db.clients.find({}, {"id": 1, "name": 1, "logo": 1}))
    kept = None
    if args.keep_client:
        matches = [c for c in clients if plain(args.keep_client) in plain(c.get("name", ""))]
        if len(matches) != 1:
            print(f"--keep-client must match exactly one client, matched {len(matches)}:")
            for c in matches or clients:
                print(f"  - {c.get('name')}")
            return 1
        kept = matches[0]
    kept_ids = [kept["id"]] if kept else []
    gone = [c for c in clients if not kept or c["id"] != kept["id"]]
    gone_ids = [c["id"] for c in gone]

    print(f"Clients: {len(clients)} | stays: {kept['name'] if kept else 'none'} | deleted: {len(gone)}")
    for c in gone:
        print(f"  - {c.get('name')}")

    # Users: superadmins stay; others stay only if one of their clients stays.
    user_ops, users_gone = [], []
    for u in db.users.find({"role": {"$ne": "superadmin"}}, {"id": 1, "client_id": 1, "memberships": 1}):
        theirs = {u.get("client_id")} | {m.get("client_id") for m in (u.get("memberships") or [])}
        if kept and kept["id"] in theirs:
            if u.get("client_id") != kept["id"] or u.get("memberships"):
                member = next((m for m in u.get("memberships") or [] if m.get("client_id") == kept["id"]), None)
                update = {"$set": {"client_id": kept["id"], "last_client_id": kept["id"]}, "$unset": {"memberships": ""}}
                if member is not None:  # the account's state in the kept client becomes the account's state
                    update["$set"]["active"] = bool(member.get("active", True))
                user_ops.append((u["id"], update))
        else:
            users_gone.append(u["id"])
    print(f"Users (not superadmin): deleted {len(users_gone)}, moved to the kept client only {len(user_ops)}")

    not_kept = {"client_id": {"$nin": kept_ids}}
    plan = []  # (collection, filter, label)
    for name in BUSINESS:
        plan.append((name, {}, "all clients"))
    for name in COMPANY:
        plan.append((name, not_kept, "deleted clients"))
    plan.append(("audit_log", {} if args.clear_audit else {"client_id": {"$in": gone_ids}}, "audit"))
    plan.append(("password_reset_tokens", {"user_id": {"$in": users_gone}}, "deleted users"))
    plan.append(("auth_attempts", {}, "all (expire anyway)"))
    plan.append(("counters", {"_id": {"$regex": "^invoice:"}}, "invoice numbering of every client"))
    if args.all:
        plan.append(("counters", {"_id": {"$regex": "^proforma:"}}, "proforma numbering"))
        plan.append(("announcements", {}, "all"))
        plan.append(("inquiries", {}, "all"))

    print("\nCollection                 docs  (scope)")
    for name, flt, label in plan:
        print(f"  {name:24} {db[name].count_documents(flt):6}  ({label})")
    ann = list(db.announcements.find({"client_ids": {"$in": gone_ids}}, {"id": 1, "client_ids": 1}))
    print(f"  announcements for deleted clients: {len(ann)} (dropped when no target is left, else trimmed)")

    cloud, images = None, []
    if not args.skip_cloudinary:
        cloud = cloudinary_setup()
        if cloud is None:
            print("\nCloudinary is not configured - images are not touched (or pass --skip-cloudinary).")
            return 1
        keep_urls = {kept.get("logo")} if kept and kept.get("logo") else set()
        for folder in CLOUDINARY_FOLDERS:
            for res in cloudinary_images(cloud, folder):
                if {res.get("secure_url"), res.get("url")} & keep_urls:
                    continue
                images.append(res)
        size = sum(r.get("bytes", 0) for r in images) / 1024 / 1024
        print(f"\nCloudinary images to delete: {len(images)} ({size:.1f} MB)")

    if not args.apply:
        print("\nDry run - nothing was deleted. Re-run with --apply.")
        return 0

    answer = input(f"\nThis deletes the data above for good. Type the database name ({db_name}) to go on: ")
    if answer.strip() != db_name:
        print("Stopped - nothing was deleted.")
        return 1

    for name, flt, _ in plan:
        print(f"{name}: deleted {db[name].delete_many(flt).deleted_count}")
    for a in ann:
        rest = [c for c in a.get("client_ids") or [] if c not in gone_ids]
        if rest:
            db.announcements.update_one({"_id": a["_id"]}, {"$set": {"client_ids": rest}})
        else:
            db.announcements.delete_one({"_id": a["_id"]})
    print(f"users: deleted {db.users.delete_many({'id': {'$in': users_gone}}).deleted_count}")
    for user_id, update in user_ops:
        db.users.update_one({"id": user_id}, update)
    print(f"clients: deleted {db.clients.delete_many({'id': {'$in': gone_ids}}).deleted_count}")

    if cloud is not None and images:
        ids = [r["public_id"] for r in images]
        for i in range(0, len(ids), 100):
            cloud.api.delete_resources(ids[i:i + 100], resource_type="image", type="upload")
        print(f"Cloudinary: deleted {len(ids)} images")
    print("Done.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
