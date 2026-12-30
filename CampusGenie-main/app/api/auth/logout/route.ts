import { NextResponse } from "next/server";
import {
  buildAuthClearCookieHeader,
  forbiddenOriginResponse,
  verifySameOriginRequest,
} from "@/lib/auth";

export async function POST(request: Request) {
  if (!verifySameOriginRequest(request)) {
    return forbiddenOriginResponse();
  }

  const response = NextResponse.json(
    { authenticated: false },
    {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    }
  );
  response.headers.append("Set-Cookie", buildAuthClearCookieHeader());
  return response;
}
