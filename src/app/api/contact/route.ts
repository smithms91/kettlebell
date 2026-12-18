import { NextResponse, type NextRequest } from "next/server";
import { contactLengthError } from "@/contact/fields";
import { contactSameOrigin } from "@/contact/origin";
import { sendContactMessage } from "@/contact/send";
import { submitContact } from "@/contact/submit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const noStore = { "Cache-Control": "private, no-store" };

function clientKey(request: NextRequest) {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "";
  return /^[A-Za-z0-9:.]{1,64}$/.test(forwarded) ? forwarded : "unknown";
}

function sameOrigin(request: NextRequest) {
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  return contactSameOrigin(request.headers.get("origin"), host);
}

export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) {
    return NextResponse.json({ error: "Couldn’t send that message. Please try again." }, { status: 403, headers: noStore });
  }
  const length = Number(request.headers.get("content-length"));
  if (Number.isFinite(length) && length > 20_000) {
    return NextResponse.json({ error: contactLengthError }, { status: 400, headers: noStore });
  }
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    payload = undefined;
  }
  const result = await submitContact({ payload, ip: clientKey(request) }, process.env, sendContactMessage);
  return NextResponse.json(result.body, { status: result.status, headers: noStore });
}
