"use client";

import { useState } from "react";
import Link from "next/link";
import { Pencil, Plus, Trash2 } from "lucide-react";
import type { ServiceDto } from "@servo/contracts";
import { Panel, ProfileGate } from "@/components/dashboard/dashboard-shell";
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

  return (
    <ProfileGate state={profileQuery}>
      <Panel
        title="Your services"
        action={
          <Link
            href="/dashboard/services/new"
            className="inline-flex items-center gap-1.5 rounded-xl bg-brand-primary px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-brand-primary-hover"
          >
            <Plus className="h-4 w-4" />
            Add service
          </Link>
        }
      >
        {updateService.error && (
          <p role="alert" className="mb-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {updateService.error.message}
          </p>
        )}

        {services.length === 0 ? (
          <div className="rounded-xl border border-dashed border-zinc-200 p-10 text-center">
            <p className="mb-1 font-semibold text-brand-text">No services yet</p>
            <p className="mb-5 text-sm text-brand-muted">
              Add a service so customers can find and book you.
            </p>
            <Link
              href="/dashboard/services/new"
              className="inline-flex items-center gap-1.5 rounded-xl bg-brand-primary px-4 py-2 text-sm font-semibold text-white hover:bg-brand-primary-hover"
            >
              <Plus className="h-4 w-4" />
              Add your first service
            </Link>
          </div>
        ) : (
          <ul className="divide-y divide-zinc-100">
            {services.map((service) => (
              <li key={service.id} className="flex flex-col gap-4 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center">
                <div className="relative aspect-[16/10] w-full shrink-0 overflow-hidden rounded-lg bg-zinc-100 sm:w-28">
                  <RemoteImage src={service.imageUrl} alt={service.name} sizes="112px" className="object-cover" />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="mb-1 flex flex-wrap items-center gap-2">
                    <h3 className="truncate font-semibold text-brand-text">{service.name}</h3>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[12px] font-semibold ${
                        service.isActive ? "bg-emerald-50 text-emerald-700" : "bg-zinc-100 text-zinc-600"
                      }`}
                    >
                      {service.isActive ? "Active" : "Hidden"}
                    </span>
                  </div>
                  <p className="text-xs text-brand-muted">
                    {service.category.name} · {formatPrice(service.price)}
                    {` · ${formatDuration(service.durationMinutes)}`}
                    {service.hours && ` · only ${formatWeeklyHours(service.hours).join("; ")}`}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={() => updateService.mutate({ id: service.id, isActive: !service.isActive })}
                    disabled={togglingId === service.id}
                    className="rounded-lg border border-zinc-200 px-3 py-1.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 disabled:opacity-50"
                  >
                    {togglingId === service.id ? "Saving…" : service.isActive ? "Deactivate" : "Activate"}
                  </button>
                  <Link
                    href={`/dashboard/services/${service.id}/edit`}
                    aria-label={`Edit ${service.name}`}
                    className="rounded-lg border border-zinc-200 p-2 text-zinc-600 hover:bg-zinc-50 hover:text-brand-primary"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </Link>
                  <button
                    type="button"
                    onClick={() => setToDelete(service)}
                    aria-label={`Delete ${service.name}`}
                    className="rounded-lg border border-zinc-200 p-2 text-zinc-600 hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <DeleteServiceDialog service={toDelete} onClose={() => setToDelete(null)} />
    </ProfileGate>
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
