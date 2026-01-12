import type { Express } from "express";
import { createServer, type Server } from "http";
import { registerChatRoutes } from "./replit_integrations/chat";
import { registerImageRoutes } from "./replit_integrations/image";

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {

  // Auth removed per user request

  // Register Integration Routes
  registerChatRoutes(app);
  registerImageRoutes(app);

  return httpServer;
}
