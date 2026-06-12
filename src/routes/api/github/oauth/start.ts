// src/routes/api/github/oauth/start.ts
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/github/oauth/start")({
  server: {
    handlers: {
      GET: async ({ request }) => {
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
        return new Response(null, {
          status: 302,
          headers: {
            Location: authUrl.toString(),
            "Set-Cookie": `gh_oauth_state=${state}; Path=/; HttpOnly; SameSite=Lax; Max-Age=600`,
          },
        });
      },
    },
  },
});
