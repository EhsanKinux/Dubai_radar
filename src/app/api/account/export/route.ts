import { NextResponse } from "next/server";

import { getSessionToken } from "@/entities/session/server/session";
import { accountService } from "@/features/account/services";
import { authQuery, routes } from "@/shared/config/routes";

/** Relative, because behind a reverse proxy the server does not know its public address. */
const sessionEnded = () =>
  new Response(null, {
    status: 307,
    headers: { Location: `${routes.api.sessionEnded}?${authQuery.next}=${routes.profile}` },
  });

/**
 * "Download my data": the backend's export as a file. Same-origin links only
 * (the session cookie is `sameSite=lax`, and a GET changes nothing).
 */
export async function GET() {
  const token = await getSessionToken();
  if (!token) return sessionEnded();
  try {
    const result = await accountService.exportData(token);
    if (!result.ok) {
      if (result.problem.status === 401) return sessionEnded();
      return NextResponse.json({ code: result.problem.code }, { status: result.problem.status });
    }
    const date = result.value.exportedAt.slice(0, 10);
    return new NextResponse(JSON.stringify(result.value, null, 2), {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="dubai-radar-data-${date}.json"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("Exporting account data failed", error);
    return NextResponse.json({ code: "internal" }, { status: 500 });
  }
}
