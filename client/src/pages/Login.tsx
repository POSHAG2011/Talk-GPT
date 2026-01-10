import { useEffect } from "react";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Sparkles, ArrowRight } from "lucide-react";

export default function Login() {
  const { user, isLoading } = useAuth();

  useEffect(() => {
    if (user) {
      window.location.href = "/";
    }
  }, [user]);

  if (isLoading) return null;

  return (
    <div className="min-h-screen w-full flex flex-col items-center justify-center bg-background p-4 relative overflow-hidden">
      {/* Background gradients */}
      <div className="absolute top-[-10%] right-[-10%] w-[500px] h-[500px] bg-primary/10 rounded-full blur-3xl opacity-50" />
      <div className="absolute bottom-[-10%] left-[-10%] w-[500px] h-[500px] bg-blue-500/10 rounded-full blur-3xl opacity-50" />

      <div className="w-full max-w-md space-y-8 relative z-10">
        <div className="flex flex-col items-center text-center space-y-6">
          <div className="w-20 h-20 bg-primary/10 rounded-3xl flex items-center justify-center shadow-inner mb-2">
            <Sparkles className="w-10 h-10 text-primary animate-pulse" />
          </div>
          
          <div className="space-y-2">
            <h1 className="text-3xl md:text-4xl font-bold tracking-tighter">
              Welcome to AI Chat
            </h1>
            <p className="text-muted-foreground text-lg">
              Your intelligent companion for creativity, productivity, and learning.
            </p>
          </div>
        </div>

        <div className="space-y-4 pt-4">
          <div className="bg-card border border-border/50 rounded-2xl p-8 shadow-xl shadow-black/5 space-y-6">
            <div className="space-y-2 text-center">
              <h2 className="text-xl font-semibold">Sign in to continue</h2>
              <p className="text-sm text-muted-foreground">
                Use your Replit account to access the platform securely.
              </p>
            </div>
            
            <Button 
              size="lg" 
              className="w-full h-12 text-base font-medium rounded-xl shadow-lg shadow-primary/20 hover:shadow-xl hover:shadow-primary/30 transition-all"
              onClick={() => window.location.href = "/api/login"}
            >
              Login with Replit
              <ArrowRight className="ml-2 w-4 h-4" />
            </Button>
          </div>
          
          <p className="text-center text-xs text-muted-foreground px-8">
            By continuing, you agree to our Terms of Service and Privacy Policy.
          </p>
        </div>
      </div>
    </div>
  );
}
