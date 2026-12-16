import { internalAction, internalMutation, mutation, query } from "./_generated/server";
import { internal } from "./_generated/api";
import { v } from "convex/values";
import type { GenericId } from "convex/values";

async function signPayload(secret: string, body: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(body));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export const notifyN8n = internalAction({
  args: {
    loanId: v.string(),
    toolName: v.string(),
    status: v.string(),
    recipientClerkId: v.string(),
  },
  handler: async (_ctx, args) => {
    const webhookUrl = process.env.N8N_REQUEST_WEBHOOK_URL;
    const secret = process.env.LENDLOOP_WEBHOOK_SECRET;
    if (!webhookUrl || !secret) return;

    const payload = JSON.stringify({
      event: "loan.status_changed",
      loanId: args.loanId,
      toolName: args.toolName,
      status: args.status,
      recipientId: args.recipientClerkId,
      timestamp: Date.now(),
    });
    const signature = await signPayload(secret, payload);
    await fetch(webhookUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-LendLoop-Signature": signature,
      },
      body: payload,
    });
  },
});

export const requestBorrow = mutation({
  args: {
    toolId: v.id("tools"),
    startDate: v.string(),
    endDate: v.string(),
  },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Unauthorized");
    const tool = await ctx.db.get(args.toolId);
    if (!tool || !tool.available) throw new Error("Tool unavailable");
    if (tool.ownerClerkId === identity.subject) {
      throw new Error("Cannot borrow your own tool");
    }

    const loanId = await ctx.db.insert("loans", {
      toolId: args.toolId,
      lenderClerkId: tool.ownerClerkId,
      borrowerClerkId: identity.subject,
      startDate: args.startDate,
      endDate: args.endDate,
      status: "pending",
      createdAt: Date.now(),
    });

    await ctx.scheduler.runAfter(0, internal.loans.notifyN8n, {
      loanId: String(loanId),
      toolName: tool.name,
      status: "pending",
      recipientClerkId: tool.ownerClerkId,
    });
    return loanId;
  },
});

export const updateLoanStatus = mutation({
  args: {
    loanId: v.id("loans"),
    status: v.union(v.literal("approved"), v.literal("declined"), v.literal("returned")),
  },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Unauthorized");
    const loan = await ctx.db.get(args.loanId);
    if (!loan) throw new Error("Loan not found");
    if (loan.lenderClerkId !== identity.subject) {
      throw new Error("Forbidden: only the tool owner can update loan status");
    }

    await ctx.db.patch(args.loanId, { status: args.status });
    const tool = await ctx.db.get(loan.toolId as GenericId<"tools">);
    if (tool) {
      await ctx.db.patch(tool._id as GenericId<"tools">, { available: args.status !== "approved" });
      await ctx.scheduler.runAfter(0, internal.loans.notifyN8n, {
        loanId: String(args.loanId),
        toolName: tool.name,
        status: args.status,
        recipientClerkId: loan.borrowerClerkId,
      });
    }
  },
});

export const listMyLoans = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Unauthorized");
    const user = await ctx.db
      .query("users")
      .withIndex("by_clerkId", (q) => q.eq("clerkId", identity.subject))
      .unique();

    const loans = user?.role === "admin"
      ? await ctx.db.query("loans").collect()
      : [
          ...(await ctx.db
            .query("loans")
            .withIndex("by_lender", (q) => q.eq("lenderClerkId", identity.subject))
            .collect()),
          ...(await ctx.db
            .query("loans")
            .withIndex("by_borrower", (q) => q.eq("borrowerClerkId", identity.subject))
            .collect()),
        ];
    return loans;
  },
});

export const listOverdueInternal = query({
  args: { todayIso: v.string() },
  handler: async (ctx, args) => {
    const approved = await ctx.db
      .query("loans")
      .withIndex("by_status", (q) => q.eq("status", "approved"))
      .collect();
    return approved
      .filter((l) => typeof l.endDate === "string" && l.endDate < args.todayIso)
      .map((l) => ({
        loanId: String(l._id),
        borrowerId: l.borrowerClerkId,
        endDate: l.endDate,
        lastReminderKey: l.lastReminderKey ?? null,
      }));
  },
});

export const markReminderSent = internalMutation({
  args: { loanId: v.id("loans"), idempotencyKey: v.string() },
  handler: async (ctx, args) => {
    const loan = await ctx.db.get(args.loanId);
    if (!loan) return { skipped: true };
    if (loan.lastReminderKey === args.idempotencyKey) {
      return { skipped: true, duplicate: true };
    }
    await ctx.db.patch(args.loanId, {
      lastReminderAt: Date.now(),
      lastReminderKey: args.idempotencyKey,
    });
    return { skipped: false };
  },
});
