import { useState, useRef, useEffect } from "react";
import { SendHorizontal, User, Bot, Sparkles, AlertCircle } from "lucide-react";
import ReactMarkdown from "react-markdown";
import { useConversation, useSendMessage } from "@/hooks/use-conversations";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/use-auth";

interface ChatAreaProps {
  conversationId: number;
}

export function ChatArea({ conversationId }: ChatAreaProps) {
  const { data: conversation, isLoading, error } = useConversation(conversationId);
  const { mutateAsync: sendMessage, isPending: isSending } = useSendMessage();
  const { user } = useAuth();
  
  const [input, setInput] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [conversation?.messages, isSending]);

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!input.trim() || isSending) return;

    const content = input.trim();
    setInput("");
    
    // Reset textarea height
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }

    try {
      await sendMessage({ conversationId, content });
    } catch (error) {
      // Error handled by hook/toast, but we could restore input here if desired
      setInput(content);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  // Auto-resize textarea
  const handleInput = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInput(e.target.value);
    e.target.style.height = 'auto';
    e.target.style.height = `${e.target.scrollHeight}px`;
  };

  if (isLoading) {
    return (
      <div className="flex-1 flex items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4 animate-pulse">
          <div className="w-12 h-12 rounded-full bg-muted"></div>
          <div className="h-4 w-32 bg-muted rounded"></div>
        </div>
      </div>
    );
  }

  if (error || !conversation) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center bg-background text-muted-foreground gap-4">
        <AlertCircle className="w-12 h-12 text-destructive/50" />
        <h3 className="text-lg font-medium text-foreground">Conversation not found</h3>
        <p>This conversation may have been deleted.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-background relative">
      {/* Header */}
      <div className="h-14 border-b border-border/50 flex items-center px-6 bg-background/80 backdrop-blur-sm sticky top-0 z-10">
        <h2 className="font-semibold truncate text-sm md:text-base">
          {conversation.title || "New Conversation"}
        </h2>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-6 md:space-y-8">
        {conversation.messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center space-y-4 opacity-50 pb-20">
            <div className="w-16 h-16 rounded-2xl bg-primary/5 flex items-center justify-center">
              <Sparkles className="w-8 h-8 text-primary" />
            </div>
            <div className="max-w-md space-y-2">
              <h3 className="text-xl font-bold">How can I help you today?</h3>
              <p className="text-muted-foreground">Ask me anything about coding, writing, or general knowledge.</p>
            </div>
          </div>
        ) : (
          conversation.messages.map((msg) => (
            <div
              key={msg.id}
              className={cn(
                "flex gap-4 md:gap-6 max-w-4xl mx-auto w-full",
                msg.role === "assistant" ? "bg-secondary/20 -mx-4 md:-mx-6 px-4 md:px-6 py-6 rounded-none md:rounded-xl" : "px-2 py-2"
              )}
            >
              <Avatar className={cn(
                "w-8 h-8 md:w-9 md:h-9 border border-border/50 shrink-0",
                msg.role === "assistant" ? "bg-primary text-primary-foreground" : "bg-background"
              )}>
                {msg.role === "assistant" ? (
                  <Bot className="w-5 h-5 p-0.5" />
                ) : (
                  <>
                    <AvatarImage src={user?.profileImageUrl || undefined} />
                    <AvatarFallback><User className="w-5 h-5" /></AvatarFallback>
                  </>
                )}
              </Avatar>
              
              <div className="flex-1 min-w-0 space-y-2 overflow-hidden">
                <div className="font-medium text-sm text-foreground/80 mb-1">
                  {msg.role === "assistant" ? "Assistant" : user?.username || "You"}
                </div>
                <div className="prose prose-sm md:prose-base dark:prose-invert max-w-none break-words leading-relaxed text-foreground/90">
                  <ReactMarkdown>{msg.content}</ReactMarkdown>
                </div>
              </div>
            </div>
          ))
        )}
        
        {isSending && (
          <div className="flex gap-4 md:gap-6 max-w-4xl mx-auto w-full px-4 md:px-6 py-6 bg-secondary/20 rounded-none md:rounded-xl">
            <Avatar className="w-8 h-8 md:w-9 md:h-9 bg-primary text-primary-foreground border border-border/50 shrink-0">
              <Bot className="w-5 h-5 p-0.5" />
            </Avatar>
            <div className="flex-1 space-y-2">
              <div className="font-medium text-sm text-foreground/80 mb-1">Assistant</div>
              <div className="flex items-center gap-1.5 h-6">
                <span className="w-1.5 h-1.5 rounded-full bg-foreground/40 animate-bounce [animation-delay:-0.3s]"></span>
                <span className="w-1.5 h-1.5 rounded-full bg-foreground/40 animate-bounce [animation-delay:-0.15s]"></span>
                <span className="w-1.5 h-1.5 rounded-full bg-foreground/40 animate-bounce"></span>
              </div>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input Area */}
      <div className="p-4 md:p-6 bg-background sticky bottom-0 z-10">
        <div className="max-w-4xl mx-auto relative group">
          <div className="absolute inset-0 bg-gradient-to-t from-background to-transparent -top-20 pointer-events-none" />
          
          <form 
            onSubmit={handleSubmit}
            className="relative flex items-end w-full p-2 bg-secondary/30 border border-input focus-within:ring-2 focus-within:ring-primary/20 focus-within:border-primary rounded-2xl shadow-sm transition-all duration-200 hover:border-primary/50"
          >
            <Textarea
              ref={textareaRef}
              value={input}
              onChange={handleInput}
              onKeyDown={handleKeyDown}
              placeholder="Message AI..."
              className="min-h-[44px] max-h-[200px] w-full resize-none bg-transparent border-0 focus-visible:ring-0 focus-visible:ring-offset-0 px-3 py-2.5 text-base md:text-sm scrollbar-thin"
              rows={1}
            />
            <Button 
              type="submit"
              size="icon"
              disabled={!input.trim() || isSending}
              className={cn(
                "mb-1 mr-1 h-8 w-8 rounded-xl transition-all duration-200",
                input.trim() 
                  ? "bg-primary text-primary-foreground shadow-md hover:bg-primary/90 hover:scale-105 active:scale-95" 
                  : "bg-muted text-muted-foreground hover:bg-muted"
              )}
            >
              <SendHorizontal className="w-4 h-4" />
            </Button>
          </form>
          <div className="text-center mt-2">
            <p className="text-[10px] text-muted-foreground">
              AI can make mistakes. Consider checking important information.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
