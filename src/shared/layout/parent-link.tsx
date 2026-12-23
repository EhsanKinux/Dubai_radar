"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";

import { slideBack } from "@/shared/lib/page-motion";
import { previousPage } from "@/shared/lib/previous-page";

/**
 * A link to the page this one belongs to, by its name. Someone who came from
 * there goes back to it, as in a phone's own apps: a new step in the history
 * would make the phone's Back lead here once more.
 */
export function ParentLink({
  href,
  className,
  children,
}: {
  href: string;
  className?: string;
  children: React.ReactNode;
}) {
  const router = useRouter();

  function goUp(event: React.MouseEvent) {
    // With one of these keys it opens in a tab of its own.
    if (event.metaKey || event.ctrlKey || event.shiftKey || previousPage() !== href) return;
    event.preventDefault();
    slideBack(() => router.back());
  }

  return (
    <Link href={href} onClick={goUp} className={className}>
      {children}
    </Link>
  );
}
