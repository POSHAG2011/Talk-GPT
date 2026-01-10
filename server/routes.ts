import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { api } from "@shared/routes";
import { z } from "zod";
import OpenAI from "openai";

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {

  // Helper to ensure user exists
  async function getOrCreateUser(req: any) {
    const replitId = req.headers['x-replit-user-id'] || 'dev-user-id';
    const username = req.headers['x-replit-user-name'] || 'dev-user';
    
    let user = await storage.getUserByReplitId(replitId as string);
    if (!user) {
      user = await storage.createUser({ username: username as string, replitId: replitId as string });
    }
    return user;
  }

  app.get(api.conversations.list.path, async (req, res) => {
    const user = await getOrCreateUser(req);
    const conversations = await storage.getConversations(user.id);
    res.json(conversations);
  });

  app.post(api.conversations.create.path, async (req, res) => {
    const user = await getOrCreateUser(req);
    const { title } = req.body;
    const conversation = await storage.createConversation(user.id, title || "New Chat");
    res.status(201).json(conversation);
  });

  app.get(api.conversations.get.path, async (req, res) => {
    const user = await getOrCreateUser(req);
    const id = parseInt(req.params.id);
    const conversation = await storage.getConversation(id);
    
    if (!conversation || conversation.userId !== user.id) {
      return res.status(404).json({ message: "Conversation not found" });
    }
    
    const messages = await storage.getMessages(id);
    res.json({ ...conversation, messages });
  });

  app.delete(api.conversations.delete.path, async (req, res) => {
    const user = await getOrCreateUser(req);
    const id = parseInt(req.params.id);
    const conversation = await storage.getConversation(id);
    
    if (!conversation || conversation.userId !== user.id) {
      return res.status(404).json({ message: "Conversation not found" });
    }
    
    await storage.deleteConversation(id);
    res.status(204).send();
  });

  app.post(api.messages.create.path, async (req, res) => {
    const user = await getOrCreateUser(req);
    const id = parseInt(req.params.id);
    const conversation = await storage.getConversation(id);
    
    if (!conversation || conversation.userId !== user.id) {
      return res.status(404).json({ message: "Conversation not found" });
    }

    const { content } = req.body;

    // 1. Save User Message
    await storage.createMessage({
      conversationId: id,
      role: 'user',
      content
    });

    try {
      // 2. Get AI Response
      // Lazy init OpenAI to avoid startup crash if keys missing
      const openai = new OpenAI({ 
        apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
        baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL
      });
      
      // Fetch history for context
      const history = await storage.getMessages(id);
      const messagesForAI = history.map(m => ({ role: m.role as 'user' | 'assistant', content: m.content }));
      
      const completion = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: messagesForAI,
      });

      const aiContent = completion.choices[0].message.content || "I couldn't generate a response.";

      // 3. Save AI Message
      const aiMessage = await storage.createMessage({
        conversationId: id,
        role: 'assistant',
        content: aiContent
      });
      
      // Update conversation title if it's the first message and title is "New Chat"
      if (conversation.title === "New Chat" && history.length <= 1) {
         // We don't have updateConversation method in storage yet, but skipping for MVP speed.
      }

      res.status(201).json(aiMessage);

    } catch (error: any) {
      console.error("OpenAI Error:", error);
      res.status(500).json({ message: "Failed to generate AI response: " + error.message });
    }
  });

  return httpServer;
}
