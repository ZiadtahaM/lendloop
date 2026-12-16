import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export const TOOL_CATEGORIES = [
  "power_tools",
  "garden",
  "kitchen",
  "camping",
  "other",
] as const;

export default defineSchema({
  users: defineTable({
    clerkId: v.string(),
    role: v.union(v.literal("user"), v.literal("admin")),
    trustedLender: v.boolean(),
    displayName: v.string(),
    contactEmail: v.optional(v.string()),
  }).index("by_clerkId", ["clerkId"]),

  tools: defineTable({
    ownerClerkId: v.string(),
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
    available: v.boolean(),
    createdAt: v.number(),
  })
    .index("by_owner", ["ownerClerkId"])
    .index("by_category", ["category"]),

  loans: defineTable({
    toolId: v.id("tools"),
    lenderClerkId: v.string(),
    borrowerClerkId: v.string(),
    startDate: v.string(),
    endDate: v.string(),
    status: v.union(
      v.literal("pending"),
      v.literal("approved"),
      v.literal("declined"),
      v.literal("returned"),
    ),
    lastReminderAt: v.optional(v.number()),
    lastReminderKey: v.optional(v.string()),
    createdAt: v.number(),
  })
    .index("by_tool", ["toolId"])
    .index("by_lender", ["lenderClerkId"])
    .index("by_borrower", ["borrowerClerkId"])
    .index("by_status", ["status"]),
});
