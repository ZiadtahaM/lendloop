import { httpRouter } from "convex/server";
import { httpAction } from "./_generated/server";
import { internal } from "./_generated/api";

const http = httpRouter();

async function verifyHmac(secret: string, body: string, providedHex: string | null): Promise<boolean> {
  if (!secret || !providedHex) return false;
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(body));
  const expected = Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  if (expected.length !== providedHex.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) {
    diff |= expected.charCodeAt(i) ^ providedHex.charCodeAt(i);
  }
  return diff === 0;
}

http.route({
  path: "/overdue-loans",
  method: "GET",
  handler: httpAction(async (ctx, req) => {
    const auth = req.headers.get("authorization");
    const secret = process.env.LENDLOOP_WEBHOOK_SECRET;
    if (!secret || auth !== `Bearer ${secret}`) {
      return new Response("Unauthorized", { status: 401 });
    }
    const todayIso = new Date().toISOString().slice(0, 10);
    const items = await ctx.runQuery(internal.loans.listOverdueInternal, { todayIso });
    return new Response(JSON.stringify({ items }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }),
});

http.route({
  path: "/mark-reminder-sent",
  method: "POST",
  handler: httpAction(async (ctx, req) => {
    const rawBody = await req.text();
    const sig = req.headers.get("x-lendloop-signature");
    const secret = process.env.LENDLOOP_WEBHOOK_SECRET ?? "";
    if (!(await verifyHmac(secret, rawBody, sig))) {
      return new Response("Invalid signature", { status: 401 });
    }
    const { loanId, idempotencyKey } = JSON.parse(rawBody);
    const result = await ctx.runMutation(internal.loans.markReminderSent, {
      loanId,
      idempotencyKey,
    });
    return new Response(JSON.stringify(result), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }),
});

export default http;
