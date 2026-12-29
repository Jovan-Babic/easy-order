import { NextRequest } from "next/server";
import { backendFetch, proxyJson } from "@/lib/backend";

export async function PUT(req: NextRequest) {
  return proxyJson(await backendFetch("/clients/me/invoicing", { method: "PUT", body: await req.text() }));
}
