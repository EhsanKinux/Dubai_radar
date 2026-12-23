"use client";

import { Check } from "lucide-react";
import { useState } from "react";

import { messages } from "@/shared/i18n";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";

import { billingPlans } from "../config/plans";

const copy = messages.plus;

const formatPrice = (amount: number) => `AED ${amount}`;

/**
 * The plans and the tour pack. Payments are not connected: every purchase
 * button shows the same notice instead of pretending to start a checkout.
 */
export function Plans() {
  const [noticeShown, setNoticeShown] = useState(false);
  const showNotice = () => setNoticeShown(true);

  return (
    <div className="grid gap-4">
      <div className="grid gap-4 md:grid-cols-2">
        <PlanCard
          name={copy.free.name}
          price={copy.free.price}
          features={copy.free.features(billingPlans.free.toursPerMonth)}
        >
          <p className="flex h-12 items-center justify-center rounded-xl bg-raised text-sm font-semibold text-muted-foreground">
            {copy.free.current}
          </p>
        </PlanCard>

        <PlanCard
          highlighted
          name={copy.plus.name}
          price={formatPrice(billingPlans.plus.monthlyPrice)}
          period={copy.perMonth}
          features={copy.plus.features(billingPlans.plus.toursPerMonth)}
        >
          <div className="grid gap-3">
            <Button type="button" onClick={showNotice}>
              {copy.plus.monthly}
            </Button>
            <Button type="button" variant="secondary" onClick={showNotice}>
              {copy.plus.yearly}, {formatPrice(billingPlans.plus.yearlyPrice)}
            </Button>
          </div>
        </PlanCard>
      </div>

      <section
        aria-labelledby="tour-pack-title"
        className="flex flex-col gap-4 rounded-3xl border border-border bg-card p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6"
      >
        <div>
          <h2 id="tour-pack-title" className="font-semibold text-foreground">
            {copy.pack.title}
          </h2>
          <p className="mt-1 max-w-md text-sm text-pretty text-muted-foreground">
            {copy.pack.body(billingPlans.tourPack.tours)}
          </p>
        </div>
        <Button type="button" variant="secondary" className="shrink-0" onClick={showNotice}>
          {copy.pack.action(billingPlans.tourPack.tours)}, {formatPrice(billingPlans.tourPack.price)}
        </Button>
      </section>

      <p role="status" className="min-h-10 text-sm text-pretty text-muted-foreground">
        {noticeShown ? copy.unavailable : null}
      </p>
    </div>
  );
}

function PlanCard({
  name,
  price,
  period,
  features,
  highlighted = false,
  children,
}: {
  name: string;
  price: string;
  period?: string;
  features: string[];
  highlighted?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section
      className={cn(
        "flex flex-col rounded-3xl border bg-card p-5 sm:p-6",
        highlighted ? "border-primary" : "border-border",
      )}
    >
      <h2 className={cn("font-semibold", highlighted ? "text-primary" : "text-foreground")}>
        {name}
      </h2>
      <p className="mt-2 font-display text-[2.5rem] leading-none text-foreground">
        {price}
        {period ? (
          <span className="font-sans text-sm text-muted-foreground"> {period}</span>
        ) : null}
      </p>
      <ul className="mt-5 mb-6 grid gap-2.5 text-sm text-foreground">
        {features.map((feature) => (
          <li key={feature} className="flex items-start gap-2.5">
            <Check aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-signal" />
            {feature}
          </li>
        ))}
      </ul>
      <div className="mt-auto">{children}</div>
    </section>
  );
}
