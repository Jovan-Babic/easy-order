import { NextRequest, NextResponse } from "next/server";
import { backendFetch, proxyJson } from "@/lib/backend";

// Documents of an order: documents/{order|delivery|invoice}, delivery (transport data), invoice and invoice/preview.
const ALLOWED = ["documents", "delivery", "invoice"];

async function forward(req: NextRequest, params: Promise<{ id: string; path: string[] }>) {
  const { id, path } = await params;
  if (!ALLOWED.includes(path[0])) return NextResponse.json({ detail: "Not found" }, { status: 404 });
  const target = `/orders/${[id, ...path].map(encodeURIComponent).join("/")}`;
  return proxyJson(await backendFetch(target, { method: req.method, ...(req.method === "GET" ? {} : { body: await req.text() }) }));
}

type Ctx = { params: Promise<{ id: string; path: string[] }> };
export const GET = (req: NextRequest, { params }: Ctx) => forward(req, params);
export const POST = (req: NextRequest, { params }: Ctx) => forward(req, params);
export const PUT = (req: NextRequest, { params }: Ctx) => forward(req, params);
