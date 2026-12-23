import type { MapView } from "@/shared/api/generated/model";

import type { ViewTarget } from "../types";

/** A view as the tiles and the store name it. */
export const viewTarget = ({ kind, name }: MapView): ViewTarget => (name ? `${kind}:${name}` : kind);
