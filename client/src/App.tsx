import { useState, useEffect, useRef } from "react";
import { useQuery, useMutation, QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "./lib/queryClient";
import { api, buildUrl } from "@shared/routes";
import { useToast } from "@/hooks/use-toast";
import { Toaster } from "@/components/ui/toaster";
import ReactMarkdown from "react-markdown";
import { Edit2, Trash2, Check, X, MoreVertical } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

async function fetchWithApi(url: string, options: RequestInit = {}) {
  const res = await fetch(url, {
    ...options,
    headers: {
      ...options.headers,
      'Content-Type': 'application/json',
    },
  });
  
  if (res.status === 204) return null;
  
  if (!res.ok) {
    const error = await res.json().catch(() => ({ message: res.statusText }));
    throw new Error(error.error || error.message || "Request failed");
  }
  
  return res.json();
}

function ChatApp() {
  const [input, setInput] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [currentConversationId, setCurrentConversationId] = useState<number | null>(null);
  const [editingMessageId, setEditingMessageId] = useState<number | null>(null);
  const [editingMessageContent, setEditingMessageContent] = useState("");
  const [renamingConversationId, setRenamingConversationId] = useState<number | null>(null);
  const [renamingConversationTitle, setRenamingConversationTitle] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);
  const { toast } = useToast();

  const { data: conversations, refetch: refetchConversations } = useQuery({
    queryKey: [api.conversations.list.path],
    queryFn: () => fetchWithApi(api.conversations.list.path),
  });

  const { data: conversationData, refetch: refetchMessages } = useQuery({
    queryKey: [api.conversations.get.path, currentConversationId],
    enabled: !!currentConversationId,
    queryFn: () => fetchWithApi(buildUrl(api.conversations.get.path, { id: currentConversationId! })),
  });

  const createConversation = useMutation({
    mutationFn: (title: string = "New Chat") => 
      fetchWithApi(api.conversations.create.path, {
        method: "POST",
        body: JSON.stringify({ title }),
      }),
    onSuccess: (data) => {
      setCurrentConversationId(data.id);
      refetchConversations();
    },
    onError: (err: any) => {
      toast({ title: "Conversation Error", description: err.message, variant: "destructive" });
    }
  });

  const updateConversation = useMutation({
    mutationFn: ({ id, title }: { id: number; title: string }) =>
      fetchWithApi(buildUrl(api.conversations.update.path, { id }), {
        method: "PATCH",
        body: JSON.stringify({ title }),
      }),
    onSuccess: () => {
      setRenamingConversationId(null);
      refetchConversations();
    },
    onError: (err: any) => {
      toast({ title: "Rename Error", description: err.message, variant: "destructive" });
    }
  });

  const deleteConversation = useMutation({
    mutationFn: (id: number) =>
      fetchWithApi(buildUrl(api.conversations.delete.path, { id }), {
        method: "DELETE",
      }),
    onSuccess: (_, id) => {
      if (currentConversationId === id) {
        setCurrentConversationId(null);
      }
      refetchConversations();
    },
    onError: (err: any) => {
      toast({ title: "Delete Error", description: err.message, variant: "destructive" });
    }
  });

  const handleStream = async (res: Response) => {
    const reader = res.body?.getReader();
    if (!reader) throw new Error("No response stream");

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      
      const chunk = new TextDecoder().decode(value);
      const lines = chunk.split("\n");
      
      for (const line of lines) {
        if (line.startsWith("data: ")) {
          try {
            const data = JSON.parse(line.slice(6));
            if (data.done) {
              refetchMessages();
              return;
            }
          } catch (e) {}
        }
      }
    }
  };

  const sendMessage = useMutation({
    mutationFn: async (content: string) => {
      let convId = currentConversationId;
      if (!convId) {
        const newConv = await createConversation.mutateAsync(content.slice(0, 30));
        convId = newConv.id;
      }
      
      const res = await fetch(buildUrl(api.messages.create.path, { id: convId! }), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content }),
      });

      if (!res.ok) {
        const error = await res.json().catch(() => ({ message: res.statusText }));
        throw new Error(error.error || error.message || "Failed to send message");
      }

      await handleStream(res);
    },
    onSuccess: () => {
      setInput("");
      refetchMessages();
    },
    onError: (err: any) => {
      toast({ title: "Message Error", description: err.message, variant: "destructive" });
    }
  });

  const updateMessage = useMutation({
    mutationFn: async ({ id, content }: { id: number; content: string }) => {
      const res = await fetch(buildUrl(api.messages.update.path, { id }), {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content }),
      });

      if (!res.ok) {
        const error = await res.json().catch(() => ({ message: res.statusText }));
        throw new Error(error.error || error.message || "Failed to edit message");
      }

      // If it returned a stream (user message edit), handle it
      if (res.headers.get("Content-Type")?.includes("text/event-stream")) {
        await handleStream(res);
      }
    },
    onSuccess: () => {
      setEditingMessageId(null);
      refetchMessages();
    },
    onError: (err: any) => {
      toast({ title: "Edit Error", description: err.message, variant: "destructive" });
    }
  });

  const deleteMessage = useMutation({
    mutationFn: (id: number) =>
      fetchWithApi(buildUrl(api.messages.delete.path, { id }), {
        method: "DELETE",
      }),
    onSuccess: () => {
      refetchMessages();
    },
    onError: (err: any) => {
      toast({ title: "Delete Error", description: err.message, variant: "destructive" });
    }
  });

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [conversationData?.messages]);

  const handleSend = () => {
    if (!input.trim() || sendMessage.isPending) return;
    sendMessage.mutate(input);
  };

  const startRenaming = (c: any) => {
    setRenamingConversationId(c.id);
    setRenamingConversationTitle(c.title);
  };

  const handleRename = () => {
    if (renamingConversationId && renamingConversationTitle.trim()) {
      updateConversation.mutate({ id: renamingConversationId, title: renamingConversationTitle });
    }
  };

  const startEditingMessage = (msg: any) => {
    setEditingMessageId(msg.id);
    setEditingMessageContent(msg.content);
  };

  const handleEditMessage = () => {
    if (editingMessageId && editingMessageContent.trim()) {
      updateMessage.mutate({ id: editingMessageId, content: editingMessageContent });
    }
  };

  return (
    <div className="flex flex-col h-screen bg-[#f5f5f5] dark:bg-[#1a1a1a]">
      <header className="flex justify-between items-center bg-[#343541] text-white px-5 py-3 shadow-md z-10">
        <h2 className="text-xl font-bold">TalkGPT</h2>
        <div className="flex items-center gap-2">
          <label htmlFor="api-key" className="text-sm">API Key:</label>
          <input
            id="api-key"
            type="password"
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            className="px-3 py-1 text-black rounded text-sm w-48 border-none focus:ring-2 focus:ring-[#10a37f]"
            placeholder="Enter API Key (Optional)"
          />
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        <aside className="w-64 bg-white dark:bg-[#202123] border-r border-gray-200 dark:border-gray-700 overflow-y-auto hidden md:block">
          <div className="p-4">
            <button
              onClick={() => setCurrentConversationId(null)}
              className="w-full py-2 px-4 border border-gray-300 dark:border-gray-600 rounded-md text-sm hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors mb-4"
            >
              + New Chat
            </button>
            <div className="space-y-1">
              {conversations?.map((c: any) => (
                <div key={c.id} className="group relative">
                  {renamingConversationId === c.id ? (
                    <div className="flex items-center gap-1 p-1">
                      <input
                        autoFocus
                        value={renamingConversationTitle}
                        onChange={(e) => setRenamingConversationTitle(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && handleRename()}
                        className="w-full text-xs p-1 rounded bg-gray-100 dark:bg-gray-800 border-none"
                      />
                      <button onClick={handleRename} className="text-green-500"><Check size={14}/></button>
                      <button onClick={() => setRenamingConversationId(null)} className="text-red-500"><X size={14}/></button>
                    </div>
                  ) : (
                    <button
                      onClick={() => setCurrentConversationId(c.id)}
                      className={`w-full text-left py-2 px-3 pr-10 rounded-md text-sm truncate transition-colors ${
                        currentConversationId === c.id
                          ? "bg-gray-200 dark:bg-gray-700"
                          : "hover:bg-gray-100 dark:hover:bg-gray-800"
                      }`}
                    >
                      {c.title}
                    </button>
                  )}
                  {renamingConversationId !== c.id && (
                    <div className="absolute right-2 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 transition-opacity">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <button className="p-1 hover:bg-gray-300 dark:hover:bg-gray-600 rounded">
                            <MoreVertical size={14} />
                          </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => startRenaming(c)}>
                            <Edit2 className="mr-2 h-4 w-4" /> Rename
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => deleteConversation.mutate(c.id)} className="text-red-500">
                            <Trash2 className="mr-2 h-4 w-4" /> Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </aside>

        <main className="flex-1 flex flex-col min-w-0">
          <div ref={scrollRef} className="flex-1 overflow-y-auto p-5 space-y-6 flex flex-col">
            {!currentConversationId && !sendMessage.isPending && (
              <div className="flex flex-col items-center justify-center h-full text-gray-400">
                <p className="text-lg">Welcome to TalkGPT</p>
                <p className="text-sm">Start a new conversation below.</p>
              </div>
            )}
            
            {conversationData?.messages?.map((msg: any) => (
              <div
                key={msg.id}
                className={`flex w-full group ${msg.role === "user" ? "justify-end" : "justify-start"}`}
              >
                <div className="relative max-w-[75%] min-w-[50px]">
                  <div className={msg.role === "user" ? "chat-bubble-user" : "chat-bubble-assistant"}>
                    {editingMessageId === msg.id ? (
                      <div className="space-y-2 min-w-[200px]">
                        <textarea
                          autoFocus
                          value={editingMessageContent}
                          onChange={(e) => setEditingMessageContent(e.target.value)}
                          className="w-full p-2 text-sm rounded border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 focus:ring-1 focus:ring-primary outline-none"
                          rows={3}
                        />
                        <div className="flex justify-end gap-2">
                          <button onClick={() => setEditingMessageId(null)} className="text-xs px-2 py-1 bg-gray-200 dark:bg-gray-700 rounded hover-elevate">Cancel</button>
                          <button onClick={handleEditMessage} className="text-xs px-2 py-1 bg-primary text-white rounded hover-elevate">Save & Submit</button>
                        </div>
                      </div>
                    ) : (
                      <div className="prose dark:prose-invert max-w-none text-sm leading-relaxed break-words whitespace-pre-wrap overflow-hidden">
                        <ReactMarkdown>
                          {msg.content}
                        </ReactMarkdown>
                      </div>
                    )}
                  </div>
                  
                  {msg.role === "user" && editingMessageId !== msg.id && (
                    <div className="absolute -left-10 top-0 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col gap-1">
                      <button 
                        onClick={() => startEditingMessage(msg)}
                        className="p-1.5 hover:bg-gray-200 dark:hover:bg-gray-700 rounded-md text-gray-500"
                        title="Edit"
                      >
                        <Edit2 size={14} />
                      </button>
                      <button 
                        onClick={() => deleteMessage.mutate(msg.id)}
                        className="p-1.5 hover:bg-gray-200 dark:hover:bg-gray-700 rounded-md text-red-400"
                        title="Delete"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}
            
            {(sendMessage.isPending || updateMessage.isPending) && (
              <div className="flex justify-start">
                <div className="chat-bubble-assistant animate-pulse">...</div>
              </div>
            )}
          </div>

          <div className="bg-white dark:bg-[#202123] border-t border-gray-200 dark:border-gray-700 p-4">
            <div className="max-w-4xl mx-auto flex gap-3">
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    handleSend();
                  }
                }}
                placeholder="Type a message..."
                className="flex-1 min-h-[50px] max-h-48 p-3 bg-white dark:bg-[#40414f] border border-gray-300 dark:border-gray-600 rounded-md focus:outline-none focus:ring-2 focus:ring-[#10a37f] resize-none"
              />
              <button
                onClick={handleSend}
                disabled={sendMessage.isPending || updateMessage.isPending || !input.trim()}
                className="bg-[#10a37f] hover:bg-[#0e8a67] disabled:opacity-50 text-white px-6 py-2 rounded-md font-medium transition-colors self-end"
              >
                Send
              </button>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ChatApp />
      <Toaster />
    </QueryClientProvider>
  );
}
