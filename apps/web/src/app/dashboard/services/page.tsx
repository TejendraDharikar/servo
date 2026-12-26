"use client";

import { useState } from "react";
import Link from "next/link";
import { CalendarClock, Clock, Eye, EyeOff, Pencil, Plus, Sparkles, Trash2 } from "lucide-react";
import type { ServiceDto } from "@servo/contracts";
import { PageHeading, ProfileGate } from "@/components/dashboard/dashboard-shell";
import { RemoteImage } from "@/components/ui/remote-image";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useDeleteService, useMyProviderProfile, useUpdateService } from "@/hooks/use-provider-workspace";
import { ApiError } from "@/lib/api-client";
import { formatDuration, formatPrice, formatWeeklyHours } from "@/lib/format";

export default function DashboardServicesPage() {
  const profileQuery = useMyProviderProfile();
  const services = profileQuery.data?.services ?? [];
  const updateService = useUpdateService();
  const [toDelete, setToDelete] = useState<ServiceDto | null>(null);

  const togglingId = updateService.isPending ? updateService.variables?.id : undefined;
  const active = services.filter((s) => s.isActive).length;

  return (
    <ProfileGate state={profileQuery}>
      <PageHeading
        title="Your services"
        description={
          services.length === 0
            ? "What you offer, with a price and how long it takes."
            : `${active} active · ${services.length - active} hidden from customers`
        }
        action={
          services.length > 0 && (
            <Link href="/dashboard/services/new" className="btn-brand px-4 py-2.5 text-sm">
              <Plus className="h-4 w-4" />
              Add service
            </Link>
          )
        }
      />

      {updateService.error && (
        <p role="alert" className="mb-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {updateService.error.message}
        </p>
      )}

      {services.length === 0 ? (
        <div className="relative overflow-hidden rounded-3xl border border-dashed border-brand-lavender-border bg-gradient-to-b from-white to-brand-lavender/40 px-6 py-14 text-center">
          <span className="float-slow mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-3xl bg-gradient-to-br from-brand-primary to-[#8b5cf6] text-white shadow-xl shadow-brand-primary/30">
            <Sparkles className="h-7 w-7" />
          </span>
          <p className="mb-1 font-heading text-xl font-bold text-brand-text">No services yet</p>
          <p className="mx-auto mb-6 max-w-sm text-sm text-brand-muted">
            Add a service so customers can find and book you.
          </p>
          <Link href="/dashboard/services/new" className="btn-brand px-5 py-2.5 text-sm">
            <Plus className="h-4 w-4" />
            Add your first service
          </Link>
        </div>
      ) : (
        <ul className="stagger grid grid-cols-1 gap-5 sm:grid-cols-2">
          {services.map((service) => (
            <ServiceTile
              key={service.id}
              service={service}
              toggling={togglingId === service.id}
              onToggle={() => updateService.mutate({ id: service.id, isActive: !service.isActive })}
              onDelete={() => setToDelete(service)}
            />
          ))}
          <li>
            <Link
              href="/dashboard/services/new"
              className="group flex h-full min-h-48 flex-col items-center justify-center gap-3 rounded-3xl border-2 border-dashed border-zinc-200 p-6 text-sm font-semibold text-brand-muted transition-colors hover:border-brand-primary/50 hover:bg-brand-lavender/40 hover:text-brand-primary"
            >
              <span className="icon-flip flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-lavender text-brand-primary group-hover:bg-brand-primary group-hover:text-white">
                <Plus className="h-5 w-5" />
              </span>
              Add another service
            </Link>
          </li>
        </ul>
      )}

      <DeleteServiceDialog service={toDelete} onClose={() => setToDelete(null)} />
    </ProfileGate>
  );
}

