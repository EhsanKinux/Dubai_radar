import type { Metadata } from "next";

import { Screen, ScreenHeader } from "@/components/layout/screen";
import { SavedList } from "@/features/listings/components/saved-list";
import { messages } from "@/i18n";

const copy = messages.saved;

export const metadata: Metadata = { title: copy.metaTitle };

/** Saved homes live on the device, so the list is read in the browser. */
export default function SavedPage() {
  return (
    <Screen>
      <ScreenHeader title={copy.title} />
      <main className="flex flex-1 flex-col pt-2">
        <SavedList />
      </main>
    </Screen>
  );
}
