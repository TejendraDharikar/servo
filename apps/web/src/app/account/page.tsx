"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { CalendarDays, CheckCircle2, Copy, KeyRound, Mail, Trash2, UserRound } from "lucide-react";
import { EMAIL_TOPICS, EMAIL_TOPIC_INFO, type AuthUser } from "@servo/contracts";
import { FormField } from "@/components/auth/form-field";
import { CenteredSpinner, PageShell } from "@/components/layout/page-shell";
import { useChangePassword, useDeleteAccount, useUpdateAccount } from "@/hooks/use-auth";
import { useEmailPreferences, useUpdateEmailPreferences } from "@/hooks/use-email-preferences";
import { useCalendarFeed, useChangeCalendarFeed } from "@/hooks/use-calendar-feed";
import { publicApiUrl } from "@/lib/api-client";
import { useRequireSignIn } from "@/hooks/use-require-sign-in";
import { formatMonthYear } from "@/lib/format";

export default function AccountPage() {
  return (
    <PageShell width="max-w-2xl">
      <Suspense fallback={<CenteredSpinner />}>
        <Account />
      </Suspense>
    </PageShell>
  );
}

function Account() {
  const { user, isLoading } = useRequireSignIn();
  if (isLoading || !user) return <CenteredSpinner />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-4xl font-semibold tracking-tight">Account</h1>
        <p className="mt-1 text-brand-muted">
          {user.email} · member since {formatMonthYear(user.createdAt)}
        </p>
      </div>
      <ProfileSection user={user} />
      <EmailsSection />
      <CalendarSection />
      <PasswordSection />
      <DeleteSection isAdmin={user.role === "ADMIN"} />
    </div>
  );
}

function Section({
  id,
  icon: Icon,
  title,
  description,
  tone = "default",
  children,
}: {
  id?: string;
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: React.ReactNode;
  tone?: "default" | "danger";
  children: React.ReactNode;
}) {
  return (
    <section
      id={id}
      className={`rounded-2xl border bg-white p-6 shadow-xs sm:p-8 ${tone === "danger" ? "border-red-200" : "border-zinc-200/80"}`}
    >
      <h2 className="flex items-center gap-2 text-xl">
        <Icon className={`h-5 w-5 ${tone === "danger" ? "text-red-600" : "text-brand-primary"}`} />
        {title}
      </h2>
      <p className="mt-1 mb-5 text-sm text-brand-muted">{description}</p>
      {children}
    </section>
  );
}

function Saved({ children }: { children: React.ReactNode }) {
  return (
    <p role="status" className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-700">
      <CheckCircle2 className="h-4 w-4" /> {children}
    </p>
  );
}

function ErrorText({ children }: { children: React.ReactNode }) {
  return (
    <p role="alert" className="text-sm text-red-700">
      {children}
    </p>
  );
}

const primary =
  "rounded-lg bg-brand-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-primary-hover disabled:opacity-60";

function ProfileSection({ user }: { user: AuthUser }) {
  const update = useUpdateAccount();
  const [name, setName] = useState(user.name);
  const [phone, setPhone] = useState(user.phone ?? "");
  const changed = name.trim() !== user.name || phone.trim() !== (user.phone ?? "");

  return (
    <Section
      icon={UserRound}
      title="Your details"
      description="Your name shows on your bookings, stays and reviews. Your phone number is only shared as the privacy policy describes."
    >
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          update.mutate({ name: name.trim(), phone: phone.trim() });
        }}
      >
        <FormField id="name" label="Name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} required />
        <FormField
          id="phone"
          label="Phone"
          type="tel"
          autoComplete="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          hint="Optional for customers. Hosts need one."
        />
        <p className="text-xs text-brand-muted">
          To change your email, contact the Servo team (see the{" "}
          <Link href="/privacy#your-choices" className="font-semibold text-brand-primary hover:underline">
            privacy policy
          </Link>
          ).
        </p>
        <div className="flex flex-wrap items-center gap-4">
          <button type="submit" disabled={!changed || update.isPending} className={primary}>
            {update.isPending ? "Saving…" : "Save details"}
          </button>
          {update.isSuccess && !changed && <Saved>Saved</Saved>}
        </div>
        {update.isError && <ErrorText>{update.error.message}</ErrorText>}
      </form>
    </Section>
  );
}

