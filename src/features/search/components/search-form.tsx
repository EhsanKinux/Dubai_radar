"use client";

import Form from "next/form";
import { useLinkStatus } from "next/link";
import { useFormStatus } from "react-dom";

import { routes } from "@/shared/config/routes";
import { messages } from "@/shared/i18n";

import { closeKeyboard } from "../lib/keyboard";

const copy = messages.search;

/**
 * The form of the search page. It is a plain GET form, so it works before (and
 * without) any script, and every search has a URL that can be shared. Once
 * script has loaded, only the results change and the page stays.
 */
export function SearchForm({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <Form action={routes.search} role="search" onSubmit={closeKeyboard} className={className}>
      {children}
      <SubmitStatus />
    </Form>
  );
}

function SubmitStatus() {
  const { pending } = useFormStatus();
  return <Searching pending={pending} />;
}

/**
 * Says that a search is under way: to a screen reader in words, to the page by
 * `data-searching`, which dims the results that are about to change.
 */
export function Searching({ pending }: { pending: boolean }) {
  return (
    <span role="status" data-searching={pending ? "" : undefined} className="sr-only">
      {pending ? copy.searching : null}
    </span>
  );
}

/** What "Show more" says. Belongs inside its link. */
export function ShowMoreLabel() {
  const { pending } = useLinkStatus();
  return pending ? copy.loadingMore : copy.showMore;
}
