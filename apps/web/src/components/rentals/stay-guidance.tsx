import Link from "next/link";
import { FileText, ShieldCheck } from "lucide-react";
import type { RentalDto } from "@servo/contracts";
import { RENTING_GUIDE_HREF } from "@/lib/rentals";

/** What to do next about money and paperwork, for this side of the stay. */
function steps(rental: RentalDto): string[] | null {
  const asHost = rental.viewerRole === "host";
  const hasDeposit = rental.deposit !== null && rental.deposit > 0;
  switch (rental.status) {
    case "PENDING":
      return asHost
        ? null
        : [
            `Don't pay anything yet. Wait for ${rental.host.name} to accept here on Servo.`,
            "Never pay to hold a room you haven't seen, or by gift card or crypto.",
          ];
    case "ACCEPTED":
      return asHost
        ? [
            "Show the renter the room (in person or on a live video call) before taking any money.",
            "Agree the terms in writing: start from the agreement summary.",
            hasDeposit ? "Give a receipt for the deposit, and protect it if local rules require it." : null,
            "On move-in day, take dated photos of the room together.",
          ].filter((s): s is string => s !== null)
        : [
            "See the room before you pay, and check the host's name and phone match this page.",
            "Agree the terms in writing: start from the agreement summary.",
            hasDeposit ? "Pay the deposit in a traceable way and get a receipt." : null,
            "On move-in day, take dated photos of the room together.",
          ].filter((s): s is string => s !== null);
    case "ACTIVE":
      return ["Before move-out, agree a time to walk round the room together and hand back the keys."];
    case "ENDED":
      if (!hasDeposit) return null;
      return asHost
        ? ["Return the deposit by the agreed date, with a written list of any deductions."]
        : ["Your deposit should come back by the agreed date. Ask for a written list of any deductions."];
    default:
      return null;
  }
}

export function StayGuidance({ rental }: { rental: RentalDto }) {
  const list = steps(rental);
  const hasSummary = ["ACCEPTED", "ACTIVE", "ENDED"].includes(rental.status);
  if (!list && !hasSummary) return null;

  return (
    <section
      aria-labelledby="stay-guidance-heading"
      className="rounded-2xl border border-zinc-200/80 bg-white p-6 shadow-xs"
    >
      <h2 id="stay-guidance-heading" className="mb-3 flex items-center gap-2 text-base font-bold">
        <ShieldCheck className="h-5 w-5 text-brand-primary" />
        Deposit and agreement
      </h2>
      {list && (
        <ul className="mb-4 list-disc space-y-1.5 pl-5 text-sm text-zinc-700">
          {list.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
        {hasSummary && (
          <Link
            href={`/stays/${rental.id}/agreement`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 px-3 py-1.5 font-semibold hover:bg-zinc-50"
          >
            <FileText className="h-4 w-4" /> Agreement summary
          </Link>
        )}
        <Link href={RENTING_GUIDE_HREF} className="font-semibold text-brand-primary hover:underline">
          Guide to deposits and agreements
        </Link>
      </div>
    </section>
  );
}
