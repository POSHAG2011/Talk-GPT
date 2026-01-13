import type { Express, Request, Response } from "express";
import OpenAI from "openai";
import { chatStorage } from "./storage";
import { authStorage } from "../auth/storage";

const openai = new OpenAI({
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
});

export function registerChatRoutes(app: Express): void {
  const DEFAULT_USER_ID = "anonymous-user";

  async function ensureAnonymousUser() {
    try {
      const user = await authStorage.getUser(DEFAULT_USER_ID);
      if (!user) {
        await authStorage.upsertUser({
          id: DEFAULT_USER_ID,
          email: "anonymous@example.com",
          firstName: "Anonymous",
          lastName: "User",
          profileImageUrl: null,
        });
      }
    } catch (error) {
      console.error("Error ensuring anonymous user:", error);
    }
  }

  app.get("/api/conversations", async (req: Request, res: Response) => {
    try {
      await ensureAnonymousUser();
      const conversations = await chatStorage.getConversations(DEFAULT_USER_ID);
      res.json(conversations);
    } catch (error) {
      console.error("Error fetching conversations:", error);
      res.status(500).json({ error: "Failed to fetch conversations" });
    }
  });

  app.get("/api/conversations/:id", async (req: Request, res: Response) => {
    try {
      const id = parseInt(req.params.id);
      const conversation = await chatStorage.getConversation(id);
      if (!conversation) {
        return res.status(404).json({ error: "Conversation not found" });
      }
      const messages = await chatStorage.getMessagesByConversation(id);
      res.json({ ...conversation, messages });
    } catch (error) {
      console.error("Error fetching conversation:", error);
      res.status(500).json({ error: "Failed to fetch conversation" });
    }
  });

  app.post("/api/conversations", async (req: Request, res: Response) => {
    try {
      await ensureAnonymousUser();
      const { title } = req.body;
      const conversation = await chatStorage.createConversation(DEFAULT_USER_ID, title || "New Chat");
      res.status(201).json(conversation);
    } catch (error) {
      console.error("Error creating conversation:", error);
      res.status(500).json({ error: "Failed to create conversation" });
    }
  });

  app.patch("/api/conversations/:id", async (req: Request, res: Response) => {
    try {
      const id = parseInt(req.params.id);
      const { title } = req.body;
      const conversation = await chatStorage.updateConversation(id, title);
      res.json(conversation);
    } catch (error) {
      console.error("Error updating conversation:", error);
      res.status(500).json({ error: "Failed to update conversation" });
    }
  });

  app.delete("/api/conversations/:id", async (req: Request, res: Response) => {
    try {
      const id = parseInt(req.params.id);
      await chatStorage.deleteConversation(id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting conversation:", error);
      res.status(500).json({ error: "Failed to delete conversation" });
    }
  });

  app.post("/api/conversations/:id/messages", async (req: Request, res: Response) => {
    try {
      const conversationId = parseInt(req.params.id);
      const { content } = req.body;
      const conversation = await chatStorage.getConversation(conversationId);
      if (!conversation) return res.status(404).json({ error: "Conversation not found" });

      await chatStorage.createMessage(conversationId, "user", content);
      const messages = await chatStorage.getMessagesByConversation(conversationId);
      const chatMessages = messages.map((m) => ({
        role: m.role as "user" | "assistant",
        content: m.content,
      }));

      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Connection", "keep-alive");

      const stream = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: chatMessages,
        stream: true,
        max_completion_tokens: 2048,
      });

      let fullResponse = "";
      for await (const chunk of stream) {
        const content = chunk.choices[0]?.delta?.content || "";
        if (content) {
          fullResponse += content;
          res.write(`data: ${JSON.stringify({ content })}\n\n`);
        }
      }

      await chatStorage.createMessage(conversationId, "assistant", fullResponse);
      res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
      res.end();
    } catch (error) {
      console.error("Error sending message:", error);
      if (res.headersSent) {
        res.write(`data: ${JSON.stringify({ error: "Failed to send message" })}\n\n`);
        res.end();
      } else {
        res.status(500).json({ error: "Failed to send message" });
      }
    }
  });

  app.patch("/api/messages/:id", async (req: Request, res: Response) => {
    try {
      const id = parseInt(req.params.id);
      const { content } = req.body;
      const message = await chatStorage.getMessage(id);
      if (!message) return res.status(404).json({ error: "Message not found" });

      await chatStorage.updateMessage(id, content);

      if (message.role === "user") {
        const conversationId = message.conversationId;
        const allMessages = await chatStorage.getMessagesByConversation(conversationId);
        const messageIndex = allMessages.findIndex(m => m.id === id);
        
        // Delete all messages after this one to simulate regeneration
        for (let i = messageIndex + 1; i < allMessages.length; i++) {
          await chatStorage.deleteMessage(allMessages[i].id);
        }

        const updatedHistory = allMessages.slice(0, messageIndex + 1);
        updatedHistory[messageIndex].content = content;

        res.setHeader("Content-Type", "text/event-stream");
        res.setHeader("Cache-Control", "no-cache");
        res.setHeader("Connection", "keep-alive");

        const stream = await openai.chat.completions.create({
          model: "gpt-4o",
          messages: updatedHistory.map(m => ({ role: m.role as "user" | "assistant", content: m.content })),
          stream: true,
          max_completion_tokens: 2048,
        });

        let fullResponse = "";
        for await (const chunk of stream) {
          const content = chunk.choices[0]?.delta?.content || "";
          if (content) {
            fullResponse += content;
            res.write(`data: ${JSON.stringify({ content })}\n\n`);
          }
        }

        await chatStorage.createMessage(conversationId, "assistant", fullResponse);
        res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
        return res.end();
      }

      res.json({ success: true });
    } catch (error) {
      console.error("Error updating message:", error);
      if (res.headersSent) {
        res.write(`data: ${JSON.stringify({ error: "Failed to update message" })}\n\n`);
        res.end();
      } else {
        res.status(500).json({ error: "Failed to update message" });
      }
    }
  });

  app.delete("/api/messages/:id", async (req: Request, res: Response) => {
    try {
      const id = parseInt(req.params.id);
      console.log(`Deleting message ${id}`);
      await chatStorage.deleteMessage(id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting message:", error);
      res.status(500).json({ error: "Failed to delete message" });
    }
  });
}
