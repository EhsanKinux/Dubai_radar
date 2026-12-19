import { MapPinOff } from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { routes } from "@/config/routes";
import { messages } from "@/i18n";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center px-safe pt-safe pb-safe text-center">
      <div className="grid size-16 place-items-center rounded-full border border-border bg-card">
        <MapPinOff aria-hidden="true" className="size-7 text-muted-foreground" />
      </div>
      <h1 className="mt-6 font-display text-4xl text-balance text-foreground">
        {messages.notFound.title}
      </h1>
      <p className="mt-3 text-pretty text-muted-foreground">{messages.notFound.body}</p>
      <Button asChild className="mt-8 w-full">
        <Link href={routes.home}>{messages.common.goHome}</Link>
      </Button>
    </main>
  );
}
