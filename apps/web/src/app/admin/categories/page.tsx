"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, Plus } from "lucide-react";
import type { AdminCategoryDto } from "@servo/contracts";
import { AdminShell, Panel } from "@/components/admin/admin-shell";
import { CategoryForm } from "@/components/admin/category-form";
import { ModerationHistory, StatusPill } from "@/components/admin/moderation";
import { CenteredSpinner } from "@/components/layout/page-shell";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useAdminCategories, useDeleteCategory, useReorderCategories, useUpdateCategory } from "@/hooks/use-admin";
import { CategoryIconImage } from "@/components/ui/category-icon";

export default function AdminCategoriesPage() {
  return <AdminShell>{() => <Categories />}</AdminShell>;
}

const smallButton =
  "rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 disabled:opacity-40";

function Categories() {
  const query = useAdminCategories();
  const reorder = useReorderCategories();
  const update = useUpdateCategory();
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<AdminCategoryDto | null>(null);

  const actionError = reorder.error ?? update.error;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight">Categories</h1>
        <p className="mt-1 text-sm text-brand-muted">
          What customers browse by and pros file their services under, in the order shown here. A hidden category
          leaves every list and takes no new services; services already in it keep working.
        </p>
      </div>

      <Panel
        title="All categories"
        action={
          !adding && (
            <button
              type="button"
              onClick={() => setAdding(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-brand-primary px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-primary-hover"
            >
              <Plus className="h-3.5 w-3.5" /> Add category
            </button>
          )
        }
      >
        {adding && (
          <div className="mb-6 rounded-xl border border-zinc-200 bg-zinc-50/60 p-4">
            <CategoryForm onDone={() => setAdding(false)} />
          </div>
        )}
        {actionError && (
          <p role="alert" className="mb-3 text-sm text-red-700">
            {actionError.message}
          </p>
        )}

        {query.isPending ? (
          <CenteredSpinner />
        ) : query.isError ? (
          <p role="alert" className="text-sm text-red-700">
            {query.error.message}
          </p>
        ) : query.data.categories.length === 0 ? (
          <p className="py-6 text-center text-sm text-brand-muted">No categories yet. Add the first one.</p>
        ) : (
          <ol className="divide-y divide-zinc-100" aria-label="Categories in order">
            {query.data.categories.map((category, index, all) => {
              const move = (by: -1 | 1) => {
                const ids = all.map((c) => c.id);
                [ids[index], ids[index + by]] = [ids[index + by], ids[index]];
                reorder.mutate(ids);
              };
              if (editing === category.id) {
                return (
                  <li key={category.id} className="py-4">
                    <CategoryForm category={category} onDone={() => setEditing(null)} />
                  </li>
                );
              }
              return (
                <li key={category.id} className="flex flex-wrap items-center gap-3 py-3">
                  <div className="flex flex-col gap-1">
                    <button
                      type="button"
                      aria-label={`Move ${category.name} up`}
                      disabled={index === 0 || reorder.isPending}
                      onClick={() => move(-1)}
                      className="rounded p-0.5 text-zinc-500 hover:bg-zinc-100 disabled:opacity-30"
                    >
                      <ArrowUp className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Move ${category.name} down`}
                      disabled={index === all.length - 1 || reorder.isPending}
                      onClick={() => move(1)}
                      className="rounded p-0.5 text-zinc-500 hover:bg-zinc-100 disabled:opacity-30"
                    >
                      <ArrowDown className="h-4 w-4" />
                    </button>
                  </div>
                  <span
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${
                      category.isHidden ? "bg-zinc-100 text-zinc-400" : "bg-brand-primary/10 text-brand-primary"
                    }`}
                  >
                    <CategoryIconImage name={category.iconName} className="h-5 w-5" />
                  </span>
                  {/* At least 10rem wide, so on phones the buttons wrap onto their own line instead. */}
                  <div className="min-w-40 flex-1">
                    <p className="flex flex-wrap items-center gap-2 font-semibold">
                      {category.name}
                      {category.isHidden && <StatusPill tone="zinc">Hidden</StatusPill>}
                    </p>
                    <p className="text-xs text-brand-muted">
                      /{category.slug} · {category.servicesCount} {category.servicesCount === 1 ? "service" : "services"}
                      {category.servicesCount > 0 && ` (${category.activeServicesCount} bookable)`}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2 max-sm:w-full max-sm:pl-[5.25rem]">
                    <button type="button" onClick={() => setEditing(category.id)} className={smallButton}>
                      Edit
                    </button>
                    <button
                      type="button"
                      disabled={update.isPending}
                      onClick={() => update.mutate({ id: category.id, isHidden: !category.isHidden })}
                      className={smallButton}
                    >
                      {category.isHidden ? "Show" : "Hide"}
                    </button>
                    <button
                      type="button"
                      disabled={category.servicesCount > 0}
                      title={category.servicesCount > 0 ? "Services are still in it. Hide it instead." : undefined}
                      onClick={() => setDeleting(category)}
                      className="rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-40"
                    >
                      Delete
                    </button>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </Panel>

      {query.data && (
        <Panel title="Recent changes">
          <ModerationHistory items={query.data.history} />
        </Panel>
      )}

      <ConfirmDelete category={deleting} onClose={() => setDeleting(null)} />
    </div>
  );
}

function ConfirmDelete({ category, onClose }: { category: AdminCategoryDto | null; onClose: () => void }) {
  const remove = useDeleteCategory();
  return (
    <Dialog
      open={category !== null}
      onOpenChange={(open) => {
        if (!open) {
          remove.reset();
          onClose();
        }
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete {category?.name}?</DialogTitle>
          <DialogDescription>
            It disappears from Servo for good. Links to it stop working. Hiding it instead keeps it for later.
          </DialogDescription>
        </DialogHeader>
        {remove.error && (
          <p role="alert" className="text-sm text-red-700">
            {remove.error.message}
          </p>
        )}
        <DialogFooter>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-zinc-200 px-4 py-2 text-sm font-semibold hover:bg-zinc-50"
          >
            Keep it
          </button>
          <button
            type="button"
            disabled={remove.isPending}
            onClick={() => category && remove.mutate(category.id, { onSuccess: onClose })}
            className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50"
          >
            {remove.isPending ? "Deleting…" : "Delete category"}
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
