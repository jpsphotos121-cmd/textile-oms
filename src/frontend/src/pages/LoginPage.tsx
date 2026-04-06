import { Button } from "@/components/ui/button";
import { Loader2 } from "lucide-react";
import { useInternetIdentity } from "../hooks/useInternetIdentity";

export function LoginPage() {
  const { login, isLoggingIn, isInitializing } = useInternetIdentity();

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="w-full max-w-sm">
        <div className="bg-card border border-border rounded-xl shadow-sm p-8 text-center">
          <div className="font-display text-3xl font-bold text-primary mb-1">
            TEXAGENT
          </div>
          <div className="text-muted-foreground text-sm mb-8">
            Textile Order Management System
          </div>

          <div className="space-y-3">
            <Button
              onClick={login}
              disabled={isLoggingIn || isInitializing}
              className="w-full bg-primary hover:bg-primary/90"
              size="lg"
            >
              {isLoggingIn ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />{" "}
                  Connecting...
                </>
              ) : (
                "Login with Internet Identity"
              )}
            </Button>
          </div>

          <p className="text-xs text-muted-foreground mt-6">
            Secure login powered by Internet Computer
          </p>
        </div>
      </div>
    </div>
  );
}
