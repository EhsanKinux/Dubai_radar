import { MapPinOff } from "lucide-react";
import Link from "next/link";

import { routes } from "@/shared/config/routes";
import { messages } from "@/shared/i18n";
import { StatusScreen } from "@/shared/layout/status-screen";
import { Button } from "@/shared/ui/button";

export default function NotFound() {
  return (
    <StatusScreen icon={MapPinOff} title={messages.notFound.title} body={messages.notFound.body}>
      <Button asChild>
        <Link href={routes.home}>{messages.common.goHome}</Link>
      </Button>
    </StatusScreen>
  );
}
