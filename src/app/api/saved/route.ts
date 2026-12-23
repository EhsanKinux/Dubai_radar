import { syncRequestSchema } from "@/entities/saved/schemas";
import { syncSaved } from "@/entities/saved/server/saved-service";
import type { SyncAnswer } from "@/entities/saved/types";
import { getSessionToken } from "@/entities/session/server/session";

const answer = (body: SyncAnswer) => Response.json(body, { headers: { "Cache-Control": "private, no-store" } });

/**
 * POST /api/saved
 *
 * The device sends what it changed and gets the account's whole saved list.
 * Without a session the answer is `signed-out`, not an error: visitors keep a
 * list on their device until they sign in.
 */
export async function POST(request: Request) {
  const token = await getSessionToken();
  if (!token) return answer({ status: "signed-out" });
  const body = syncRequestSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return Response.json({ error: "invalid" }, { status: 400 });
  try {
    return answer(await syncSaved(token, body.data));
  } catch (error) {
    console.error("Syncing the saved list failed", error);
    return Response.json({ error: "unavailable" }, { status: 503 });
  }
}