/** Optional emails, each saved as soon as it's switched. */
function EmailsSection() {
  const preferences = useEmailPreferences();
  const update = useUpdateEmailPreferences();

  return (
    <Section
      id="emails"
      icon={Mail}
      title="Emails"
      description="Choose which optional emails you get. Emails about your account, password, bookings and stays always arrive."
    >
      {preferences.isError ? (
        <ErrorText>{preferences.error.message}</ErrorText>
      ) : !preferences.data ? (
        <p className="text-sm text-brand-muted">Loading…</p>
      ) : (
        <ul className="divide-y divide-zinc-100">
          {EMAIL_TOPICS.map((topic) => {
            const on = update.isPending && update.variables?.[topic] !== undefined ? update.variables[topic]! : preferences.data[topic];
            return (
              <li key={topic} className="flex items-start justify-between gap-4 py-3 first:pt-0 last:pb-0">
                <label htmlFor={`email-${topic}`} className="cursor-pointer">
                  <span className="block text-sm font-semibold">{EMAIL_TOPIC_INFO[topic].label}</span>
                  <span className="block text-sm text-brand-muted">{EMAIL_TOPIC_INFO[topic].description}</span>
                </label>
                <input
                  id={`email-${topic}`}
                  type="checkbox"
                  role="switch"
                  aria-checked={on}
                  checked={on}
                  disabled={update.isPending}
                  onChange={(e) => update.mutate({ [topic]: e.target.checked })}
                  className="mt-1 h-5 w-9 shrink-0 cursor-pointer appearance-none rounded-full bg-zinc-300 transition-colors before:block before:h-4 before:w-4 before:translate-x-0.5 before:rounded-full before:bg-white before:shadow before:transition-transform checked:bg-brand-primary checked:before:translate-x-[18px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-primary disabled:opacity-60"
                />
              </li>
            );
          })}
        </ul>
      )}
      <div className="mt-3 min-h-5">
        {update.isError ? <ErrorText>{update.error.message}</ErrorText> : update.isSuccess && <Saved>Saved</Saved>}
      </div>
    </Section>
  );
}

const secondary =
  "inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-4 py-2 text-sm font-semibold hover:bg-zinc-50 disabled:opacity-60";

/** A private feed of the person's accepted jobs and stays, for calendar apps to subscribe to. */
function CalendarSection() {
  const feed = useCalendarFeed();
  const change = useChangeCalendarFeed();
  const [copied, setCopied] = useState(false);
  const token = feed.data?.token ?? null;
  // Calendar apps need the full address. Only built in the browser, once the link has loaded.
  const url = token && typeof window !== "undefined" ? publicApiUrl(`/calendar/feed/${token}.ics`, window.location.origin) : null;
  const webcal = url?.replace(/^https?:/, "webcal:");

  const act = (action: "on" | "reset" | "off") => {
    setCopied(false);
    change.mutate({ action });
  };

  return (
    <Section
      id="calendar"
      icon={CalendarDays}
      title="Calendar"
      description="See your accepted jobs and stays in Google Calendar, Apple Calendar or Outlook. They update by themselves, usually within a few hours."
    >
      {feed.isError ? (
        <ErrorText>{feed.error.message}</ErrorText>
      ) : !feed.data ? (
        <p className="text-sm text-brand-muted">Loading…</p>
      ) : !url ? (
        <button id="calendar-feed-on" type="button" onClick={() => act("on")} disabled={change.isPending} className={primary}>
          {change.isPending ? "Turning on…" : "Get a calendar link"}
        </button>
      ) : (
        <div className="space-y-4">
          <div>
            <label htmlFor="calendar-feed-url" className="mb-1.5 block text-sm font-semibold">
              Your private calendar link
            </label>
            <div className="flex gap-2">
              <input
                id="calendar-feed-url"
                readOnly
                value={url}
                onFocus={(e) => e.target.select()}
                className="min-w-0 flex-1 rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 font-mono text-xs"
              />
              <button
                type="button"
                className={secondary}
                onClick={() => void navigator.clipboard?.writeText(url).then(() => setCopied(true), () => setCopied(false))}
              >
                <Copy className="h-4 w-4" /> {copied ? "Copied" : "Copy"}
              </button>
            </div>
            <p className="mt-1.5 text-xs text-brand-muted">
              Anyone with this link can see the times and addresses on it, so keep it to yourself. If it gets out, get a new
              one: the old link stops working.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 text-sm">
            <a
              href={`https://calendar.google.com/calendar/r?cid=${encodeURIComponent(webcal!)}`}
              target="_blank"
              rel="noopener noreferrer"
              className={secondary}
            >
              Add to Google Calendar
            </a>
            <a href={webcal} className={secondary}>
              Add to Apple Calendar or Outlook
            </a>
          </div>
          <div className="flex flex-wrap gap-4 border-t border-zinc-100 pt-4 text-sm">
            <button
              id="calendar-feed-reset"
              type="button"
              onClick={() => act("reset")}
              disabled={change.isPending}
              className="font-semibold text-brand-primary hover:underline disabled:opacity-60"
            >
              Get a new link
            </button>
            <button
              id="calendar-feed-off"
              type="button"
              onClick={() => act("off")}
              disabled={change.isPending}
              className="font-semibold text-red-700 hover:underline disabled:opacity-60"
            >
              Turn off
            </button>
          </div>
        </div>
      )}
      <div className="mt-3 min-h-5">
        {change.isError ? (
          <ErrorText>{change.error.message}</ErrorText>
        ) : (
          change.isSuccess && (
            <Saved>
              {change.variables?.action === "off"
                ? "Turned off. Calendars that used the link stop updating."
                : change.variables?.action === "reset"
                  ? "New link ready. Calendars using the old one stop updating."
                  : "Your link is ready."}
            </Saved>
          )
        )}
      </div>
    </Section>
  );
}

