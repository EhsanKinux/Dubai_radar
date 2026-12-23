"use client";

import { Eye, EyeOff } from "lucide-react";
import { useState } from "react";

import { messages } from "@/shared/i18n";
import { cn } from "@/shared/lib/utils";

import { Input } from "./input";

const copy = messages.auth.fields;

/** Password input with a show/hide control, so typos can be checked. */
export function PasswordField({
  className,
  ...props
}: Omit<React.ComponentProps<"input">, "type">) {
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOff : Eye;

  return (
    <div className="relative">
      <Input type={visible ? "text" : "password"} className={cn("pe-12", className)} {...props} />
      <button
        type="button"
        aria-label={visible ? copy.hidePassword : copy.showPassword}
        onClick={() => setVisible((current) => !current)}
        className="absolute inset-y-0 end-0 grid w-12 place-items-center rounded-e-xl text-muted-foreground transition-colors duration-150 hover:text-foreground"
      >
        <Icon aria-hidden="true" className="size-5" />
      </button>
    </div>
  );
}
