"use client";

import { useEffect, useRef, useState } from "react";
import { Lock, MessageCircle, Send } from "lucide-react";
import { MESSAGE_MAX_LENGTH } from "@servo/contracts";
import { FormAlert } from "@/components/auth/form-field";
import { useSendMessage, useThread, type ThreadKind } from "@/hooks/use-messages";
import { formatDateTime } from "@/lib/format";

interface MessageThreadProps {
  kind: ThreadKind;
  id: string;
  /** The booking's or stay's status: the thread reloads when it changes. */
  status: string;
  /** The other person, e.g. "Pat Provider". */
  otherName: string;
}

/** The conversation on a booking or stay, between its two people. */
export function MessageThread({ kind, id, status, otherName }: MessageThreadProps) {
  const thread = useThread(kind, id, status);
  const send = useSendMessage(kind, id);
  const [draft, setDraft] = useState("");
  const listRef = useRef<HTMLOListElement>(null);
  const messages = thread.data?.messages ?? [];
  const lastId = messages.at(-1)?.id;
  const lastMine = messages.findLast((m) => m.mine);

  // Keep the newest message in view.
  useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [lastId]);

  const submit = (event?: React.FormEvent) => {
    event?.preventDefault();
    if (!draft.trim() || send.isPending) return;
    send.mutate({ body: draft }, { onSuccess: () => setDraft("") });
  };

  return (
    <section
      id="messages"
      aria-labelledby="messages-heading"
      className="scroll-mt-24 rounded-2xl border border-zinc-200/80 bg-white p-6 shadow-xs"
    >
      <div className="mb-4 flex items-center gap-2">
        <MessageCircle className="h-5 w-5 text-brand-primary" aria-hidden />
        <h2 id="messages-heading" className="text-lg font-bold">
          Messages
        </h2>
      </div>
      <p className="-mt-2 mb-4 text-xs text-brand-muted">
        Between you and {otherName}. Only the two of you can read them.
      </p>

      {thread.isPending ? (
        <p className="py-6 text-center text-sm text-brand-muted">Loading messages…</p>
      ) : thread.isError ? (
        <FormAlert message={thread.error.message} />
      ) : (
        <>
          {messages.length === 0 && !thread.data.canSend ? null : messages.length === 0 ? (
            <p className="rounded-xl bg-zinc-50 px-4 py-6 text-center text-sm text-brand-muted">
              No messages yet. Ask a question, or share details like a gate code or where to park.
            </p>
          ) : (
            <ol ref={listRef} className="max-h-96 space-y-3 overflow-y-auto pr-1" aria-live="polite">
              {messages.map((message) => (
                <li key={message.id} className={`flex flex-col ${message.mine ? "items-end" : "items-start"}`}>
                  <div
                    className={`max-w-[85%] whitespace-pre-line break-words rounded-2xl px-4 py-2.5 text-sm ${
                      message.mine ? "rounded-br-md bg-brand-primary text-white" : "rounded-bl-md bg-zinc-100 text-brand-text"
                    }`}
                  >
                    {message.body}
                  </div>
                  <span className="mt-1 px-1 text-[11px] text-brand-muted">
                    {message.mine ? "You" : message.senderName} · {formatDateTime(message.createdAt)}
                    {message.id === lastMine?.id && message.readAt && " · Seen"}
                  </span>
                </li>
              ))}
            </ol>
          )}

          {thread.data.canSend ? (
            <form onSubmit={submit} className="mt-4 space-y-2">
              <FormAlert message={send.error?.message} />
              <label htmlFor="message-body" className="sr-only">
                Message to {otherName}
              </label>
              <textarea
                id="message-body"
                rows={3}
                maxLength={MESSAGE_MAX_LENGTH}
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) submit();
                }}
                placeholder={`Write to ${otherName}…`}
                className="w-full resize-y rounded-xl border border-input px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary/30"
              />
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs text-brand-muted">
                  {draft.length > MESSAGE_MAX_LENGTH - 200
                    ? `${MESSAGE_MAX_LENGTH - draft.length} characters left`
                    : (
                      <>
                        {/* Phones have no Ctrl key. */}
                        <span className="hidden sm:inline">Ctrl + Enter to send. </span>They get an email too.
                      </>
                    )}
                </span>
                <button
                  type="submit"
                  disabled={!draft.trim() || send.isPending}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-brand-primary px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-brand-primary-hover disabled:opacity-50"
                >
                  <Send className="h-4 w-4" aria-hidden />
                  {send.isPending ? "Sending…" : "Send"}
                </button>
              </div>
            </form>
          ) : (
            <p className="mt-4 flex items-start gap-2 rounded-xl bg-zinc-50 px-4 py-3 text-sm text-brand-muted">
              <Lock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              {thread.data.closedReason}
            </p>
          )}
        </>
      )}
    </section>
  );
}
