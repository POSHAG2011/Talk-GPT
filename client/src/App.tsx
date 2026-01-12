import { useState, useEffect, useRef } from "react";
import { useQuery, useMutation, QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "./lib/queryClient";
import { api, buildUrl } from "@shared/routes";
import { useToast } from "@/hooks/use-toast";
import { Toaster } from "@/components/ui/toaster";
import ReactMarkdown from "react-markdown";

function LandingPage() {
  return (
    <div className="flex flex-col h-screen items-center justify-center bg-[#f5f5f5] dark:bg-[#1a1a1a] p-4 text-center">
      <h1 className="text-4xl font-bold mb-4">Welcome to TalkGPT</h1>
      <p className="text-lg text-gray-600 dark:text-gray-400 mb-8 max-w-md">
        Your personal AI assistant. Log in to start chatting and save your conversation history.
      </p>
      <a
        href="/api/login"
        className="bg-[#10a37f] hover:bg-[#0e8a67] text-white px-8 py-3 rounded-md font-bold text-lg transition-colors"
      >
        Log In to Get Started
      </a>
    </div>
  );
}

async function fetchWithAuth(url: string, options: RequestInit = {}) {
  const res = await fetch(url, {
    ...options,
    headers: {
      ...options.headers,
      'Content-Type': 'application/json',
    },
  });
  
  if (res.status === 401) {
    window.location.href = "/api/login";
    throw new Error("Unauthorized");
  }
  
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
  const scrollRef = useRef<HTMLDivElement>(null);
  const { toast } = useToast();

  const { data: conversations, refetch: refetchConversations } = useQuery({
    queryKey: [api.conversations.list.path],
    queryFn: () => fetchWithAuth(api.conversations.list.path),
  });

  const { data: conversationData, refetch: refetchMessages } = useQuery({
    queryKey: [api.conversations.get.path, currentConversationId],
    enabled: !!currentConversationId,
    queryFn: () => fetchWithAuth(buildUrl(api.conversations.get.path, { id: currentConversationId! })),
  });

  const createConversation = useMutation({
    mutationFn: (title: string = "New Chat") => 
      fetchWithAuth(api.conversations.create.path, {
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
        if (res.status === 401) {
          window.location.href = "/api/login";
          throw new Error("Unauthorized");
        }
        const error = await res.json().catch(() => ({ message: res.statusText }));
        throw new Error(error.error || error.message || "Failed to send message");
      }

      // Handle SSE stream
      const reader = res.body?.getReader();
      if (!reader) throw new Error("No response stream");

      let aiContent = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        
        const chunk = new TextDecoder().decode(value);
        const lines = chunk.split("\n");
        
        for (const line of lines) {
          if (line.startsWith("data: ")) {
            try {
              const data = JSON.parse(line.slice(6));
              if (data.content) {
                aiContent += data.content;
                // Force a refetch or local update to show partial content? 
                // For MVP simplicity, we just refetch at the end, but usually we'd use state.
              }
              if (data.done) {
                refetchMessages();
                return;
              }
            } catch (e) {
              // Ignore partial JSON
            }
          }
        }
      }
    },
    onSuccess: () => {
      setInput("");
      refetchMessages();
    },
    onError: (err: any) => {
      toast({ title: "Message Error", description: err.message, variant: "destructive" });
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

  return (
    <div className="flex flex-col h-screen bg-[#f5f5f5] dark:bg-[#1a1a1a]">
      {/* Header */}
      <header className="flex justify-between items-center bg-[#343541] text-white px-5 py-3 shadow-md z-10">
        <h2 className="text-xl font-bold">TalkGPT</h2>
        <div className="flex items-center gap-4">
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
          <a href="/api/logout" className="text-sm hover:underline">Logout</a>
        </div>
      </header>

      {/* Sidebar - Quick Access */}
      <div className="flex flex-1 overflow-hidden">
        <aside className="w-64 bg-white dark:bg-[#202123] border-r border-gray-200 dark:border-gray-700 overflow-y-auto hidden md:block">
          <div className="p-4">
            <button
              onClick={() => {
                setCurrentConversationId(null);
              }}
              className="w-full py-2 px-4 border border-gray-300 dark:border-gray-600 rounded-md text-sm hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors mb-4"
            >
              + New Chat
            </button>
            <div className="space-y-1">
              {conversations?.map((c: any) => (
                <button
                  key={c.id}
                  onClick={() => setCurrentConversationId(c.id)}
                  className={`w-full text-left py-2 px-3 rounded-md text-sm truncate transition-colors ${
                    currentConversationId === c.id
                      ? "bg-gray-200 dark:bg-gray-700"
                      : "hover:bg-gray-100 dark:hover:bg-gray-800"
                  }`}
                >
                  {c.title}
                </button>
              ))}
            </div>
          </div>
        </aside>

        {/* Chat Area */}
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
                className={`flex w-full ${msg.role === "user" ? "justify-end" : "justify-start"}`}
              >
                <div className={msg.role === "user" ? "chat-bubble-user" : "chat-bubble-assistant"}>
                  <ReactMarkdown className="prose dark:prose-invert max-w-none">
                    {msg.content}
                  </ReactMarkdown>
                </div>
              </div>
            ))}
            
            {sendMessage.isPending && (
              <div className="flex justify-start">
                <div className="chat-bubble-assistant animate-pulse">...</div>
              </div>
            )}
          </div>

          {/* Input Area */}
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
                disabled={sendMessage.isPending || !input.trim()}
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

function AuthWrapper() {
  const { data: user, isLoading, error } = useQuery({
    queryKey: ["/api/auth/user"],
    queryFn: () => fetch("/api/auth/user").then(res => {
      if (res.status === 401) return null;
      if (!res.ok) throw new Error("Auth check failed");
      return res.json();
    }),
    retry: false,
  });

  if (isLoading) return <div className="h-screen flex items-center justify-center">Loading...</div>;
  if (!user) return <LandingPage />;

  return <ChatApp />;
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthWrapper />
      <Toaster />
    </QueryClientProvider>
  );
}
