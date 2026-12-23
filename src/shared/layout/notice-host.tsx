"use client";

import { CircleCheck } from "lucide-react";
import { useEffect } from "react";

import { noticeQuery, notices } from "@/shared/config/routes";
import { messages } from "@/shared/i18n";
import { closeNotice, showNotice, useNotice } from "@/shared/lib/notice";
import { Notice, NoticeArea } from "@/shared/ui/notice";

const SHOW_FOR_MS = 5000;

const fromAddress: Record<string, string> = {
  [notices.signedOut]: messages.notices.signedOut,
  [notices.accountDeleted]: messages.notices.accountDeleted,
};

/**
 * Shows what `showNotice` is given, for a few seconds. Also the message after
 * something that ends on another page (`?notice=` in the address): "You're
 * signed out", "Your account was deleted". Those arrive with a full page load,
 * and leave the address at once, so a reload or a shared link does not repeat
 * them.
 */
export function NoticeHost() {
  const { message } = useNotice();

  useEffect(() => {
    const url = new URL(window.location.href);
    const notice = url.searchParams.get(noticeQuery);
    if (notice === null) return;
    url.searchParams.delete(noticeQuery);
    // `null` state, as Next documents: its router then syncs to the new URL.
    window.history.replaceState(null, "", url);
    if (fromAddress[notice]) showNotice(fromAddress[notice]);
  }, []);

  useEffect(() => {
    if (!message) return;
    const timer = window.setTimeout(closeNotice, SHOW_FOR_MS);
    return () => window.clearTimeout(timer);
  }, [message]);

  return (
    <NoticeArea>
      {message ? <Notice icon={CircleCheck} message={message} onDismiss={closeNotice} /> : null}
    </NoticeArea>
  );
}
