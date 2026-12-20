// src/routes/api/ai/summary.ts
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { generateText } from "ai";
import { getAiModel } from "@/lib/ai-provider.server";
import { requireUser, authErrorResponse } from "@/lib/auth.server";

const BodySchema = z.object({
  tableName: z.string().min(1),
  columns: z.array(z.object({
    name: z.string(),
    dataType: z.string(),
    isPrimaryKey: z.boolean().optional(),
    isForeignKey: z.boolean().optional(),
    foreignKeyRef: z.any().nullable().optional(),
  })),
  relationships: z.array(z.string()).optional(),
});

export const Route = createFileRoute("/api/ai/summary")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          try {
            await requireUser(request);
          } catch (authErr) {
            return authErrorResponse(authErr);
          }
          const raw: unknown = await request.json();
          const parsed = BodySchema.safeParse(raw);
          if (!parsed.success) {
            return new Response(
              JSON.stringify({
                success: false,
                error: "Invalid request body",
              }),
              { status: 400, headers: { "Content-Type": "application/json" } },
            );
          }

          let model;
          try {
            model = getAiModel(request);
          } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            return new Response(
              JSON.stringify({ success: false, error: msg }),
              { status: 400, headers: { "Content-Type": "application/json" } }
            );
          }

          const { tableName, columns, relationships = [] } = parsed.data;
          
          const colInfo = columns
            .map((c) => `- ${c.name} (${c.dataType})${c.isPrimaryKey ? ' [PK]' : ''}${c.isForeignKey ? ' [FK]' : ''}`)
            .join("\n");
            
          const relInfo = relationships.length > 0
            ? `Relationships:\n${relationships.map(r => `- ${r}`).join("\n")}`
            : "No explicit relationships documented.";

          const systemPrompt = `You are a database design documenter. Your task is to write a single, concise, professional sentence summarizing the business purpose of the database table and its primary relations based on its columns and relationships. Do not include markdown formatting, bold text, or conversational intro (like "Sure" or "Here is"). Start the response directly with "This table stores..." or similar description. Keep it under 25 words.`;

          const prompt = `Table: ${tableName}\n\nColumns:\n${colInfo}\n\n${relInfo}`;

          const { text } = await generateText({
            model,
            system: systemPrompt,
            prompt,
          });

          return new Response(
            JSON.stringify({ success: true, summary: text.trim() }),
            { status: 200, headers: { "Content-Type": "application/json" } }
          );
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          console.error("[api/ai/summary] failure:", msg);
          return new Response(
            JSON.stringify({ success: false, error: "AI summary failed", details: msg }),
            { status: 500, headers: { "Content-Type": "application/json" } }
          );
        }
      },
    },
  },
});
