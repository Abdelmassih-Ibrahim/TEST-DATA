import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Copy, KeyRound, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/lib/auth";
import { createApiKeyFn, getCloudOverview, revokeApiKeyFn } from "@/lib/cloud.functions";
import { useAppPrefs } from "@/lib/i18n";

export const Route = createFileRoute("/api/")({
  head: () => ({
    meta: [
      { title: "API & Integrations — DataForge" },
      {
        name: "description",
        content: "Manage API keys and generate synthetic test data from CI/CD pipelines or cURL.",
      },
      { property: "og:title", content: "API & Integrations — DataForge" },
      {
        property: "og:description",
        content: "Manage API keys and generate synthetic test data from CI/CD pipelines or cURL.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ApiPage,
});

function ApiPage() {
  const { t } = useAppPrefs();
  const { user, setAuthModalOpen } = useAuth();
  const queryClient = useQueryClient();
  const createKey = useServerFn(createApiKeyFn);
  const revokeKey = useServerFn(revokeApiKeyFn);

  const [keyName, setKeyName] = useState("");
  const [newRawKey, setNewRawKey] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const cloudQuery = useQuery({
    queryKey: ["cloud-overview", user?.id],
    queryFn: () => getCloudOverview(),
    enabled: Boolean(user),
  });
  const apiKeys = cloudQuery.data?.apiKeys ?? [];

  const [origin, setOrigin] = useState("https://your-dataforge-domain.example");
  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);
  const endpointUrl = `${origin}/api/public/generate`;
  const curlSnippet = `curl -X POST "${endpointUrl}" \\\n  -H "Content-Type: application/json" \\\n  -H "x-api-key: ${newRawKey ?? "df_live_YOUR_API_KEY"}" \\\n  -d '{"category":"personal","count":25,"country":"SE","language":"sv","format":"json"}'`;

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!keyName.trim()) return;
    setBusy(true);
    try {
      const res = await createKey({ data: { name: keyName.trim() } });
      setNewRawKey(res.rawKey);
      setKeyName("");
      void queryClient.invalidateQueries({ queryKey: ["cloud-overview"] });
      toast.success(
        t(
          "API-nyckel skapad. Kopiera den nu — den visas bara en gång.",
          "API key created. Copy it now — shown once.",
        ),
      );
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : t("Kunde inte skapa nyckel.", "Failed to create key."),
      );
    } finally {
      setBusy(false);
    }
  };

  const handleRevoke = async (id: string) => {
    await revokeKey({ data: { id } });
    void queryClient.invalidateQueries({ queryKey: ["cloud-overview"] });
    toast.success(t("API-nyckel återkallad.", "API key revoked."));
  };

  const copyText = async (text: string) => {
    await navigator.clipboard.writeText(text);
    toast.success(t("Kopierat till urklipp.", "Copied to clipboard."));
  };

  return (
    <div className="route-view space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight">
          {t("API & Integrationer", "API & Integrations")}
        </h1>
        <p className="text-sm text-muted-foreground">
          {t(
            "Skapa API-nycklar och generera syntetisk testdata direkt i CI/CD-flöden.",
            "Create API keys and generate synthetic test data directly in CI/CD pipelines.",
          )}
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="font-display text-base">{t("API-nycklar", "API Keys")}</CardTitle>
          <CardDescription>
            {t(
              "Nycklar lagras endast som SHA-256-hash i molndatabasen.",
              "Keys are stored exclusively as SHA-256 hashes in the cloud database.",
            )}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {!user ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border bg-surface-subtle p-4 text-sm">
              <span>
                {t(
                  "Logga in för att skapa och hantera API-nycklar.",
                  "Sign in to create and manage API keys.",
                )}
              </span>
              <Button size="sm" onClick={() => setAuthModalOpen(true)}>
                {t("Logga in", "Sign in")}
              </Button>
            </div>
          ) : (
            <>
              <form onSubmit={handleCreate} className="flex gap-2">
                <Input
                  value={keyName}
                  onChange={(e) => setKeyName(e.target.value)}
                  placeholder={t(
                    "Namn på nyckel (t.ex. GitHub Actions Staging)",
                    "Key name (e.g. GitHub Actions Staging)",
                  )}
                  required
                />
                <Button type="submit" disabled={busy}>
                  <Plus className="mr-1.5 h-4 w-4" />
                  {t("Skapa nyckel", "Create key")}
                </Button>
              </form>

              {newRawKey && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-success/40 bg-surface-subtle p-3">
                  <code className="break-all font-mono text-xs">{newRawKey}</code>
                  <Button size="sm" variant="outline" onClick={() => void copyText(newRawKey)}>
                    <Copy className="mr-1 h-3.5 w-3.5" />
                    {t("Kopiera", "Copy")}
                  </Button>
                </div>
              )}

              <div className="space-y-2">
                {apiKeys.map((k) => (
                  <div
                    key={k.id}
                    className="flex items-center justify-between rounded-md border border-border px-3 py-2 text-sm"
                  >
                    <div className="flex items-center gap-2.5">
                      <KeyRound className="h-4 w-4 text-muted-foreground" />
                      <div>
                        <div className="font-medium">{k.name}</div>
                        <div className="font-mono text-xs text-muted-foreground">
                          {k.prefix}… ·{" "}
                          {k.last_used_at
                            ? new Date(k.last_used_at).toLocaleDateString()
                            : t("Aldrig använd", "Never used")}
                        </div>
                      </div>
                    </div>
                    <Button size="icon" variant="ghost" onClick={() => void handleRevoke(k.id)}>
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                ))}
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle className="font-display text-base">cURL / CI-CD</CardTitle>
            <CardDescription className="font-mono text-xs">
              POST /api/public/generate
            </CardDescription>
          </div>
          <Button size="sm" variant="outline" onClick={() => void copyText(curlSnippet)}>
            <Copy className="mr-1.5 h-3.5 w-3.5" />
            {t("Kopiera", "Copy")}
          </Button>
        </CardHeader>
        <CardContent>
          <pre className="overflow-x-auto rounded-md bg-surface-subtle p-3 font-mono text-xs">
            {curlSnippet}
          </pre>
          <p className="mt-3 text-xs text-muted-foreground">
            {t(
              "format stöder json, csv, xml och sql. JSON ger API-metadata; XML och SQL returnerar huvudtabellen.",
              "format supports json, csv, xml, and sql. JSON includes API metadata; XML and SQL return the primary table.",
            )}
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
