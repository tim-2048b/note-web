import { useEffect, useId, useState, type FormEvent } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import type { NavSubpage, Solution, SolutionInput } from "@/data/site";

const LANGS = ["", "powershell", "cmd", "python", "bash", "sql", "text"];

interface StepDraft {
  key: number;
  title: string;
  detail: string;
  code: string;
  lang: string;
}

interface Draft {
  subpage_id: number;
  title: string;
  summary: string;
  tags: string;
  steps: StepDraft[];
}

let stepKey = 0;
const blankStep = (): StepDraft => ({ key: ++stepKey, title: "", detail: "", code: "", lang: "" });

const toDraft = (sol: Solution | null, subpageId: number): Draft =>
  sol
    ? {
        subpage_id: sol.subpage_id,
        title: sol.title,
        summary: sol.summary,
        tags: sol.tags.join(", "),
        steps: sol.steps.map((st) => ({ key: ++stepKey, title: st.title, detail: st.detail, code: st.code ?? "", lang: st.lang ?? "" })),
      }
    : { subpage_id: subpageId, title: "", summary: "", tags: "", steps: [blankStep()] };

type Errors = Partial<Record<"title" | "subpage" | "steps", string>> & { step?: Record<number, string> };

function validate(d: Draft, subpages: NavSubpage[]): Errors {
  const e: Errors = {};
  if (!d.title.trim()) e.title = "Give the workflow a title";
  if (!subpages.some((x) => x.id === d.subpage_id)) e.subpage = "Pick a sub-page";
  if (d.steps.length === 0) e.steps = "Add at least one step";
  const step: Record<number, string> = {};
  d.steps.forEach((st) => {
    if (!st.title.trim()) step[st.key] = "Step needs a title";
  });
  if (Object.keys(step).length) e.step = step;
  return e;
}

const hasErrors = (e: Errors) => Boolean(e.title || e.subpage || e.steps || e.step);

export interface SolutionFormProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** null = create a new workflow */
  solution: Solution | null;
  subpages: NavSubpage[];
  defaultSubpageId: number;
  onSubmit: (input: SolutionInput) => void;
}

