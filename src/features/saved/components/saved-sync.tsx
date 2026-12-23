"use client";

import { Heart } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

import { useSaved } from "@/entities/saved/hooks/use-saved";
import { syncSaved, undoRemove } from "@/entities/saved/lib/commands";
import { setSavedState, type SavedNotice } from "@/entities/saved/lib/store";
import { guestOnlyRoutes, routes } from "@/shared/config/routes";
import { messages } from "@/shared/i18n";
import { Button } from "@/shared/ui/button";
import { Notice, NoticeArea } from "@/shared/ui/notice";

const copy = messages.saved.notices;

/** Coming back to the app asks the account again, but not on every switch of tabs. */
const RECHECK_AFTER_MS = 60_000;
const NOTICE_MS = 6000;

const isAuthPage = (pathname: string) => (guestOnlyRoutes as readonly string[]).includes(pathname);

/**
 * Keeps the saved list in step with the account while the app is open: at the
 * start, right after signing in, when the connection returns, and on coming
 * back to the app. Also shows the list's short messages. Reads the pathname:
 * render inside <Suspense>.
 */
export function SavedSync() {
  const pathname = usePathname();
  const previous = useRef<string | null>(null);

  useEffect(() => {
    const cameFrom = previous.current;
    previous.current = pathname;
    // The first page, or the one after signing in or up.
    if (cameFrom === null || (isAuthPage(cameFrom) && !isAuthPage(pathname))) void syncSaved();
  }, [pathname]);

  useEffect(() => {
    let checkedAt = Date.now();
    const sync = () => {
      checkedAt = Date.now();
      void syncSaved();
    };
    const onVisible = () => {
      if (document.visibilityState === "visible" && Date.now() - checkedAt > RECHECK_AFTER_MS) sync();
    };
    window.addEventListener("online", sync);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener("online", sync);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  return <SavedNotices />;
}

const close = () => setSavedState({ notice: null });

function noticeText(notice: SavedNotice): string {
  switch (notice.type) {
    case "removed":
      return copy.removed(notice.entry.item.name);
    case "gone":
      return copy.gone(notice.count);
    default:
      return copy[notice.type];
  }
}

function SavedNotices() {
  const { notice } = useSaved();

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(close, NOTICE_MS);
    return () => window.clearTimeout(timer);
  }, [notice]);

  return (
    <NoticeArea>
      {notice ? (
        <Notice icon={Heart} message={noticeText(notice)} onDismiss={close}>
          {notice.type === "guest" ? (
            <Button asChild variant="ghost" size="sm" className="px-3">
              <Link href={routes.signIn} onClick={close}>
                {copy.signIn}
              </Link>
            </Button>
          ) : null}
          {notice.type === "removed" ? (
            <Button type="button" variant="ghost" size="sm" className="px-3" onClick={() => void undoRemove(notice.entry)}>
              {copy.undo}
            </Button>
          ) : null}
        </Notice>
      ) : null}
    </NoticeArea>
  );
}
