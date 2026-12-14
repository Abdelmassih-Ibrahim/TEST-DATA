import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Building2, ShieldCheck, UserPlus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/lib/auth";
import { useAppPrefs } from "@/lib/i18n";
import {
  appendEnterpriseAudit,
  canManageOrganization,
  ENTERPRISE_ROLE_LABELS,
  loadActiveOrganizationId,
  loadOrganizations,
  saveActiveOrganizationId,
  saveOrganizations,
  type EnterpriseMember,
  type EnterpriseOrganization,
  type EnterpriseRole,
} from "@/lib/enterprise";

export const Route = createFileRoute("/settings")({
  head: () => ({
    meta: [
      { title: "Settings — DataForge" },
      { name: "description", content: "Manage language, appearance theme, and account session settings." },
      { property: "og:title", content: "Settings — DataForge" },
      { property: "og:description", content: "Manage language, appearance theme, and account session settings." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SettingsPage,
});

function SettingsPage() {
  const { lang, setLang, theme, setTheme, t } = useAppPrefs();
  const { user, setAuthModalOpen, signOut } = useAuth();
  const [organizations, setOrganizations] = useState<EnterpriseOrganization[]>([]);
  const [activeOrganizationId, setActiveOrganizationId] = useState("");
  const [organizationName, setOrganizationName] = useState("");
  const [organizationDescription, setOrganizationDescription] = useState("");
  const [memberEmail, setMemberEmail] = useState("");
  const [memberRole, setMemberRole] = useState<EnterpriseRole>("tester");

  useEffect(() => {
    const loaded = loadOrganizations();
    setOrganizations(loaded);
    const active = loadActiveOrganizationId();
    setActiveOrganizationId(active && loaded.some((item) => item.id === active) ? active : loaded[0]?.id ?? "");
  }, []);

  const activeOrganization = organizations.find((item) => item.id === activeOrganizationId) ?? null;

  const persistOrganizations = (next: EnterpriseOrganization[], activeId?: string) => {
    setOrganizations(next);
    saveOrganizations(next);
    if (activeId) {
      setActiveOrganizationId(activeId);
      saveActiveOrganizationId(activeId);
    }
  };

  const createOrganization = () => {
    const name = organizationName.trim();
    if (!name) return;
    const slug = name.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "") || `org-${Date.now()}`;
    const organization: EnterpriseOrganization = {
      id: `org_${Date.now()}_${Math.floor(Math.random() * 9999)}`,
      name,
      slug,
      role: "owner",
      members: [{
        id: `member_${Date.now()}`,
        name: user?.email?.split("@")[0] ?? (lang === "sv" ? "Ägare" : "Owner"),
        email: user?.email ?? "local-owner@example.test",
        role: "owner",
        status: "active",
        addedAt: new Date().toISOString(),
      }],
      updatedAt: new Date().toISOString(),
    };
    persistOrganizations([organization, ...organizations], organization.id);
    appendEnterpriseAudit({
      organizationId: organization.id,
      actor: user?.email ?? "local-owner",
      action: "organization_created",
      targetType: "organization",
      targetId: organization.id,
      details: { name, description: organizationDescription },
    });
    setOrganizationName("");
    setOrganizationDescription("");
  };

  const inviteMember = () => {
    if (!activeOrganization || !memberEmail.trim() || !canManageOrganization(activeOrganization.role)) return;
    const email = memberEmail.trim().toLowerCase();
    if (activeOrganization.members.some((member) => member.email.toLowerCase() === email)) return;
    const member: EnterpriseMember = {
      id: `member_${Date.now()}_${Math.floor(Math.random() * 9999)}`,
      name: email.split("@")[0],
      email,
      role: memberRole,
      status: "invited",
      addedAt: new Date().toISOString(),
    };
    const next = organizations.map((organization) =>
      organization.id === activeOrganization.id
        ? { ...organization, members: [...organization.members, member], updatedAt: new Date().toISOString() }
        : organization,
    );
    persistOrganizations(next);
    appendEnterpriseAudit({
      organizationId: activeOrganization.id,
      actor: user?.email ?? "local-owner",
      action: "member_invited",
      targetType: "organization_member",
      targetId: member.id,
      details: { email, role: memberRole },
    });
    setMemberEmail("");
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight">{t("Inställningar", "Settings")}</h1>
        <p className="text-sm text-muted-foreground">
          {t("Anpassa språk, färgtema och konto.", "Customize language, appearance theme, and account.")}
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="font-display text-base">{t("Språk", "Language")}</CardTitle>
            <CardDescription>{t("Välj gränssnittsspråk.", "Choose interface language.")}</CardDescription>
          </CardHeader>
          <CardContent className="flex gap-2">
            <Button variant={lang === "sv" ? "default" : "outline"} onClick={() => setLang("sv")}>
              Svenska
            </Button>
            <Button variant={lang === "en" ? "default" : "outline"} onClick={() => setLang("en")}>
              English
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="font-display text-base">{t("Utseende", "Appearance")}</CardTitle>
            <CardDescription>{t("Växla mellan ljust och mörkt tema.", "Switch between light and dark mode.")}</CardDescription>
          </CardHeader>
          <CardContent className="flex gap-2">
            <Button variant={theme === "light" ? "default" : "outline"} onClick={() => setTheme("light")}>
              {t("Ljust", "Light")}
            </Button>
            <Button variant={theme === "dark" ? "default" : "outline"} onClick={() => setTheme("dark")}>
              {t("Mörkt", "Dark")}
            </Button>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="font-display text-base">{t("Introduktion", "Onboarding")}</CardTitle>
          <CardDescription>
            {t("Ändra din rekommenderade roll eller visa introduktionen igen.", "Change your recommended role or show the introduction again.")}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button
            variant="outline"
            onClick={() => {
              window.localStorage.removeItem("dataforge:onboarding-complete");
              window.dispatchEvent(new Event("dataforge:open-onboarding"));
            }}
          >
            {t("Starta om introduktionen", "Restart onboarding")}
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="font-display text-base">{t("Konto & Molnsynk", "Account & Cloud Sync")}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-sm text-muted-foreground">
            {user ? `${t("Inloggad som", "Signed in as")} ${user.email}` : t("Inte inloggad (lokalt läge).", "Not signed in (local mode).")}
          </div>
          {user ? (
            <Button variant="outline" onClick={() => void signOut()}>
              {t("Logga ut", "Sign out")}
            </Button>
          ) : (
            <Button onClick={() => setAuthModalOpen(true)}>{t("Logga in", "Sign in")}</Button>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
