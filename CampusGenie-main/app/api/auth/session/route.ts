import { NextResponse } from "next/server";
import {
  attachBrowserCookieHeader,
  getAuthSessionFromRequest,
  resolveOrCreateBrowserId,
} from "@/lib/auth";

export async function GET(request: Request) {
  const session = getAuthSessionFromRequest(request);
  const { setCookieHeader } = resolveOrCreateBrowserId(request);

  if (!session) {
    return attachBrowserCookieHeader(
      NextResponse.json(
        { authenticated: false },
        {
          status: 200,
          headers: { "Cache-Control": "no-store" },
        }
      ),
      setCookieHeader
    );
  }

  return attachBrowserCookieHeader(
    NextResponse.json(
      {
        authenticated: true,
        email: session.email,
      },
      {
        status: 200,
        headers: { "Cache-Control": "no-store" },
      }
    ),
    setCookieHeader
  );
}
