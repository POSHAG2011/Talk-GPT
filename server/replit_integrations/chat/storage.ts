import { db } from "../../db";
import { conversations, messages } from "@shared/schema";
import { eq, desc } from "drizzle-orm";

export interface IChatStorage {
  getConversation(id: number): Promise<typeof conversations.$inferSelect | undefined>;
  getConversations(userId: string): Promise<(typeof conversations.$inferSelect)[]>;
  createConversation(userId: string, title: string): Promise<typeof conversations.$inferSelect>;
  updateConversation(id: number, title: string): Promise<typeof conversations.$inferSelect>;
  deleteConversation(id: number): Promise<void>;
  getMessagesByConversation(conversationId: number): Promise<(typeof messages.$inferSelect)[]>;
  getMessage(id: number): Promise<typeof messages.$inferSelect | undefined>;
  createMessage(conversationId: number, role: string, content: string): Promise<typeof messages.$inferSelect>;
  updateMessage(id: number, content: string): Promise<typeof messages.$inferSelect>;
  deleteMessage(id: number): Promise<void>;
}

export const chatStorage: IChatStorage = {
  async getConversation(id: number) {
    const [conversation] = await db.select().from(conversations).where(eq(conversations.id, id));
    return conversation;
  },

  async getConversations(userId: string) {
    return db.select().from(conversations)
      .where(eq(conversations.userId, userId))
      .orderBy(desc(conversations.createdAt));
  },

  async createConversation(userId: string, title: string) {
    const [conversation] = await db.insert(conversations).values({ userId, title }).returning();
    return conversation;
  },

  async updateConversation(id: number, title: string) {
    const [conversation] = await db.update(conversations).set({ title }).where(eq(conversations.id, id)).returning();
    return conversation;
  },

  async deleteConversation(id: number) {
    await db.delete(messages).where(eq(messages.conversationId, id));
    await db.delete(conversations).where(eq(conversations.id, id));
  },

  async getMessagesByConversation(conversationId: number) {
    return db.select().from(messages).where(eq(messages.conversationId, conversationId)).orderBy(messages.createdAt);
  },

  async getMessage(id: number) {
    const [message] = await db.select().from(messages).where(eq(messages.id, id));
    return message;
  },

  async createMessage(conversationId: number, role: string, content: string) {
    const [message] = await db.insert(messages).values({ conversationId, role, content }).returning();
    return message;
  },

  async updateMessage(id: number, content: string) {
    const [message] = await db.update(messages).set({ content }).where(eq(messages.id, id)).returning();
    return message;
  },

  async deleteMessage(id: number) {
    await db.delete(messages).where(eq(messages.id, id));
  },
};
