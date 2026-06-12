// src/routes/api/github/oauth/callback.ts
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/github/oauth/callback")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const code = url.searchParams.get("code");
        const state = url.searchParams.get("state");
        const cookieHeader = request.headers.get("cookie") ?? "";
        const cookieState = /(?:^|;\s*)gh_oauth_state=([^;]+)/.exec(cookieHeader)?.[1];
        const origin = url.origin;

        if (!code || !state || !cookieState || state !== cookieState) {
          return new Response(null, {
            status: 302,
            headers: { Location: `${origin}/github?error=oauth_state_mismatch` },
          });
        }

        const clientId = process.env.GITHUB_OAUTH_CLIENT_ID;
        const clientSecret = process.env.GITHUB_OAUTH_CLIENT_SECRET;
        if (!clientId || !clientSecret) {
          return new Response("GitHub OAuth not configured", { status: 500 });
        }

        try {
          const tokenRes = await fetch("https://github.com/login/oauth/access_token", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Accept: "application/json",
            },
            body: JSON.stringify({
              client_id: clientId,
              client_secret: clientSecret,
              code,
              redirect_uri: `${origin}/api/github/oauth/callback`,
            }),
          });
          const tokenJson = (await tokenRes.json()) as {
            access_token?: string;
            error?: string;
            error_description?: string;
          };
          if (!tokenJson.access_token) {
            return new Response(null, {
              status: 302,
              headers: {
                Location: `${origin}/github?error=${encodeURIComponent(tokenJson.error_description ?? tokenJson.error ?? "no_token")}`,
              },
            });
          }

          const userRes = await fetch("https://api.github.com/user", {
            headers: {
              Authorization: `Bearer ${tokenJson.access_token}`,
              Accept: "application/vnd.github+json",
              "User-Agent": "SchemaPilot",
            },
          });
          const userJson = (await userRes.json()) as { login?: string; avatar_url?: string };

          // Hand off token via URL fragment so it never hits server logs.
          const params = new URLSearchParams({
            token: tokenJson.access_token,
            login: userJson.login ?? "",
            avatar: userJson.avatar_url ?? "",
          });
          return new Response(null, {
            status: 302,
            headers: {
              Location: `${origin}/github#${params.toString()}`,
              "Set-Cookie": `gh_oauth_state=; Path=/; HttpOnly; Max-Age=0`,
            },
          });
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          return new Response(null, {
            status: 302,
            headers: { Location: `${origin}/github?error=${encodeURIComponent(msg)}` },
          });
        }
      },
    },
  },
});
