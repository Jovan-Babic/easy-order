"""Every error text of the backend has a Serbian translation in the portal and in the app (serverErrors.json)."""
import ast
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
PORTAL = ROOT / "admin-web/lib/serverErrors.json"
MOBILE = ROOT / "frontend/src/utils/serverErrors.json"


def _text(node):
    """The literal text, with {0}, {1} for the inserted values; None when it is not a text."""
    if isinstance(node, ast.Constant) and isinstance(node.value, str):
        return node.value
    if isinstance(node, ast.JoinedStr):
        out, n = "", 0
        for part in node.values:
            if isinstance(part, ast.Constant):
                out += part.value
            else:
                out, n = out + f"{{{n}}}", n + 1
        return None if out.replace("{0}", "").replace("{1}", "").strip(" :") == "" else out
    return None


def test_both_copies_are_the_same():
    assert PORTAL.read_text(encoding="utf-8") == MOBILE.read_text(encoding="utf-8")


def test_every_error_is_translated():
    known = json.loads(PORTAL.read_text(encoding="utf-8"))["messages"]
    missing = set()
    for node in ast.walk(ast.parse((ROOT / "backend/server.py").read_text(encoding="utf-8"))):
        if not isinstance(node, ast.Call) or getattr(node.func, "id", "") not in ("HTTPException", "ValueError"):
            continue
        for value in [k.value for k in node.keywords if k.arg == "detail"] + list(node.args):
            text = _text(value)
            if text and text not in known:
                missing.add(text)
    assert not missing, f"add to serverErrors.json (portal and app): {sorted(missing)}"
