import type { Metadata } from "next";

import { OnboardingFlow } from "@/features/onboarding/components/onboarding-flow";
import { messages } from "@/shared/i18n";

export const metadata: Metadata = {
  title: messages.onboarding.progressLabel,
  // A first-run screen, not a landing page.
  robots: { index: false },
};

export default function WelcomePage() {
  return <OnboardingFlow />;
}
