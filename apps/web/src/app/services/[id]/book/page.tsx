"use client";

import { Suspense, use } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowLeft, CalendarClock, Clock, MapPin, ShieldCheck } from "lucide-react";
import { REPEAT_OPTIONS, type BookingDto, type RepeatEveryWeeks, type ServiceDto } from "@servo/contracts";
import { CenteredSpinner, PageShell } from "@/components/layout/page-shell";
import { FormAlert, FormField, SelectField, TextareaField } from "@/components/auth/form-field";
import { RemoteImage } from "@/components/ui/remote-image";
import { SlotPicker, localDay } from "@/components/bookings/slot-picker";
import { CancellationPolicyNote } from "@/components/bookings/cancellation-policy-note";
import { useServiceAvailability } from "@/hooks/use-availability";
import { useBooking, useCreateBooking } from "@/hooks/use-bookings";
import { useRequireSignIn } from "@/hooks/use-require-sign-in";
import { catalogApi } from "@/lib/catalog-api";
import { ApiError } from "@/lib/api-client";
import { applyApiFieldErrors } from "@/lib/form-errors";
import { formatDateTime, formatDuration, formatPrice, formatWeeklyHours } from "@/lib/format";
import { Scene } from "@/components/visual/scene";

const bookingSchema = z.object({
  date: z.string().min(1, "Choose a date."),
  /** The start time chosen from the ones offered (an ISO instant). */
  slot: z.string().min(1, "Choose a start time."),
  address: z.string().trim().min(5, "Enter the full address.").max(300),
  details: z.string().trim().max(1000, "Keep the details under 1000 characters."),
  /** "0" for once, else every 1, 2 or 4 weeks. */
  repeat: z.enum(["0", "1", "2", "4"]),
});

type BookingValues = z.infer<typeof bookingSchema>;

export default function BookServicePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return (
    <PageShell width="max-w-4xl">
      {/* useRequireSignIn reads search params, which needs a Suspense boundary */}
      <Suspense fallback={<CenteredSpinner />}>
        <BookService serviceId={id} />
      </Suspense>
    </PageShell>
  );
}

function BookService({ serviceId }: { serviceId: string }) {
  const { user, isLoading, isError } = useRequireSignIn();
  const serviceQuery = useQuery({
    queryKey: ["service", serviceId],
    queryFn: () => catalogApi.getService(serviceId),
  });
  // "Book again": fill the form in from an earlier booking of this service.
  const againId = useSearchParams().get("again");
  const again = useBooking(againId ?? "", Boolean(againId && user?.role === "CUSTOMER"));
  const from = again.data?.service.id === serviceId ? again.data : undefined;

  if (isLoading || serviceQuery.isPending || (again.fetchStatus === "fetching" && again.isPending)) return <CenteredSpinner />;
  if (isError) return <Notice title="Can't reach Servo right now" body="Please try again in a moment." />;
  if (serviceQuery.isError) {
    return (
      <Notice
        title="This service isn't available"
        body="It may have been removed or paused by the provider."
        action={
          from
            ? { href: `/providers/${from.provider.id}`, label: `See ${from.provider.name}'s other services` }
            : { href: "/services", label: "Browse services" }
        }
      />
    );
  }
  if (user?.role !== "CUSTOMER") {
    return (
      <Notice
        title="Bookings are made from customer accounts"
        body="You're signed in as a provider. Sign in with a customer account to book a service."
        action={{ href: "/dashboard", label: "Go to your dashboard" }}
      />
    );
  }

  return <BookingForm service={serviceQuery.data} from={from} />;
}

