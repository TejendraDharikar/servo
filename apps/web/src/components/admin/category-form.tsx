"use client";

import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { CATEGORY_ICONS, type AdminCategoryDto, type CategoryIcon } from "@servo/contracts";
import { FormAlert, FormField, TextareaField } from "@/components/auth/form-field";
import { useCreateCategory, useUpdateCategory } from "@/hooks/use-admin";
import { CATEGORY_ICON_IMAGES } from "@/lib/category-icons";
import { applyApiFieldErrors } from "@/lib/form-errors";

const NAME_MAX = 40;
const SLUG_MAX = 40;
const DESCRIPTION_MAX = 160;

const schema = z.object({
  name: z.string().trim().min(2, `Use 2 to ${NAME_MAX} characters.`).max(NAME_MAX, `Use 2 to ${NAME_MAX} characters.`),
  slug: z
    .string()
    .trim()
    .max(SLUG_MAX, `Keep it under ${SLUG_MAX} characters.`)
    .regex(/^([a-z0-9]+(-[a-z0-9]+)*)?$/, 'Use lowercase letters, numbers and single hyphens, like "home-cleaning".'),
  description: z.string().trim().max(DESCRIPTION_MAX, `Keep it under ${DESCRIPTION_MAX} characters.`),
  iconName: z.enum(CATEGORY_ICONS).nullable(),
});

type Values = z.infer<typeof schema>;
const FIELDS = ["name", "slug", "description", "iconName"] as const;

const isIcon = (name: string | null): name is CategoryIcon => (CATEGORY_ICONS as readonly string[]).includes(name ?? "");

interface CategoryFormProps {
  /** The category being edited; without it the form adds a new one. */
  category?: AdminCategoryDto;
  onDone: () => void;
}

export function CategoryForm({ category, onDone }: CategoryFormProps) {
  const create = useCreateCategory();
  const update = useUpdateCategory();
  const mutation = category ? update : create;
  const {
    register,
    handleSubmit,
    control,
    setError,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: category?.name ?? "",
      slug: category?.slug ?? "",
      description: category?.description ?? "",
      iconName: category && isIcon(category.iconName) ? category.iconName : null,
    },
  });

  const submit = handleSubmit(async ({ name, slug, description, iconName }) => {
    try {
      if (category) {
        // An emptied link name keeps the current one: links shouldn't change by accident.
        await update.mutateAsync({ id: category.id, name, slug: slug || category.slug, description: description || null, iconName });
      } else {
        await create.mutateAsync({ name, slug: slug || undefined, description: description || null, iconName });
      }
      onDone();
    } catch (error) {
      applyApiFieldErrors(error, setError, FIELDS);
    }
  });

  const idPrefix = category ? `category-${category.id}` : "new-category";

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <FormAlert message={mutation.error?.message} />
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id={`${idPrefix}-name`} label="Name" maxLength={NAME_MAX} error={errors.name?.message} {...register("name")} />
        <FormField
          id={`${idPrefix}-slug`}
          label="Link name"
          hint={
            category
              ? "Changing it breaks old links to this category."
              : "Used in links like /services?category=home-cleaning. Leave it empty to make one from the name."
          }
          maxLength={SLUG_MAX}
          error={errors.slug?.message}
          {...register("slug")}
        />
      </div>
      <TextareaField
        id={`${idPrefix}-description`}
        label="Description (optional)"
        rows={2}
        maxLength={DESCRIPTION_MAX}
        placeholder="Shown on the home page, e.g. “Deep cleaning, move-out cleans and sanitizing”"
        error={errors.description?.message}
        {...register("description")}
      />

      <Controller
        control={control}
        name="iconName"
        render={({ field }) => (
          <fieldset>
            <legend className="mb-2 text-sm font-semibold text-brand-text">Icon</legend>
            <div className="flex flex-wrap gap-2">
              {CATEGORY_ICONS.map((name) => {
                const Icon = CATEGORY_ICON_IMAGES[name];
                const selected = field.value === name;
                return (
                  <button
                    key={name}
                    type="button"
                    aria-pressed={selected}
                    aria-label={name}
                    title={name}
                    onClick={() => field.onChange(selected ? null : name)}
                    className={`flex h-10 w-10 items-center justify-center rounded-lg border transition-colors ${
                      selected
                        ? "border-brand-primary bg-brand-primary text-white"
                        : "border-zinc-200 bg-white text-zinc-600 hover:border-brand-primary/50"
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                  </button>
                );
              })}
            </div>
            <p className="mt-1.5 text-xs text-brand-muted">
              {field.value ? `Chosen: ${field.value}. Click it again to clear.` : "None chosen: a wrench is shown."}
            </p>
            {errors.iconName && <p className="mt-1 text-xs text-red-700">{errors.iconName.message}</p>}
          </fieldset>
        )}
      />

      <div className="flex flex-wrap gap-2">
        <button
          type="submit"
          disabled={mutation.isPending}
          className="rounded-lg bg-brand-primary px-4 py-2 text-sm font-semibold text-white shadow-2xs hover:bg-brand-primary-hover disabled:opacity-50"
        >
          {mutation.isPending ? "Saving…" : category ? "Save changes" : "Add category"}
        </button>
        <button
          type="button"
          onClick={onDone}
          disabled={mutation.isPending}
          className="rounded-lg border border-zinc-200 bg-white px-4 py-2 text-sm font-semibold text-zinc-700 hover:bg-zinc-50 disabled:opacity-50"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
