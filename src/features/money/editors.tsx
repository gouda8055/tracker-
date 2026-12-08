"use client";

import { useParams } from "next/navigation";
import { PageHeader } from "@/components/page-header";
import { ErrorBox, Loading } from "@/components/bits";
import { supabase } from "@/lib/supabase/client";
import { must, useData } from "@/lib/use-data";
import { currentTagIds, loadLookups } from "@/lib/lookups";
import type { Expense, Income } from "@/lib/types";
import { ExpenseForm } from "./expense-form";
import { IncomeForm } from "./income-form";

/** Add a new expense, or (edit) open an existing one. */
export function ExpenseEditor({ edit = false }: { edit?: boolean }) {
  const params = useParams<{ id?: string }>();
  const id = edit ? params.id : undefined;
  const { data, loading, error } = useData(async () => {
    const lookups = await loadLookups();
    if (!id) return { lookups, expense: undefined, tagIds: [] };
    const expense = must(await supabase().from("expenses").select("*").eq("id", id).maybeSingle()) as Expense | null;
    if (!expense) throw new Error("This expense was not found. It may have been deleted.");
    return { lookups, expense, tagIds: await currentTagIds("expense", id) };
  }, [id]);

  return (
    <>
      <PageHeader title={edit ? "Expense" : "Add expense"} description={edit ? "Change or delete this expense." : "Record money you spent."} />
      {loading && <Loading />}
      {error && <ErrorBox message={error} />}
      {data && <ExpenseForm key={data.expense?.id ?? "new"} expense={data.expense} tagIds={data.tagIds} lookups={data.lookups} />}
    </>
  );
}

export function IncomeEditor({ edit = false }: { edit?: boolean }) {
  const params = useParams<{ id?: string }>();
  const id = edit ? params.id : undefined;
  const { data, loading, error } = useData(async () => {
    const lookups = await loadLookups();
    if (!id) return { lookups, income: undefined, tagIds: [] };
    const income = must(await supabase().from("incomes").select("*").eq("id", id).maybeSingle()) as Income | null;
    if (!income) throw new Error("This income was not found. It may have been deleted.");
    return { lookups, income, tagIds: await currentTagIds("income", id) };
  }, [id]);

  return (
    <>
      <PageHeader title={edit ? "Income" : "Add income"} description={edit ? "Change or delete this income." : "Record money you received."} />
      {loading && <Loading />}
      {error && <ErrorBox message={error} />}
      {data && <IncomeForm key={data.income?.id ?? "new"} income={data.income} tagIds={data.tagIds} lookups={data.lookups} />}
    </>
  );
}
