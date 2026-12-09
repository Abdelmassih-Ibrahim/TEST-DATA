import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, CircleDashed, Play, Plus, TestTube2, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type TestStatus = "untested" | "passed" | "failed" | "blocked";
type ManagedCase = { id: string; title: string; suite: string; priority: "low" | "medium" | "high" | "critical"; status: TestStatus };
type TestRun = { id: string; name: string; created_at: string; passed: number; failed: number; blocked: number };
type ManagementState = { plan: string; cases: ManagedCase[]; runs: TestRun[] };

const STORAGE_KEY = "dataforge:test-management";
const EMPTY_STATE: ManagementState = { plan: "Regression plan", cases: [], runs: [] };

export default function TestManagementCenter({ language }: { language: "sv" | "en" }) {
  const t = (sv: string, en: string) => language === "sv" ? sv : en;
  const [state, setState] = useState<ManagementState>(EMPTY_STATE);
  const [title, setTitle] = useState("");
  const [suite, setSuite] = useState("Default suite");
  const [priority, setPriority] = useState<ManagedCase["priority"]>("medium");
  useEffect(() => { try { const saved = window.localStorage.getItem(STORAGE_KEY); if (saved) setState({ ...EMPTY_STATE, ...(JSON.parse(saved) as Partial<ManagementState>) }); } catch { /* ignore corrupted local data */ } }, []);
  const persist = (next: ManagementState) => { setState(next); window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next)); };
  const addCase = () => { if (!title.trim()) return; persist({ ...state, cases: [{ id: `TC-${String(state.cases.length + 1).padStart(4, "0")}`, title: title.trim(), suite: suite.trim() || "Default suite", priority, status: "untested" }, ...state.cases] }); setTitle(""); toast.success(t("Testfall skapat.", "Test case created.")); };
  const updateStatus = (id: string, status: TestStatus) => persist({ ...state, cases: state.cases.map((testCase) => testCase.id === id ? { ...testCase, status } : testCase) });
  const counts = useMemo(() => state.cases.reduce((acc, testCase) => ({ ...acc, [testCase.status]: acc[testCase.status] + 1 }), { untested: 0, passed: 0, failed: 0, blocked: 0 }), [state.cases]);
  const startRun = () => { const run: TestRun = { id: `RUN-${Date.now()}`, name: `${state.plan} · ${new Date().toLocaleDateString()}`, created_at: new Date().toISOString(), passed: counts.passed, failed: counts.failed, blocked: counts.blocked }; persist({ ...state, runs: [run, ...state.runs].slice(0, 20) }); toast.success(t("Testkörning sparad.", "Test run saved.")); };
  return <div className="space-y-4">
    <div className="grid gap-3 md:grid-cols-2">
      <Card><CardHeader><CardTitle className="text-base">{t("Testplan", "Test plan")}</CardTitle><CardDescription>{t("Samla testsviter och följ regressionen.", "Organize suites and track regression.")}</CardDescription></CardHeader><CardContent><Label htmlFor="test-plan">{t("Planens namn", "Plan name")}</Label><Input id="test-plan" value={state.plan} onChange={(event) => persist({ ...state, plan: event.target.value })} /></CardContent></Card>
      <Card><CardHeader><CardTitle className="text-base">{t("Körningsöversikt", "Run overview")}</CardTitle></CardHeader><CardContent className="grid grid-cols-4 gap-2 text-center text-xs"><Metric icon={CircleDashed} label={t("Ej körd", "Untested")} value={counts.untested} /><Metric icon={CheckCircle2} label={t("Godkänd", "Passed")} value={counts.passed} /><Metric icon={XCircle} label={t("Misslyckad", "Failed")} value={counts.failed} /><Metric icon={TestTube2} label={t("Blockerad", "Blocked")} value={counts.blocked} /></CardContent></Card>
    </div>
    <Card><CardHeader><CardTitle className="text-base">{t("Testfall", "Test cases")}</CardTitle><CardDescription>{t("Skapa och följ manuella testfall.", "Create and track manual test cases.")}</CardDescription></CardHeader><CardContent className="space-y-4">
      <div className="grid gap-2 sm:grid-cols-[1fr_180px_130px_auto] sm:items-end"><div className="space-y-1"><Label htmlFor="case-title">{t("Titel", "Title")}</Label><Input id="case-title" value={title} onChange={(event) => setTitle(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") addCase(); }} placeholder={t("Användare kan logga in", "User can sign in")} /></div><div className="space-y-1"><Label htmlFor="case-suite">{t("Testsvit", "Test suite")}</Label><Input id="case-suite" value={suite} onChange={(event) => setSuite(event.target.value)} /></div><div className="space-y-1"><Label htmlFor="case-priority">{t("Prioritet", "Priority")}</Label><select id="case-priority" className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm" value={priority} onChange={(event) => setPriority(event.target.value as ManagedCase["priority"])}><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option><option value="critical">Critical</option></select></div><Button onClick={addCase} disabled={!title.trim()}><Plus className="mr-1.5 h-4 w-4" />{t("Lägg till", "Add")}</Button></div>
      <div className="space-y-2">{state.cases.length === 0 ? <p className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">{t("Inga testfall ännu.", "No test cases yet.")}</p> : state.cases.map((testCase) => <div key={testCase.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border px-3 py-2"><div className="min-w-0"><div className="flex items-center gap-2"><span className="font-mono text-xs text-muted-foreground">{testCase.id}</span><span className="truncate text-sm font-medium">{testCase.title}</span><Badge variant="outline">{testCase.priority}</Badge></div><div className="text-xs text-muted-foreground">{testCase.suite}</div></div><select className="rounded border border-border bg-background px-2 py-1 text-xs" value={testCase.status} onChange={(event) => updateStatus(testCase.id, event.target.value as TestStatus)} aria-label={`${testCase.id} status`}><option value="untested">{t("Ej körd", "Untested")}</option><option value="passed">{t("Godkänd", "Passed")}</option><option value="failed">{t("Misslyckad", "Failed")}</option><option value="blocked">{t("Blockerad", "Blocked")}</option></select></div>)}</div>
      <Button variant="outline" onClick={startRun}><Play className="mr-1.5 h-4 w-4" />{t("Spara testkörning", "Save test run")}</Button>
    </CardContent></Card>
    <Card><CardHeader><CardTitle className="text-base">{t("Senaste testkörningar", "Recent test runs")}</CardTitle></CardHeader><CardContent className="space-y-2">{state.runs.length === 0 ? <p className="text-sm text-muted-foreground">{t("Körningshistorik visas här.", "Run history appears here.")}</p> : state.runs.map((run) => <div key={run.id} className="flex items-center justify-between gap-2 rounded-md border border-border px-3 py-2 text-sm"><span className="truncate">{run.name}</span><span className="shrink-0 text-xs text-muted-foreground">{run.passed} ✓ · {run.failed} ✕ · {run.blocked} blocked</span></div>)}</CardContent></Card>
  </div>;
}
function Metric({ icon: Icon, label, value }: { icon: typeof CircleDashed; label: string; value: number }) { return <div className="rounded-md bg-surface-subtle p-2"><Icon className="mx-auto mb-1 h-4 w-4 text-primary" /><div className="font-display text-lg font-semibold">{value}</div><div className="text-[10px] text-muted-foreground">{label}</div></div>; }
