// src/routes/api/github/oauth/start.ts
import { createFileRoute } from "@tanstack/react-router";
import { requireUser, authErrorResponse } from "@/lib/auth.server";

export const Route = createFileRoute("/api/github/oauth/start")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        try {
          await requireUser(request);
        } catch (authErr) {
          return authErrorResponse(authErr);
        }
        const clientId = process.env.GITHUB_OAUTH_CLIENT_ID;
        if (!clientId) {
          return new Response("GitHub OAuth not configured", { status: 500 });
        }
        const url = new URL(request.url);
        const redirectUri = `${url.origin}/api/github/oauth/callback`;
        const state = crypto.randomUUID();
        const authUrl = new URL("https://github.com/login/oauth/authorize");
        authUrl.searchParams.set("client_id", clientId);
        authUrl.searchParams.set("redirect_uri", redirectUri);
        authUrl.searchParams.set("scope", "repo read:user");
        authUrl.searchParams.set("state", state);
        const cookie = `gh_oauth_state=${state}; Path=/; HttpOnly; SameSite=Lax; Max-Age=600`;
        // JSON mode lets the SPA call this with a bearer token, then navigate.
        const wantsJson = new URL(request.url).searchParams.get("mode") === "json";
        if (wantsJson) {
          return new Response(JSON.stringify({ success: true, data: { url: authUrl.toString() } }), {
            status: 200,
            headers: { "Content-Type": "application/json", "Set-Cookie": cookie },
          });
        }
        return new Response(null, {
          status: 302,
          headers: {
            Location: authUrl.toString(),
            "Set-Cookie": cookie,
          },
        });
      },
    },
  },
});
