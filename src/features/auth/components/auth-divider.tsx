import { messages } from "@/shared/i18n";

export function AuthDivider() {
  return (
    <div className="flex items-center gap-4 text-sm text-muted-foreground">
      <span aria-hidden="true" className="h-px flex-1 bg-border" />
      {messages.common.or}
      <span aria-hidden="true" className="h-px flex-1 bg-border" />
    </div>
  );
}
