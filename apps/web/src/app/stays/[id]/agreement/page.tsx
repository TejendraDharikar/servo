"use client";

import { Suspense, use } from "react";
import Link from "next/link";
import { ArrowLeft, Printer } from "lucide-react";
import type { RentalDto } from "@servo/contracts";
import { Logo } from "@/components/brand/logo";
import { CenteredSpinner, PageShell } from "@/components/layout/page-shell";
import { useRental } from "@/hooks/use-rentals";
import { useRequireSignIn } from "@/hooks/use-require-sign-in";
import { formatPrice } from "@/lib/format";
import { RENTING_GUIDE_HREF, ROOM_TYPE_LABEL, formatDay, perUnit, stayLength } from "@/lib/rentals";

export default function AgreementSummaryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return (
    <PageShell width="max-w-3xl">
      <Suspense fallback={<CenteredSpinner />}>
        <AgreementSummary id={id} />
      </Suspense>
    </PageShell>
  );
}

/** Terms Servo doesn't record, left as blanks to fill in by hand. */
const TO_AGREE = [
  "Rent is paid on (date) by (method)",
  "The deposit is returned within ____ days of move-out, by (method)",
  "Bills and services included in the rent",
  "Notice either side gives to end the stay early",
  "Number of keys handed over",
  "Guests and overnight visitors",
];

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-1 gap-1 border-b border-zinc-100 py-2.5 sm:grid-cols-[180px_1fr] print:grid-cols-[180px_1fr]">
      <dt className="text-xs font-semibold uppercase tracking-wider text-brand-muted">{label}</dt>
      <dd className="text-sm">{children}</dd>
    </div>
  );
}

function AgreementSummary({ id }: { id: string }) {
  const { user, isLoading } = useRequireSignIn();
  const query = useRental(id, Boolean(user));

  if (isLoading || !user || query.isPending) return <CenteredSpinner />;
  if (query.isError) {
    return (
      <p role="alert" className="py-16 text-center text-sm text-red-700">
        {query.error.message}
      </p>
    );
  }

  const rental = query.data;
  const back = (
    <Link
      href={`/stays/${rental.id}`}
      className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-muted hover:text-brand-primary print:hidden"
    >
      <ArrowLeft className="h-4 w-4" /> Back to the stay
    </Link>
  );

  // The address is shared with the renter only once the host accepts; hosts always have it,
  // so the status decides for both.
  if (!rental.address || rental.status === "PENDING" || rental.status === "DECLINED" || rental.status === "CANCELLED") {
    return (
      <div className="space-y-6">
        {back}
        <div className="rounded-2xl border border-zinc-200/80 bg-white p-8 text-center shadow-xs">
          <h1 className="text-xl font-extrabold tracking-tight">No agreement summary yet</h1>
          <p className="mt-2 text-sm text-brand-muted">
            {rental.status === "PENDING"
              ? "It's ready once the host accepts the request."
              : "This stay wasn't accepted, so there's nothing to agree."}
          </p>
        </div>
      </div>
    );
  }

  return <Summary rental={rental} address={rental.address} back={back} />;
}

function Summary({ rental, address, back }: { rental: RentalDto; address: string; back: React.ReactNode }) {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        {back}
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-1.5 rounded-lg bg-brand-primary px-4 py-2 text-sm font-semibold text-white hover:bg-brand-primary-hover"
        >
          <Printer className="h-4 w-4" /> Print or save as PDF
        </button>
      </div>

      <article className="rounded-2xl border border-zinc-200/80 bg-white p-6 shadow-xs sm:p-10 print:border-0 print:p-0 print:shadow-none">
        <header className="mb-6">
          <div className="mb-5 flex items-center justify-between gap-4">
            <Logo markClassName="h-9 w-9 print:[print-color-adjust:exact]" />
            <p className="text-xs font-bold uppercase tracking-wider text-brand-primary">Stay {rental.id.slice(0, 8)}</p>
          </div>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight">Room agreement summary</h1>
          <p className="mt-2 text-sm text-brand-muted">
            What the host and renter agreed on Servo, with space for the rest. Fill in the gaps, both sign, and each keep
            a copy. This is a starting point, not a contract written for your location: local rules may add rights or
            requirements.
          </p>
        </header>

        <h2 className="mb-1 text-base font-bold">Agreed on Servo</h2>
        <dl className="mb-8">
          <Row label="Host">
            {rental.host.name} · {rental.host.phone ?? "no phone given"}
          </Row>
          <Row label="Renter">
            {rental.renter.name} · {rental.renter.phone ?? "no phone given"}
          </Row>
          <Row label="Room">
            {rental.listing.title} ({ROOM_TYPE_LABEL[rental.listing.roomType]})
            <span className="block">{address}</span>
          </Row>
          <Row label="Dates">
            Move in {formatDay(rental.startDate)}, move out {formatDay(rental.endDate)} (
            {stayLength(rental.stayType, rental.units)})
          </Row>
          <Row label="Rent">
            {formatPrice(rental.price)}
            {perUnit(rental.stayType)}, {formatPrice(rental.total)} in total
          </Row>
          <Row label="Deposit">
            {rental.deposit === null || rental.deposit === 0
              ? "No deposit"
              : `${formatPrice(rental.deposit)}, returned at the end of the stay minus agreed, itemised deductions for damage or unpaid rent`}
          </Row>
          <Row label="House rules">
            <span className="whitespace-pre-line">{rental.houseRules ?? "None listed"}</span>
          </Row>
        </dl>

        <h2 className="mb-1 text-base font-bold">Still to agree</h2>
        <dl className="mb-8">
          {TO_AGREE.map((item) => (
            <div key={item} className="border-b border-zinc-100 py-3">
              <dt className="text-sm">{item}</dt>
              <dd className="mt-6 border-b border-dashed border-zinc-300" aria-hidden />
            </div>
          ))}
        </dl>

        <h2 className="mb-3 text-base font-bold">Signatures</h2>
        <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 print:grid-cols-2">
          {[rental.host.name, rental.renter.name].map((name) => (
            <div key={name}>
              <div className="h-12 border-b border-zinc-400" aria-hidden />
              <p className="mt-1 text-xs text-brand-muted">{name} · date</p>
            </div>
          ))}
        </div>
      </article>

      <p className="text-xs text-brand-muted print:hidden">
        Not sure what to include?{" "}
        <Link href={RENTING_GUIDE_HREF} className="font-semibold text-brand-primary hover:underline">
          Read the guide to deposits and agreements
        </Link>
        .
      </p>
    </div>
  );
}
