"use client";

import { SignInButton, SignedIn, SignedOut, UserButton } from "@clerk/nextjs";
import { useMutation, useQuery } from "convex/react";
import { useState } from "react";
import { api } from "../../convex/_generated/api";

const CATEGORIES = ["all", "power_tools", "garden", "kitchen", "camping", "other"] as const;

export default function HomePage() {
  const [category, setCategory] = useState<string>("all");
  const [tab, setTab] = useState<"catalog" | "my_listings" | "my_requests" | "incoming">("catalog");
  const [name, setName] = useState("");
  const [toolCat, setToolCat] = useState<"power_tools" | "garden" | "kitchen" | "camping" | "other">("power_tools");
  const [condition, setCondition] = useState("Good");
  const [description, setDescription] = useState("");

  const publicTools = useQuery(api.tools.listPublicAvailable) ?? [];
  const catalog = useQuery(api.tools.listCatalog, { category }) ?? [];
  const loans = useQuery(api.loans.listMyLoans) ?? [];

  const createTool = useMutation(api.tools.createTool);
  const requestBorrow = useMutation(api.loans.requestBorrow);
  const updateLoanStatus = useMutation(api.loans.updateLoanStatus);

  return (
    <main className="mx-auto max-w-4xl px-4 py-10">
      <header className="flex items-center justify-between border-b pb-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">LendLoop</h1>
          <p className="text-sm text-slate-600">Borrow what you need. Lend what you don&apos;t.</p>
        </div>
        <SignedOut>
          <SignInButton mode="modal">
            <button className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800">
              Sign in to lend or borrow
            </button>
          </SignInButton>
        </SignedOut>
        <SignedIn>
          <UserButton />
        </SignedIn>
      </header>

      <SignedOut>
        <section className="mt-8">
          <h2 className="text-lg font-semibold">Available Neighborhood Tools</h2>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2">
            {publicTools.map((t: any) => (
              <li key={t._id} className="rounded-lg border bg-white p-4">
                <p className="font-medium">{t.name}</p>
                <p className="text-xs uppercase tracking-wide text-slate-500">{t.category}</p>
              </li>
            ))}
          </ul>
        </section>
      </SignedOut>

      <SignedIn>
        <nav className="mt-6 flex gap-2 border-b pb-3 text-sm">
          {(["catalog", "my_listings", "my_requests", "incoming"] as const).map((k) => (
            <button
              key={k}
              onClick={() => setTab(k)}
              className={`rounded-md px-3 py-1.5 font-medium ${tab === k ? "bg-slate-900 text-white" : "bg-white text-slate-700 border"}`}
            >
              {k.replace("_", " ")}
            </button>
          ))}
        </nav>

        <section className="mt-6 rounded-lg border bg-white p-4">
          <h2 className="font-semibold">List a Tool</h2>
          <form
            className="mt-3 grid gap-3 sm:grid-cols-2"
            onSubmit={async (e) => {
              e.preventDefault();
              await createTool({ name, category: toolCat, condition, description });
              setName("");
              setDescription("");
            }}
          >
            <input className="rounded border px-3 py-2 text-sm" placeholder="Tool name" value={name} onChange={(e) => setName(e.target.value)} required />
            <select className="rounded border px-3 py-2 text-sm" value={toolCat} onChange={(e) => setToolCat(e.target.value as any)}>
              {CATEGORIES.filter((c) => c !== "all").map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <input className="rounded border px-3 py-2 text-sm" placeholder="Condition" value={condition} onChange={(e) => setCondition(e.target.value)} required />
            <input className="rounded border px-3 py-2 text-sm" placeholder="Short description" value={description} onChange={(e) => setDescription(e.target.value)} required />
            <button className="rounded bg-emerald-700 px-4 py-2 text-sm font-medium text-white sm:col-span-2">Publish Tool</button>
          </form>
        </section>

        <section className="mt-6">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">Tools ({catalog.length})</h2>
            <select className="rounded border px-2 py-1 text-sm" value={category} onChange={(e) => setCategory(e.target.value)}>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {catalog.map((t: any) => (
              <div key={t._id} className="rounded-lg border bg-white p-4">
                <div className="flex items-center justify-between">
                  <span className="font-medium">{t.name}</span>
                  <span className={`text-xs ${t.available ? "text-emerald-700" : "text-amber-700"}`}>
                    {t.available ? "Available" : "On Loan"}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-500">{t.category} · {t.condition} {t.lenderTrusted ? "· Trusted Lender" : ""}</p>
                <p className="mt-2 text-sm text-slate-700">{t.description}</p>
                {t.available && (
                  <button
                    onClick={() => requestBorrow({ toolId: t._id, startDate: new Date().toISOString().slice(0, 10), endDate: new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10) })}
                    className="mt-3 rounded border px-3 py-1 text-xs font-medium hover:bg-slate-100"
                  >
                    Request 3-day borrow
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>

        <section className="mt-6">
          <h2 className="font-semibold">Loans &amp; Automation Activity</h2>
          <ul className="mt-2 space-y-2">
            {loans.map((l: any) => (
              <li key={l._id} className="flex items-center justify-between rounded border bg-white p-3 text-sm">
                <div>
                  <span className="font-medium">{l.startDate} → {l.endDate}</span> ({l.status})
                  {l.lastReminderAt && (
                    <span className="ml-2 text-xs text-slate-500">Reminder sent {new Date(l.lastReminderAt).toLocaleDateString()}</span>
                  )}
                </div>
                <div className="flex gap-2">
                  {l.status === "pending" && (
                    <>
                      <button onClick={() => updateLoanStatus({ loanId: l._id, status: "approved" })} className="rounded bg-emerald-700 px-2 py-1 text-xs text-white">Approve</button>
                      <button onClick={() => updateLoanStatus({ loanId: l._id, status: "declined" })} className="rounded bg-rose-700 px-2 py-1 text-xs text-white">Decline</button>
                    </>
                  )}
                  {l.status === "approved" && (
                    <button onClick={() => updateLoanStatus({ loanId: l._id, status: "returned" })} className="rounded bg-slate-900 px-2 py-1 text-xs text-white">Mark Returned</button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </section>
      </SignedIn>
    </main>
  );
}