function BookingForm({ service, from }: { service: ServiceDto; from?: BookingDto }) {
  const router = useRouter();
  const createBooking = useCreateBooking();
  const {
    register,
    handleSubmit,
    setError,
    setValue,
    control,
    formState: { errors },
  } = useForm<BookingValues>({
    resolver: zodResolver(bookingSchema),
    defaultValues: {
      date: "",
      slot: "",
      address: from?.address ?? "",
      details: from?.details ?? "",
      repeat: from?.repeat ? (String(from.repeat.everyWeeks) as BookingValues["repeat"]) : "0",
    },
  });
  const date = useWatch({ control, name: "date" });
  const slot = useWatch({ control, name: "slot" });
  const availability = useServiceAvailability(service.id, date);

  const onSubmit = handleSubmit((values) =>
    createBooking.mutate(
      {
        serviceId: service.id,
        scheduledAt: values.slot,
        address: values.address,
        details: values.details,
        repeatEveryWeeks: values.repeat === "0" ? undefined : (Number(values.repeat) as RepeatEveryWeeks),
      },
      {
        onSuccess: (booking) => router.push(`/bookings/${booking.id}?new=1`),
        onError: (error) => {
          if (applyApiFieldErrors(error, setError, ["address", "details"])) return;
          // A bad repeat choice isn't about the time: keep the time, show the message above the form.
          if (error instanceof ApiError && error.message.includes("repeat")) return;
          // The time was taken meanwhile, or no longer fits: show fresh times.
          if (error instanceof ApiError && (error.status === 409 || error.status === 400)) {
            setValue("slot", "");
            setError("slot", { type: "server", message: error.message });
            void availability.refetch();
          }
        },
      },
    ),
  );
  const slotError = errors.slot?.message;
  const formError = createBooking.error && createBooking.error.message !== slotError ? createBooking.error.message : undefined;

  return (
    <div>
      <Link
        href={`/providers/${service.provider.id}`}
        className="mb-6 inline-flex items-center gap-1.5 text-xs font-semibold text-brand-muted hover:text-brand-primary"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to {service.provider.name}
      </Link>

      <Scene enter="door" className="grid grid-cols-1 items-start gap-8 md:grid-cols-5">
        {/* Summary */}
        <aside className="overflow-hidden rounded-2xl border border-zinc-200/80 bg-white shadow-xs md:col-span-2">
          <div className="relative aspect-[16/10] bg-zinc-100">
            <RemoteImage src={service.imageUrl} alt={service.name} sizes="(max-width: 768px) 100vw, 40vw" className="object-cover" />
          </div>
          <div className="space-y-3 p-5">
            <span className="text-xs font-semibold text-brand-primary">{service.category.name}</span>
            <h2 className="text-lg font-bold text-brand-text">{service.name}</h2>
            <div className="space-y-1.5 text-xs text-brand-muted">
              <p className="flex items-center gap-1.5">
                {service.provider.isVerified && <ShieldCheck className="h-3.5 w-3.5 text-brand-primary" />}
                by <span className="font-semibold text-brand-text">{service.provider.name}</span>
              </p>
              <p className="flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5" /> About {formatDuration(service.durationMinutes)}
              </p>
              {service.hours && (
                <div className="flex items-start gap-1.5">
                  <CalendarClock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <div>
                    Offered only{" "}
                    {formatWeeklyHours(service.hours).map((line) => (
                      <span key={line} className="block font-medium text-brand-text">
                        {line}
                      </span>
                    ))}
                  </div>
                </div>
              )}
              {service.provider.location && (
                <p className="flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5" /> Serves {service.provider.location}
                </p>
              )}
              <CancellationPolicyNote policy={service.provider.cancellationPolicy} />
            </div>
            <div className="flex items-baseline justify-between border-t border-zinc-100 pt-3">
              <span className="text-xs uppercase tracking-wider text-brand-muted">Starting price</span>
              <span className="text-xl font-bold text-brand-text">{formatPrice(service.price)}</span>
            </div>
          </div>
        </aside>

        {/* Form */}
        <section className="rounded-2xl border border-zinc-200/80 bg-white p-6 shadow-xs md:col-span-3">
          <h1 className="mb-1 text-2xl font-extrabold tracking-tight">Request a booking</h1>
          <p className="mb-6 text-sm text-brand-muted">
            {service.provider.name} will confirm or decline. You won&apos;t be charged through Servo. Once they accept,
            cancelling inside the window shown needs a reason and counts as a late cancellation.
          </p>

          <form className="space-y-5" onSubmit={onSubmit} noValidate>
            <FormAlert message={formError} />
            {from && (
              <p data-book-again className="rounded-xl border border-brand-lavender-border bg-brand-lavender/40 p-3 text-xs text-brand-text">
                Booking again: the address and details from your job on {formatDateTime(from.scheduledAt)} are filled in.
                Pick a new time, and change anything else you need.
              </p>
            )}

            <FormField
              id="date"
              label="Date"
              type="date"
              min={localDay()}
              max={localDay(365)}
              error={errors.date?.message}
              {...register("date", { onChange: () => setValue("slot", "") })}
            />

            <SlotPicker
              date={date}
              providerName={service.provider.name}
              query={availability}
              error={slotError}
              selected={slot}
              register={register("slot")}
            />

            <FormField
              id="address"
              label="Service address"
              autoComplete="street-address"
              placeholder="Street, number, apartment, city"
              error={errors.address?.message}
              {...register("address")}
            />

            <TextareaField
              id="details"
              label="Details for the provider"
              rows={4}
              placeholder="What needs doing, access instructions, anything to bring…"
              hint="Optional"
              error={errors.details?.message}
              {...register("details")}
            />

            <SelectField
              id="repeat"
              label="Repeat"
              hint={`Each time one is done or cancelled, we ask ${service.provider.name} for the next, on the same day and time. Either of you can stop it.`}
              error={errors.repeat?.message}
              {...register("repeat")}
            >
              <option value="0">Just once</option>
              {REPEAT_OPTIONS.map((option) => (
                <option key={option.weeks} value={String(option.weeks)}>
                  {option.label}
                </option>
              ))}
            </SelectField>

            <button
              type="submit"
              disabled={createBooking.isPending}
              className="w-full rounded-xl bg-brand-primary px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-brand-primary-hover disabled:opacity-50"
            >
              {createBooking.isPending ? "Sending request…" : "Send booking request"}
            </button>
          </form>
        </section>
      </Scene>
    </div>
  );
}

function Notice({ title, body, action }: { title: string; body: string; action?: { href: string; label: string } }) {
  return (
    <div className="mx-auto max-w-md py-16 text-center">
      <h1 className="mb-2 text-2xl font-extrabold text-brand-text">{title}</h1>
      <p className="mb-6 text-sm text-brand-muted">{body}</p>
      {action && (
        <Link
          href={action.href}
          className="rounded-xl bg-brand-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-primary-hover"
        >
          {action.label}
        </Link>
      )}
    </div>
  );
}
