import { useState } from "react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import { useAuth } from "@/lib/auth";
import { useAppPrefs } from "@/lib/i18n";

export function AuthModal() {
  const { authModalOpen, setAuthModalOpen } = useAuth();
  const { t } = useAppPrefs();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || password.length < 6) {
      toast.error(
        t(
          "Ange en giltig e-post och lösenord (minst 6 tecken).",
          "Enter a valid email and password (min 6 chars).",
        ),
      );
      return;
    }
    setBusy(true);
    try {
      if (mode === "signin") {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
        toast.success(t("Inloggad i DataForge.", "Signed in to DataForge."));
        setAuthModalOpen(false);
      } else {
        const { error } = await supabase.auth.signUp({ email: email.trim(), password });
        if (error) throw error;
        toast.success(
          t(
            "Konto skapat! Kontrollera din e-post för bekräftelselänk.",
            "Account created! Check your email to confirm.",
          ),
        );
        setAuthModalOpen(false);
      }
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : t("Inloggningen misslyckades.", "Authentication failed."),
      );
    } finally {
      setBusy(false);
    }
  };

  const handleOAuth = async (provider: "google") => {
    setBusy(true);
    try {
      const res = await lovable.auth.signInWithOAuth(provider, {
        redirect_uri: window.location.origin,
      });
      if (res.error) throw res.error;
      if (!res.redirected) setAuthModalOpen(false);
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : t("Social inloggning misslyckades.", "Social sign-in failed."),
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={authModalOpen} onOpenChange={setAuthModalOpen}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {mode === "signin"
              ? t("Logga in på DataForge", "Sign in to DataForge")
              : t("Skapa konto", "Create account")}
          </DialogTitle>
          <DialogDescription>
            {t(
              "Synkronisera sparade konfigurationer, dataset-historik och API-nycklar i molnet.",
              "Sync saved configurations, dataset history, and API keys in the cloud.",
            )}
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={() => handleOAuth("google")}
          >
            {t("Fortsätt med Google", "Continue with Google")}
          </Button>
        </div>

        <div className="relative my-1 flex items-center">
          <Separator className="flex-1" />
          <span className="px-2 text-xs text-muted-foreground">
            {t("eller e-post", "or email")}
          </span>
          <Separator className="flex-1" />
        </div>

        <form onSubmit={handleEmailAuth} className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="auth-email">{t("E-post", "Email")}</Label>
            <Input
              id="auth-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="auth-password">{t("Lösenord", "Password")}</Label>
            <Input
              id="auth-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={6}
              required
            />
          </div>
          <Button type="submit" className="w-full" disabled={busy}>
            {mode === "signin" ? t("Logga in", "Sign in") : t("Registrera", "Sign up")}
          </Button>
        </form>

        <p className="text-center text-xs text-muted-foreground">
          {mode === "signin"
            ? t("Saknar du konto?", "No account yet?")
            : t("Har du redan konto?", "Already have an account?")}{" "}
          <button
            type="button"
            className="font-medium text-primary underline-offset-4 hover:underline"
            onClick={() => setMode(mode === "signin" ? "signup" : "signin")}
          >
            {mode === "signin" ? t("Skapa konto", "Sign up") : t("Logga in", "Sign in")}
          </button>
        </p>
      </DialogContent>
    </Dialog>
  );
}