/** One of the pro's services: its photo with the price on it, then the actions. */
function ServiceTile({
  service,
  toggling,
  onToggle,
  onDelete,
}: {
  service: ServiceDto;
  toggling: boolean;
  onToggle: () => void;
  onDelete: () => void;
}) {
  return (
    <li className="group lift glow-border relative flex flex-col overflow-hidden rounded-3xl border border-zinc-200/70 bg-white shadow-[0_24px_48px_-32px_rgb(96_65_165/0.35)]">
      <div className="zoom-on-hover relative aspect-[16/9] overflow-hidden bg-zinc-100">
        <RemoteImage
          src={service.imageUrl}
          alt={service.name}
          sizes="(max-width: 640px) 100vw, 400px"
          className={`object-cover transition-[filter,opacity] duration-500 ${service.isActive ? "" : "opacity-70 grayscale"}`}
        />
        <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-[#1E1240]/80 via-[#1E1240]/10 to-transparent" />
        <span
          className={`absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold shadow-sm backdrop-blur ${
            service.isActive ? "bg-emerald-500/90 text-white" : "bg-white/90 text-zinc-700"
          }`}
        >
          {service.isActive ? (
            <span className="relative flex h-2 w-2" aria-hidden>
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white opacity-70" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-white" />
            </span>
          ) : (
            <EyeOff className="h-3.5 w-3.5" aria-hidden />
          )}
          {service.isActive ? "Active" : "Hidden"}
        </span>
        <span className="absolute top-3 right-3 max-w-[50%] truncate rounded-full border border-white/25 bg-black/35 px-2.5 py-1 text-xs font-semibold text-white backdrop-blur">
          {service.category.name}
        </span>
        <div className="absolute inset-x-4 bottom-3 flex items-end justify-between gap-3 text-white">
          <span className="font-heading text-2xl font-bold tracking-tight drop-shadow">{formatPrice(service.price)}</span>
          <span className="inline-flex items-center gap-1 text-xs font-medium text-white/85">
            <Clock className="h-3.5 w-3.5" aria-hidden />
            {formatDuration(service.durationMinutes)}
          </span>
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-2 p-5">
        <h3 className="line-clamp-1 font-heading text-lg font-bold tracking-tight text-brand-text">{service.name}</h3>
        {service.description && <p className="line-clamp-2 text-sm text-brand-muted">{service.description}</p>}
        {service.hours && (
          <p className="flex items-start gap-1.5 text-xs text-brand-muted">
            <CalendarClock className="mt-px h-3.5 w-3.5 shrink-0 text-brand-primary" aria-hidden />
            <span>Bookable only {formatWeeklyHours(service.hours).join("; ")}</span>
          </p>
        )}
      </div>

      <div className="flex items-center gap-2 border-t border-zinc-100 px-5 py-3">
        <button
          type="button"
          onClick={onToggle}
          disabled={toggling}
          className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition-colors disabled:opacity-50 ${
            service.isActive
              ? "border border-zinc-200 text-zinc-700 hover:bg-zinc-50"
              : "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
          }`}
        >
          {service.isActive ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
          {toggling ? "Saving…" : service.isActive ? "Deactivate" : "Activate"}
        </button>
        <Link
          href={`/dashboard/services/${service.id}/edit`}
          aria-label={`Edit ${service.name}`}
          className="ml-auto rounded-xl border border-zinc-200 p-2 text-zinc-600 transition-colors hover:border-brand-lavender-border hover:bg-brand-lavender hover:text-brand-primary"
        >
          <Pencil className="h-4 w-4" />
        </Link>
        <button
          type="button"
          onClick={onDelete}
          aria-label={`Delete ${service.name}`}
          className="rounded-xl border border-zinc-200 p-2 text-zinc-600 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-600"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
    </li>
  );
}

function DeleteServiceDialog({ service, onClose }: { service: ServiceDto | null; onClose: () => void }) {
  const deleteService = useDeleteService();
  const updateService = useUpdateService();

  // A service with bookings can't be deleted (the API answers 409); offer to hide it instead.
  const hasBookings = deleteService.error instanceof ApiError && deleteService.error.status === 409;

  const close = () => {
    deleteService.reset();
    updateService.reset();
    onClose();
  };

  return (
    <Dialog open={service !== null} onOpenChange={(open) => !open && close()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{hasBookings ? "This service has bookings" : "Delete this service?"}</DialogTitle>
          <DialogDescription>
            {hasBookings
              ? "Services with bookings are kept for your records. Deactivate it instead to hide it from customers."
              : `"${service?.name}" will be removed permanently. To hide it for now, deactivate it instead.`}
          </DialogDescription>
        </DialogHeader>

        {(deleteService.error && !hasBookings) || updateService.error ? (
          <p role="alert" className="text-sm text-red-700">
            {(updateService.error ?? deleteService.error)?.message}
          </p>
        ) : null}

        <DialogFooter>
          <button
            type="button"
            onClick={close}
            className="rounded-lg border border-zinc-200 px-4 py-2 text-sm font-semibold hover:bg-zinc-50"
          >
            Cancel
          </button>
          {hasBookings ? (
            <button
              type="button"
              disabled={updateService.isPending || !service?.isActive}
              onClick={() => service && updateService.mutate({ id: service.id, isActive: false }, { onSuccess: close })}
              className="rounded-lg bg-brand-primary px-4 py-2 text-sm font-semibold text-white hover:bg-brand-primary-hover disabled:opacity-50"
            >
              {service?.isActive ? (updateService.isPending ? "Saving…" : "Deactivate") : "Already hidden"}
            </button>
          ) : (
            <button
              type="button"
              disabled={deleteService.isPending}
              onClick={() => service && deleteService.mutate(service.id, { onSuccess: close })}
              className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50"
            >
              {deleteService.isPending ? "Deleting…" : "Delete service"}
            </button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
