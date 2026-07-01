// src/routes/_dashboard.chat.tsx
import { createFileRoute } from "@tanstack/react-router";
import { ChatPanel } from "@/components/chat/ChatPanel";

export const Route = createFileRoute("/_dashboard/chat")({
  head: () => ({ meta: [{ title: "Chat — SchemaPilot" }] }),
  component: ChatPage,
});

function ChatPage() {
  return <ChatPanel />;
}
