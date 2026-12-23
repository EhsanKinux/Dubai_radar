"use client";

import { Building2, Landmark, MapPin, Users } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";

import { useSuggestions } from "@/entities/catalogue/hooks/use-suggestions";
import { buildingSearchHref } from "@/entities/catalogue/lib/format";
import type { Suggestion } from "@/shared/api/generated/model";
import { routes } from "@/shared/config/routes";
import { messages } from "@/shared/i18n";
import { cn } from "@/shared/lib/utils";
import { Input } from "@/shared/ui/input";

import { closeKeyboard } from "../lib/keyboard";
import { Searching } from "./search-form";

const copy = messages.search;

const icons = { area: MapPin, building: Building2, project: Landmark, developer: Users } as const;

/**
 * The search field with suggestions as you type (backend BE-031): any name a
 * community or building is known by, Arabic included, forgiving typos. A
 * building opens its page, a community filters by it; Enter without a pick
 * submits the form as typed. Follows the ARIA combobox pattern.
 */
export function SearchSuggest({
  id,
  name,
  defaultValue,
  placeholder,
}: {
  id: string;
  name: string;
  defaultValue: string;
  placeholder: string;
}) {
  const router = useRouter();
  const listId = useId();
  const [text, setText] = useState(defaultValue);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [isOpening, startOpening] = useTransition();
  const { suggestions } = useSuggestions(text);
  const showList = open && suggestions.length > 0;

  const choose = (suggestion: Suggestion) => {
    setOpen(false);
    closeKeyboard();
    if (suggestion.kind !== "building" && suggestion.kind !== "area") setText(suggestion.name);
    startOpening(() => {
      if (suggestion.kind === "building") router.push(routes.building(suggestion.id));
      else if (suggestion.kind === "area") router.push(buildingSearchHref({ area: suggestion.id }));
      else router.push(buildingSearchHref({ q: suggestion.name }));
    });
  };

  return (
    <div className="relative min-w-0 flex-1">
      <Input
        id={id}
        name={name}
        type="search"
        value={text}
        placeholder={placeholder}
        maxLength={100}
        enterKeyHint="search"
        autoComplete="off"
        role="combobox"
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={showList && active >= 0 ? `${listId}-${active}` : undefined}
        onChange={(event) => {
          setText(event.target.value);
          setOpen(true);
          setActive(-1);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={(event) => {
          if (!showList) return;
          if (event.key === "ArrowDown") {
            event.preventDefault();
            setActive((index) => (index + 1) % suggestions.length);
          } else if (event.key === "ArrowUp") {
            event.preventDefault();
            setActive((index) => (index <= 0 ? suggestions.length - 1 : index - 1));
          } else if (event.key === "Enter") {
            // Without a pick the form is sent as typed.
            if (active >= 0) {
              event.preventDefault();
              choose(suggestions[active]);
            } else setOpen(false);
          } else if (event.key === "Escape") {
            setOpen(false);
          }
        }}
      />
      <ul
        id={listId}
        role="listbox"
        aria-label={copy.suggestionsLabel}
        hidden={!showList}
        className="absolute inset-x-0 top-full z-30 mt-1 max-h-80 overflow-y-auto rounded-2xl border border-border bg-card p-1 shadow-xl"
      >
        {suggestions.map((suggestion, index) => {
          const Icon = icons[suggestion.kind as keyof typeof icons] ?? MapPin;
          return (
            <li
              key={`${suggestion.kind}-${suggestion.id}`}
              id={`${listId}-${index}`}
              role="option"
              aria-selected={index === active}
              // Keep focus in the field, so blur doesn't close the list before the click lands.
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => choose(suggestion)}
              className={cn(
                "flex min-h-12 cursor-pointer items-center gap-3 rounded-xl px-3 py-2",
                index === active ? "bg-raised" : "hover:bg-raised",
              )}
            >
              <Icon aria-hidden="true" className="size-4 shrink-0 text-primary" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-foreground">{suggestion.name}</span>
                <span className="block truncate text-xs text-muted-foreground">
                  {[
                    copy.suggestionKinds[suggestion.kind] ?? suggestion.kind,
                    suggestion.matchedName ? copy.alsoKnownAs(suggestion.matchedName) : undefined,
                    suggestion.kind !== "area" ? suggestion.areaName : undefined,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </span>
            </li>
          );
        })}
      </ul>
      <Searching pending={isOpening} />
    </div>
  );
}
