import { NextRequest, NextResponse } from "next/server";
import { backendFetch, proxyJson } from "@/lib/backend";

// Issued invoices (backend /invoices/...): list, waiting orders, storno, completing, the document and the Excel export.
async function forward(req: NextRequest, params: Promise<{ path?: string[] }>) {
  const { path = [] } = await params;
  const target = `/${["invoices", ...path.map(encodeURIComponent)].join("/")}${req.nextUrl.search}`;
  const res = await backendFetch(target, { method: req.method, ...(req.method === "GET" ? {} : { body: await req.text() }) });
  if (res.ok && path[0] === "export") {
    return new NextResponse(await res.arrayBuffer(), {
      status: 200,
      headers: {
        "Content-Type": res.headers.get("Content-Type") || "application/octet-stream",
        "Content-Disposition": 'attachment; filename="fakture.xlsx"',
      },
    });
  }
  const out = await proxyJson(res);
  const total = res.headers.get("X-Total-Count");
  if (total) out.headers.set("X-Total-Count", total);
  return out;
}

type Ctx = { params: Promise<{ path?: string[] }> };
export const GET = (req: NextRequest, { params }: Ctx) => forward(req, params);
export const POST = (req: NextRequest, { params }: Ctx) => forward(req, params);
