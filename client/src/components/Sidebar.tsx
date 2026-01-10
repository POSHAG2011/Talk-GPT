import { Link, useLocation } from "wouter";
import { Plus, MessageSquare, Trash2, LogOut } from "lucide-react";
import { cn } from "@/lib/utils";
import { useConversations, useCreateConversation, useDeleteConversation } from "@/hooks/use-conversations";
import { useAuth } from "@/hooks/use-auth";
import { formatDistanceToNow } from "date-fns";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

export function Sidebar({ className }: { className?: string }) {
  const [location, setLocation] = useLocation();
  const { data: conversations, isLoading } = useConversations();
  const { mutateAsync: createConversation, isPending: isCreating } = useCreateConversation();
  const { mutateAsync: deleteConversation } = useDeleteConversation();
  const { user, logout } = useAuth();

  const handleNewChat = async () => {
    try {
      const newConv = await createConversation(undefined);
      setLocation(`/chat/${newConv.id}`);
    } catch (e) {
      // Toast handled in hook
    }
  };

  const handleDelete = async (e: React.MouseEvent, id: number) => {
    e.preventDefault();
    e.stopPropagation();
    await deleteConversation(id);
    if (location === `/chat/${id}`) {
      setLocation("/");
    }
  };

  return (
    <div className={cn("flex flex-col h-full bg-secondary/30 border-r border-border", className)}>
      <div className="p-4 border-b border-border/50">
        <Button 
          onClick={handleNewChat} 
          disabled={isCreating}
          className="w-full justify-start gap-2 h-11 shadow-sm font-medium bg-primary text-primary-foreground hover:bg-primary/90"
        >
          <Plus className="w-5 h-5" />
          New chat
        </Button>
      </div>

      <ScrollArea className="flex-1 px-3 py-4">
        <div className="space-y-1">
          {isLoading ? (
            <div className="space-y-2 animate-pulse px-2">
              <div className="h-9 bg-muted rounded-md w-full" />
              <div className="h-9 bg-muted rounded-md w-3/4" />
              <div className="h-9 bg-muted rounded-md w-5/6" />
            </div>
          ) : conversations?.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground text-sm px-4">
              <MessageSquare className="w-8 h-8 mx-auto mb-2 opacity-50" />
              <p>No conversations yet.</p>
              <p className="text-xs mt-1">Start a new chat to begin.</p>
            </div>
          ) : (
            conversations?.map((conv) => {
              const isActive = location === `/chat/${conv.id}`;
              return (
                <div key={conv.id} className="group relative">
                  <Link href={`/chat/${conv.id}`} className={cn(
                    "flex flex-col gap-0.5 px-3 py-2.5 rounded-lg text-sm transition-all duration-200 group-hover:pr-9",
                    isActive 
                      ? "bg-secondary text-foreground font-medium shadow-sm" 
                      : "text-muted-foreground hover:bg-secondary/50 hover:text-foreground"
                  )}>
                    <span className="truncate">{conv.title || "New conversation"}</span>
                    <span className="text-[10px] opacity-60 font-normal">
                      {formatDistanceToNow(new Date(conv.createdAt!), { addSuffix: true })}
                    </span>
                  </Link>
                  
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <button 
                        className={cn(
                          "absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-md opacity-0 transition-opacity hover:bg-destructive/10 hover:text-destructive",
                          "group-hover:opacity-100 focus:opacity-100"
                        )}
                        onClick={(e) => e.stopPropagation()} // Stop link navigation
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Delete conversation?</AlertDialogTitle>
                        <AlertDialogDescription>
                          This action cannot be undone. This will permanently delete this conversation history.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction 
                          onClick={(e) => handleDelete(e, conv.id)}
                          className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                        >
                          Delete
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </div>
              );
            })
          )}
        </div>
      </ScrollArea>

      <div className="p-4 border-t border-border/50 bg-background/50 backdrop-blur-sm">
        <div className="flex items-center gap-3">
          <Avatar className="w-9 h-9 border border-border">
            <AvatarImage src={user?.profileImageUrl || undefined} />
            <AvatarFallback>{user?.username?.charAt(0).toUpperCase() || "U"}</AvatarFallback>
          </Avatar>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium truncate">{user?.username || "User"}</p>
            <p className="text-xs text-muted-foreground truncate">Free Plan</p>
          </div>
          <Button 
            variant="ghost" 
            size="icon" 
            className="text-muted-foreground hover:text-foreground"
            onClick={() => logout()}
          >
            <LogOut className="w-4 h-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
