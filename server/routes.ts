import type { Express } from "express";
import { createServer, type Server } from "http";
import { setupAuth, registerAuthRoutes } from "./replit_integrations/auth";
import { registerChatRoutes } from "./replit_integrations/chat";
import { registerImageRoutes } from "./replit_integrations/image";

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {

  // Setup Auth first
  await setupAuth(app);
  registerAuthRoutes(app);

  // Register Integration Routes
  registerChatRoutes(app);
  registerImageRoutes(app);

  return httpServer;
}
