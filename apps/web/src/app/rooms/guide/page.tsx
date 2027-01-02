import type { Metadata } from "next";
import Link from "next/link";
import { CheckCircle2, FileText, Flag, Home, KeyRound, Wallet } from "lucide-react";
import { PageShell } from "@/components/layout/page-shell";
import { IconCube } from "@/components/visual/icon-cube";

export const metadata: Metadata = {
  title: "Deposits and agreements",
  alternates: { canonical: "/rooms/guide" },
  description: "How to handle deposits and put your stay in writing when you rent or host a room on Servo.",
};

const AGREEMENT_ITEMS = [
  "Both people's full names and how to contact them",
  "The full address and which room (and shared spaces) it covers",
  "Move-in and move-out dates",
  "The rent, when it's due and how it's paid",
  "The deposit: amount, what it covers, and when and how it comes back",
  "What's included: bills, internet, cleaning, furniture",
  "House rules, guests, and quiet hours",
  "How much notice either side gives to end early",
  "Keys: how many, and what happens if one is lost",
];

function Section({
  id,
  icon: Icon,
  title,
  children,
}: {
  id: string;
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-heading`} className="group reveal rounded-2xl border border-zinc-200/80 bg-white p-6 shadow-xs sm:p-8">
      <h2 id={`${id}-heading`} className="mb-4 flex items-center gap-3 text-xl font-bold">
        <IconCube size="sm">
          <Icon className="h-4 w-4" />
        </IconCube>
        {title}
      </h2>
      <div className="space-y-3 text-sm leading-relaxed text-zinc-700">{children}</div>
    </section>
  );
}

function Checklist({ items }: { items: string[] }) {
  return (
    <ul className="space-y-2">
      {items.map((item) => (
        <li key={item} className="flex gap-2">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
          {item}
        </li>
      ))}
    </ul>
  );
}

export default function RentingGuidePage() {
  return (
    <PageShell width="max-w-3xl">
      <div className="space-y-6">
        <div>
          <span className="mb-1 block text-xs font-bold uppercase tracking-wider text-brand-primary">Rooms</span>
          <h1 className="text-3xl font-extrabold tracking-tight">Deposits and agreements</h1>
          <p className="mt-2 text-sm leading-relaxed text-brand-muted">
            Servo helps renters and hosts find each other. Rent and deposits are paid directly between you, and the
            agreement is between you too: Servo doesn&apos;t take payments, hold deposits or write contracts. This page
            covers how to do both safely. Rules differ between countries and cities, so check your local housing or
            tenancy rules as well. This is general guidance, not legal advice.
          </p>
        </div>

        <nav aria-label="On this page" className="flex flex-wrap gap-2 text-xs font-semibold">
          {[
            ["#before-you-pay", "Before you pay"],
            ["#deposits", "Deposits"],
            ["#agreement", "The agreement"],
            ["#moving", "Moving in and out"],
            ["#hosts", "For hosts"],
          ].map(([href, label]) => (
            <a key={href} href={href} className="rounded-full border border-zinc-200 bg-white px-3 py-1.5 hover:bg-zinc-50">
              {label}
            </a>
          ))}
        </nav>

        <Section id="before-you-pay" icon={Wallet} title="Before you pay anything">
          <Checklist
            items={[
              "Wait until the host has accepted your request on Servo. Their address and phone number appear on your stay once they do.",
              "See the room first, in person or on a live video call, and check it matches the listing.",
              "Make sure you're dealing with the host on Servo: same name, same phone number. A verified badge means Servo has checked who they are.",
              "Agree the terms in writing before money changes hands (see below).",
              "Pay in a way you can trace, such as a bank transfer, and keep the record.",
            ]}
          />
          <p className="rounded-lg bg-red-50 px-3 py-2 text-red-800">
            Never pay by gift card, cryptocurrency or money transfer to someone you haven&apos;t met, and never pay to
            &quot;hold&quot; a room you haven&apos;t seen. These are the most common rental scams. If a host asks for
            this,{" "}
            <Link href="/rooms" className="font-semibold underline">
              report the room
            </Link>{" "}
            from its page.
          </p>
        </Section>

        <Section id="deposits" icon={Wallet} title="Deposits">
          <p>
            A deposit protects the host against damage or unpaid rent. It is still the renter&apos;s money: it comes
            back at the end of the stay, minus any agreed, documented deductions.
          </p>
          <p>
            <span className="font-semibold">How much.</span> For monthly rooms, a deposit of about one month&apos;s rent
            is common; many places set a legal maximum. Short nightly stays often have no deposit or a small one. Servo
            shows each room&apos;s deposit next to its rent, so a deposit far above the norm is easy to spot.
          </p>
          <p>
            <span className="font-semibold">Get a receipt.</span> It should name you both, the room, the amount, the
            date, and when the deposit will be returned.
          </p>
          <p>
            <span className="font-semibold">Protection.</span> In some places the host must put a deposit in a
            government-approved protection scheme and tell you which one. Check whether that applies where the room is.
          </p>
          <p>
            <span className="font-semibold">Getting it back.</span> Walk round the room together on move-out day.
            Deductions should only cover damage beyond normal wear and tear, cleaning beyond what was agreed, or unpaid
            rent, and the host should list each one with the amount. Agree a deadline for the return in writing, for
            example 14 days after move-out.
          </p>
          <p>
            The deposit on your stay is the one listed when you asked for the room. If the host changes it later, your
            stay keeps the original amount.
          </p>
        </Section>

        <Section id="agreement" icon={FileText} title="Put the agreement in writing">
          <p>
            Even for a short stay, a written agreement prevents most disputes. It can be a simple signed page or an
            exchange of messages you both keep. For longer stays, your local authority or a tenants&apos; organisation
            may have a standard agreement to use. Local law can give renters rights whatever the agreement says.
          </p>
          <p className="font-semibold">Cover at least:</p>
          <Checklist items={AGREEMENT_ITEMS} />
          <p>
            Once a host accepts, each stay on Servo has an <span className="font-semibold">agreement summary</span> with
            the details you already agreed here (names, address, dates, rent, deposit, house rules) and space for the
            rest. Print it or save it as a PDF, fill in the gaps, and both sign. Find it from your stay under{" "}
            <Link href="/stays" className="font-semibold text-brand-primary hover:underline">
              My stays
            </Link>
            .
          </p>
        </Section>

        <Section id="moving" icon={KeyRound} title="Moving in and out">
          <Checklist
            items={[
              "On move-in day, go round the room together and take dated photos of its condition and any existing damage.",
              "Note what furniture and items are there (an inventory), and meter readings if bills are shared.",
              "Write down how many keys were handed over.",
              "On move-out day, do the same walk-round and compare with the move-in photos.",
              "Return all keys and agree any deductions from the deposit in writing.",
            ]}
          />
        </Section>

        <Section id="hosts" icon={Home} title="For hosts">
          <Checklist
            items={[
              "Ask for a deposit only after you've accepted the request, and give a receipt.",
              "Keep the deposit no higher than local rules allow, and protect it if the law requires.",
              "Give the renter a written agreement before they move in, using the agreement summary as a starting point.",
              "Return the deposit by the agreed date, with a written list of any deductions.",
              "Your listed deposit and house rules are what renters agree to when they ask. Changing them later doesn't change stays already requested.",
            ]}
          />
        </Section>

        <section className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
          <Flag className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            Something feels wrong about a room or a host? Use <span className="font-semibold">Report this room</span> on
            the room&apos;s page. Servo&apos;s team reviews every report.
          </p>
        </section>
      </div>
    </PageShell>
  );
}
