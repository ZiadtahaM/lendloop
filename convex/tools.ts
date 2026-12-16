import { mutation, query } from "./_generated/server";
import { v } from "convex/values";
import type { GenericId } from "convex/values";

async function requireUser(ctx: any) {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) throw new Error("Unauthorized");
  const user = await ctx.db
    .query("users")
    .withIndex("by_clerkId", (q: any) => q.eq("clerkId", identity.subject))
    .unique();
  return { identity, user };
}

/** Public read-only list: exposes only tool name and category (no owner PII). */
export const listPublicAvailable = query({
  args: {},
  handler: async (ctx) => {
    const tools = await ctx.db.query("tools").collect();
    return tools
      .filter((t) => t.available)
      .map((t) => ({
        _id: t._id,
        name: t.name,
        category: t.category,
      }));
  },
});

/** Authenticated catalog with availability, trusted-lender badge, and category filter. */
export const listCatalog = query({
  args: { category: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Unauthorized");

    const tools = args.category && args.category !== "all"
      ? await ctx.db
          .query("tools")
          .withIndex("by_category", (q) => q.eq("category", args.category as any))
          .collect()
      : await ctx.db.query("tools").collect();

    const users = await ctx.db.query("users").collect();
    const trustedMap = new Map(users.map((u) => [u.clerkId, u.trustedLender]));

    return tools.map((t) => ({
      ...t,
      lenderTrusted: trustedMap.get(t.ownerClerkId) ?? false,
    }));
  },
});

export const createTool = mutation({
  args: {
    name: v.string(),
    category: v.union(
      v.literal("power_tools"),
      v.literal("garden"),
      v.literal("kitchen"),
      v.literal("camping"),
      v.literal("other"),
    ),
    condition: v.string(),
    description: v.string(),
  },
  handler: async (ctx, args) => {
    const { identity } = await requireUser(ctx);
    return await ctx.db.insert("tools", {
      ownerClerkId: identity.subject,
      name: args.name.trim(),
      category: args.category,
      condition: args.condition.trim(),
      description: args.description.trim(),
      available: true,
      createdAt: Date.now(),
    });
  },
});

export const deleteTool = mutation({
  args: { toolId: v.id("tools") },
  handler: async (ctx, args) => {
    const { identity, user } = await requireUser(ctx);
    const tool = await ctx.db.get(args.toolId);
    if (!tool) throw new Error("Tool not found");
    const isAdmin = user?.role === "admin";
    if (!isAdmin && tool.ownerClerkId !== identity.subject) {
      throw new Error("Forbidden: only the owner or an admin can delete this listing");
    }
    await ctx.db.delete(args.toolId);
  },
});

export const markTrustedLender = mutation({
  args: { targetClerkId: v.string(), trusted: v.boolean() },
  handler: async (ctx, args) => {
    const { user } = await requireUser(ctx);
    if (user?.role !== "admin") {
      throw new Error("Forbidden: admin role required");
    }
    const target = await ctx.db
      .query("users")
      .withIndex("by_clerkId", (q) => q.eq("clerkId", args.targetClerkId))
      .unique();
    if (!target) throw new Error("User not found");
    await ctx.db.patch(target._id as GenericId<"users">, { trustedLender: args.trusted });
  },
});
