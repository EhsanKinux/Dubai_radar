import { storageKeys } from "@/shared/config/storage-keys";

import { writeStorage } from "./browser-storage";

/**
 * Records that this visitor has seen (or chosen to skip) the introduction.
 * The boot script reads the same key to decide whether to show it again.
 */
export function markOnboarded(): void {
  writeStorage("local", storageKeys.onboarded, "1");
}
