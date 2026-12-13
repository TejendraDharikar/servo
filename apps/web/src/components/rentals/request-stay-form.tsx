"use client";

import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import type { RoomListingDto } from "@servo/contracts";
import { FormAlert, FormField, SelectField, TextareaField } from "@/components/auth/form-field";
import { useRequestStay } from "@/hooks/use-rentals";
import { applyApiFieldErrors } from "@/lib/form-errors";
import { formatPrice } from "@/lib/format";
import { MAX_STAY, addMonthsToDay, formatDay, laterDay, nightsBetween, stayLength, todayLocal } from "@/lib/rentals";

const requestSchema = z.object({
  startDate: z.string().min(1, "Choose a date."),
  /** Nightly rooms: the check-out day. */
  endDate: z.string(),
  /** Monthly rooms: how many months. */
  months: z.number(),
  message: z.string().trim().max(1000, "Keep the message under 1000 characters."),
});

type RequestValues = z.infer<typeof requestSchema>;

/** Works out the move-out day and stay length, or a problem to show. */
function stayFor(room: RoomListingDto, values: Partial<RequestValues>) {
  const { startDate, endDate, months } = values;
  if (!startDate) return null;
  if (room.stayType === "MONTHLY") {
    const count = Number(months) || room.minStay;
    return { endDate: addMonthsToDay(startDate, count), units: count };
  }
  if (!endDate) return null;
  const nights = nightsBetween(startDate, endDate);
  if (nights <= 0) return { error: "Check-out must be after check-in." };
  if (nights < room.minStay) return { error: `The minimum stay is ${stayLength("NIGHTLY", room.minStay)}.` };
  if (nights > MAX_STAY.NIGHTLY) return { error: `The longest stay is ${stayLength("NIGHTLY", MAX_STAY.NIGHTLY)}.` };
  return { endDate, units: nights };
}

export function RequestStayForm({ room }: { room: RoomListingDto }) {
  const router = useRouter();
  const requestStay = useRequestStay();
  const earliest = laterDay(todayLocal(), room.availableFrom);
  const monthly = room.stayType === "MONTHLY";

  const {
    register,
    handleSubmit,
    control,
    setError,
    formState: { errors },
  } = useForm<RequestValues>({
    resolver: zodResolver(requestSchema),
    defaultValues: { startDate: earliest, endDate: "", months: room.minStay, message: "" },
  });

  const values = useWatch({ control });
  const stay = stayFor(room, values);
  const monthOptions = Array.from({ length: MAX_STAY.MONTHLY - room.minStay + 1 }, (_, i) => room.minStay + i);

  const submit = handleSubmit(async (form) => {
    const planned = stayFor(room, form);
    if (!planned || "error" in planned) {
      setError("endDate", { message: planned?.error ?? "Choose your check-out date." });
      return;
    }
    try {
      const rental = await requestStay.mutateAsync({
        listingId: room.id,
        startDate: form.startDate,
        endDate: planned.endDate!,
        message: form.message || null,
      });
      router.push(`/stays/${rental.id}?new=1`);
    } catch (err) {
      applyApiFieldErrors(err, setError, ["startDate", "endDate", "message"] as const);
    }
  });

  return (
    <form className="space-y-4" onSubmit={submit} noValidate>
      <FormAlert message={requestStay.error?.message} />
      <div className="grid grid-cols-2 gap-3">
        <FormField
          id="startDate"
          label={monthly ? "Move in" : "Check in"}
          type="date"
          min={earliest}
          error={errors.startDate?.message}
          {...register("startDate")}
        />
        {monthly ? (
          <SelectField id="months" label="For" {...register("months", { valueAsNumber: true })}>
            {monthOptions.map((n) => (
              <option key={n} value={n}>
                {stayLength("MONTHLY", n)}
              </option>
            ))}
          </SelectField>
        ) : (
          <FormField
            id="endDate"
            label="Check out"
            type="date"
            min={values.startDate || earliest}
            error={errors.endDate?.message}
            {...register("endDate")}
          />
        )}
      </div>

      <TextareaField
        id="message"
        label="Message to the host"
        rows={3}
        placeholder="Introduce yourself: why you're moving, who's staying, anything they should know."
        hint="Optional, but hosts are much more likely to say yes."
        error={errors.message?.message}
        {...register("message")}
      />

      {stay && "units" in stay && stay.units && (
        <dl className="space-y-1.5 rounded-xl bg-zinc-50 p-4 text-sm">
          <div className="flex justify-between">
            <dt className="text-brand-muted">
              {formatPrice(room.price)} × {stayLength(room.stayType, stay.units)}
            </dt>
            <dd className="font-semibold">{formatPrice(Math.round(room.price * stay.units * 100) / 100)}</dd>
          </div>
          {monthly && stay.endDate && (
            <div className="flex justify-between text-xs text-brand-muted">
              <dt>Move out</dt>
              <dd>{formatDay(stay.endDate)}</dd>
            </div>
          )}
          {room.deposit !== null && (
            <div className="flex justify-between text-xs text-brand-muted">
              <dt>Deposit (paid to the host once you&apos;ve seen the room)</dt>
              <dd>{formatPrice(room.deposit)}</dd>
            </div>
          )}
        </dl>
      )}
      {stay && "error" in stay && !errors.endDate && <p className="text-xs text-red-600">{stay.error}</p>}

      <button
        type="submit"
        disabled={requestStay.isPending}
        className="w-full rounded-xl bg-brand-primary px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-brand-primary-hover disabled:opacity-50"
      >
        {requestStay.isPending ? "Sending…" : "Request to stay"}
      </button>
      <p className="text-center text-xs text-brand-muted">
        You won&apos;t pay anything through Servo. The host sees your request and answers here.
      </p>
    </form>
  );
}