export function SolutionForm({ open, onOpenChange, solution, subpages, defaultSubpageId, onSubmit }: SolutionFormProps) {
  const uid = useId();
  const [draft, setDraft] = useState<Draft>(() => toDraft(solution, defaultSubpageId));
  const [tried, setTried] = useState(false);

  useEffect(() => {
    if (open) {
      setDraft(toDraft(solution, defaultSubpageId));
      setTried(false);
    }
  }, [open, solution, defaultSubpageId]);

  // Errors show after the first submit attempt and clear as fields are fixed.
  const errors: Errors = tried ? validate(draft, subpages) : {};

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft((d) => ({ ...d, [k]: v }));
  const setStep = (key: number, patch: Partial<StepDraft>) =>
    setDraft((d) => ({ ...d, steps: d.steps.map((st) => (st.key === key ? { ...st, ...patch } : st)) }));
  const moveStep = (i: number, dir: -1 | 1) =>
    setDraft((d) => {
      const steps = [...d.steps];
      [steps[i], steps[i + dir]] = [steps[i + dir], steps[i]];
      return { ...d, steps };
    });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (hasErrors(validate(draft, subpages))) return;
    onSubmit({
      subpage_id: draft.subpage_id,
      title: draft.title,
      summary: draft.summary,
      tags: [...new Set(draft.tags.split(",").map((t) => t.trim()).filter(Boolean))],
      steps: draft.steps.map((st) => ({
        title: st.title,
        detail: st.detail,
        ...(st.code.trim() && { code: st.code }),
        ...(st.code.trim() && st.lang && { lang: st.lang }),
      })),
    });
  };

  const id = (s: string) => `${uid}-${s}`;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <form onSubmit={submit} noValidate className="grid gap-4">
          <DialogHeader>
            <DialogTitle className="font-serif text-xl">{solution ? "Edit workflow" : "New workflow"}</DialogTitle>
            <DialogDescription>Saved to the solution and solution_step tables in this browser.</DialogDescription>
          </DialogHeader>

          <div className="grid gap-3 sm:grid-cols-[1fr_200px]">
            <div className="grid gap-1.5">
              <Label htmlFor={id("title")}>Title</Label>
              <Input
                id={id("title")}
                value={draft.title}
                onChange={(e) => set("title", e.target.value)}
                aria-invalid={Boolean(errors.title)}
                aria-describedby={errors.title ? id("title-err") : undefined}
                placeholder="e.g. Application crash triage"
                autoFocus
              />
              {errors.title && (
                <p id={id("title-err")} className="text-xs text-destructive">
                  {errors.title}
                </p>
              )}
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor={id("sub")}>Sub-page</Label>
              <NativeSelect
                id={id("sub")}
                className="w-full"
                value={String(draft.subpage_id)}
                onChange={(e) => set("subpage_id", Number(e.target.value))}
                aria-invalid={Boolean(errors.subpage)}
              >
                {subpages.map((s) => (
                  <NativeSelectOption key={s.id} value={String(s.id)}>
                    {s.label}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
              {errors.subpage && <p className="text-xs text-destructive">{errors.subpage}</p>}
            </div>
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor={id("summary")}>Summary</Label>
            <Textarea id={id("summary")} rows={2} value={draft.summary} onChange={(e) => set("summary", e.target.value)} placeholder="One or two sentences on what this workflow finds" />
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor={id("tags")}>Tags</Label>
            <Input id={id("tags")} value={draft.tags} onChange={(e) => set("tags", e.target.value)} placeholder="Comma separated, e.g. ULS, Merge-SPLogFile" />
          </div>

          <fieldset className="grid gap-3">
            <legend className="mb-2 text-sm font-medium">Steps</legend>
            {draft.steps.map((st, i) => {
              const err = errors.step?.[st.key];
              return (
                <div key={st.key} className="grid gap-2 rounded-lg border border-border p-3">
                  <div className="flex items-center gap-1.5">
                    <span className="w-6 font-mono text-xs text-muted-foreground">{String(i + 1).padStart(2, "0")}</span>
                    <Input
                      aria-label={`Step ${i + 1} title`}
                      value={st.title}
                      onChange={(e) => setStep(st.key, { title: e.target.value })}
                      aria-invalid={Boolean(err)}
                      placeholder="Step title"
                      className="h-8 flex-1"
                    />
                    <Button type="button" variant="ghost" size="icon-sm" aria-label={`Move step ${i + 1} up`} disabled={i === 0} onClick={() => moveStep(i, -1)}>
                      <ArrowUp aria-hidden="true" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Move step ${i + 1} down`}
                      disabled={i === draft.steps.length - 1}
                      onClick={() => moveStep(i, 1)}
                    >
                      <ArrowDown aria-hidden="true" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Remove step ${i + 1}`}
                      onClick={() => set("steps", draft.steps.filter((x) => x.key !== st.key))}
                    >
                      <Trash2 aria-hidden="true" />
                    </Button>
                  </div>
                  {err && <p className="pl-7 text-xs text-destructive">{err}</p>}
                  <div className="grid gap-2 pl-7">
                    <Textarea aria-label={`Step ${i + 1} detail`} rows={2} value={st.detail} onChange={(e) => setStep(st.key, { detail: e.target.value })} placeholder="What to do and what to look for" />
                    <Textarea
                      aria-label={`Step ${i + 1} code`}
                      rows={2}
                      value={st.code}
                      onChange={(e) => setStep(st.key, { code: e.target.value })}
                      placeholder="Optional command or snippet"
                      className="font-mono text-xs"
                      spellCheck={false}
                    />
                    <NativeSelect
                      size="sm"
                      aria-label={`Step ${i + 1} code language`}
                      value={st.lang}
                      disabled={!st.code.trim()}
                      onChange={(e) => setStep(st.key, { lang: e.target.value })}
                    >
                      {[...new Set([...LANGS, st.lang])].map((l) => (
                        <NativeSelectOption key={l} value={l}>
                          {l || "No language"}
                        </NativeSelectOption>
                      ))}
                    </NativeSelect>
                  </div>
                </div>
              );
            })}
            {errors.steps && <p className="text-xs text-destructive">{errors.steps}</p>}
            <Button type="button" variant="outline" size="sm" className="gap-1.5 justify-self-start" onClick={() => set("steps", [...draft.steps, blankStep()])}>
              <Plus aria-hidden="true" />
              Add step
            </Button>
          </fieldset>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit">{solution ? "Save changes" : "Create workflow"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