function PasswordSection() {
  const change = useChangePassword();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const mismatch = confirm.length > 0 && next !== confirm;

  return (
    <Section
      icon={KeyRound}
      title="Password"
      description="Changing it signs you out on every other device."
    >
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (mismatch) return;
          change.mutate(
            { currentPassword: current, newPassword: next },
            {
              onSuccess: () => {
                setCurrent("");
                setNext("");
                setConfirm("");
              },
            },
          );
        }}
      >
        <FormField
          id="current-password"
          label="Current password"
          type="password"
          autoComplete="current-password"
          value={current}
          onChange={(e) => setCurrent(e.target.value)}
          required
        />
        <FormField
          id="new-password"
          label="New password"
          type="password"
          autoComplete="new-password"
          minLength={8}
          maxLength={72}
          value={next}
          onChange={(e) => setNext(e.target.value)}
          hint="At least 8 characters."
          required
        />
        <FormField
          id="confirm-password"
          label="New password again"
          type="password"
          autoComplete="new-password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          error={mismatch ? "The passwords don't match." : undefined}
          required
        />
        <div className="flex flex-wrap items-center gap-4">
          <button type="submit" disabled={change.isPending || mismatch} className={primary}>
            {change.isPending ? "Changing…" : "Change password"}
          </button>
          {change.isSuccess && <Saved>Password changed. Other devices are signed out.</Saved>}
        </div>
        {change.isError && <ErrorText>{change.error.message}</ErrorText>}
      </form>
    </Section>
  );
}

function DeleteSection({ isAdmin }: { isAdmin: boolean }) {
  const remove = useDeleteAccount();
  const [password, setPassword] = useState("");
  const [understood, setUnderstood] = useState(false);

  return (
    <Section
      icon={Trash2}
      title="Delete account"
      tone="danger"
      description="This can't be undone."
    >
      {isAdmin ? (
        <p className="text-sm text-zinc-700">
          Admin accounts can&apos;t be deleted here, so the moderation history stays accountable. Ask another admin to
          remove your access.
        </p>
      ) : (
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            remove.mutate(
              { password },
              {
                // A full page load on purpose: the session is gone, so nothing cached for it should
                // survive, and a client-side push would race the sign-in guard on this page.
                // eslint-disable-next-line @next/next/no-location-assign-relative-destination
                onSuccess: () => window.location.assign("/"),
              },
            );
          }}
        >
          <ul className="list-disc space-y-1.5 pl-5 text-sm text-zinc-700">
            <li>Your name, email, phone and profiles are wiped, and you&apos;re signed out everywhere.</li>
            <li>Your services and rooms come off Servo, and pending requests are cancelled.</li>
            <li>
              Finished bookings, stays and reviews stay in the other person&apos;s history, shown as from
              &quot;Deleted user&quot;.
            </li>
            <li>Bookings or stays that are accepted or under way need to finish or be cancelled first.</li>
          </ul>
          <FormField
            id="delete-password"
            label="Your password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          <label className="flex items-start gap-2.5 text-sm text-zinc-700">
            <input
              type="checkbox"
              checked={understood}
              onChange={(e) => setUnderstood(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-red-600"
            />
            I understand my account will be deleted for good.
          </label>
          <button
            type="submit"
            disabled={!understood || !password || remove.isPending}
            className="rounded-lg bg-red-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50"
          >
            {remove.isPending ? "Deleting…" : "Delete my account"}
          </button>
          {remove.isError && <ErrorText>{remove.error.message}</ErrorText>}
        </form>
      )}
    </Section>
  );
}
