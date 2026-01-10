import { Sidebar } from "@/components/Sidebar";
import { useAuth } from "@/hooks/use-auth";
import { MessageSquare, Loader2, Sparkles, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCreateConversation } from "@/hooks/use-conversations";
import { useLocation } from "wouter";
import { cn } from "@/lib/utils";

export default function Home() {
  const { user, isLoading } = useAuth();
  const { mutateAsync: createConversation, isPending } = useCreateConversation();
  const [, setLocation] = useLocation();

  if (isLoading) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-background">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  // If user is not logged in, they should be redirected by Auth wrapper
  // But we handle the visual state here just in case or for flicker prevention
  if (!user) return null;

  const handleStartChat = async () => {
    try {
      const newConv = await createConversation(undefined);
      setLocation(`/chat/${newConv.id}`);
    } catch (e) {
      // Error handled in hook
    }
  };

  return (
    <div className="flex h-screen w-full bg-background overflow-hidden">
      {/* Sidebar - hidden on mobile initially, could add a drawer for it */}
      <Sidebar className="w-80 hidden md:flex flex-shrink-0" />
      
      {/* Main Content - Empty State */}
      <div className="flex-1 flex flex-col items-center justify-center p-6 text-center relative overflow-hidden">
        {/* Decorative background elements */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-primary/5 rounded-full blur-3xl -z-10" />
        
        <div className="max-w-lg space-y-8 animate-in fade-in zoom-in duration-500">
          <div className="relative mx-auto w-24 h-24 mb-6">
            <div className="absolute inset-0 bg-primary/20 rounded-3xl blur-xl animate-pulse" />
            <div className="relative bg-background border border-border/50 shadow-2xl rounded-3xl w-full h-full flex items-center justify-center">
              <Sparkles className="w-12 h-12 text-primary" />
            </div>
          </div>

          <div className="space-y-4">
            <h1 className="text-4xl font-bold tracking-tight text-foreground">
              Welcome back, {user.firstName || user.username}
            </h1>
            <p className="text-lg text-muted-foreground leading-relaxed">
              Ready to explore ideas, write code, or just have a conversation? 
              Start a new chat to begin your journey.
            </p>
          </div>

          <div className="pt-4 flex flex-col sm:flex-row items-center justify-center gap-4">
            <Button 
              size="lg" 
              className="h-14 px-8 text-base rounded-2xl shadow-lg shadow-primary/20 hover:shadow-xl hover:shadow-primary/30 hover:-translate-y-0.5 transition-all duration-300"
              onClick={handleStartChat}
              disabled={isPending}
            >
              {isPending ? (
                <>
                  <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                  Creating...
                </>
              ) : (
                <>
                  <MessageSquare className="w-5 h-5 mr-2" />
                  Start a conversation
                </>
              )}
            </Button>
            
            <Button 
              variant="outline" 
              size="lg" 
              className="h-14 px-8 text-base rounded-2xl hover:bg-secondary/50"
              onClick={() => document.querySelector<HTMLElement>('.sidebar-link')?.click()}
            >
              View history
            </Button>
          </div>
        </div>

        {/* Feature grid */}
        <div className="mt-20 grid grid-cols-1 sm:grid-cols-3 gap-6 max-w-4xl w-full px-4">
          {[
            { title: "Smart Analysis", desc: "Break down complex problems" },
            { title: "Code Assistant", desc: "Debug and generate code" },
            { title: "Creative Writing", desc: "Stories, poems, and essays" },
          ].map((item, i) => (
            <div key={i} className="bg-secondary/20 border border-border/50 p-6 rounded-2xl text-left hover:bg-secondary/40 transition-colors">
              <h3 className="font-semibold mb-2">{item.title}</h3>
              <p className="text-sm text-muted-foreground">{item.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
