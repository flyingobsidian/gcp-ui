import type { ComponentChildren } from "preact";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { errorText, runGcloud } from "../api.ts";
import { browserStorage } from "../browserStorage.ts";
import { copyToClipboard } from "../clipboard.ts";
import { vmConsoleUrl } from "../consoleLinks.ts";
import { isRecord } from "../flatten.ts";
import { ageText, ResultCache } from "../resultCache.ts";
import { serviceById } from "../services.ts";
import { sshCommand } from "../tableDefaults.ts";
import {
  disks, findInList, labels, metadataItems, networkInterfaces, networkTags, scheduling, serviceAccounts, summary,
  type Field, type Table,
} from "../vmInfo.ts";
import { describeArgs, type VmTarget } from "../vmRoute.ts";

type Row = Record<string, unknown>;

interface State {
  vm?: Row;
  // fromListAt is set while vm comes from the cached VM list (fetched then).
  fromListAt?: number;
  durationMs?: number;
  running: boolean;
  error: string;
}

// VmPage shows one VM. It paints at once from the cached VM list when there
// is one, then always fetches the current state with
// `gcloud compute instances describe`.
export function VmPage({ target }: { target: VmTarget }) {
  const { project, zone, name } = target;
  const [state, setState] = useState<State>(() => {
    const listed = new ResultCache(browserStorage()).fresh(project, serviceById("vms")!.args);
    const vm = listed && findInList(listed.response.output, zone, name);
    return vm ? { vm, fromListAt: listed.fetchedAt, running: true, error: "" } : { running: true, error: "" };
  });
  const [copied, setCopied] = useState<boolean | undefined>(undefined);
  const abort = useRef<AbortController | null>(null);

  const refresh = async () => {
    abort.current?.abort();
    const ctl = new AbortController();
    abort.current = ctl;
    setState((s) => ({ ...s, running: true, error: "" }));
    try {
      const resp = await runGcloud(describeArgs(target), project, ctl.signal);
      if (abort.current !== ctl) return;
      if (!isRecord(resp.output)) throw new Error("gcloud did not return an instance");
      setState({ vm: resp.output, durationMs: resp.durationMs, running: false, error: "" });
    } catch (err) {
      if (!ctl.signal.aborted) setState((s) => ({ ...s, running: false, error: errorText(err) }));
    }
  };

  useEffect(() => {
    document.title = `${name} · VM · gcp-ui`;
    void refresh();
    return () => abort.current?.abort();
  }, []);

  useEffect(() => {
    if (copied === undefined) return;
    const t = setTimeout(() => setCopied(undefined), 1500);
    return () => clearTimeout(t);
  }, [copied]);

  const { vm } = state;
  const ssh = useMemo(() => (vm ? sshCommand(vm, project) : undefined), [vm, project]);
  const consoleHref = vmConsoleUrl({ name, zone }, project);
  const status = typeof vm?.["status"] === "string" ? vm["status"] : "";

  return (
    <div class="vm-page">
      <nav class="crumbs">
        <a href={`/?layout=${project}/vms`} title="List the VMs in this project">{project} / VMs</a>
        <span class="muted"> / {zone}</span>
      </nav>
      <header class="vm-head">
        <h1>{name}</h1>
        {status && <span class={`vm-status ${statusClass(status)}`}>{status}</span>}
        <span class="vm-actions">
          <button type="button" onClick={() => void refresh()} disabled={state.running} title="Fetch the current state">
            {state.running ? "…" : "⟳ Refresh"}
          </button>
          {ssh && (
            <button type="button" class={copied === undefined ? "" : copied ? "copied" : "failed"}
              title="Copy gcloud compute ssh command (IAP tunnel)"
              onClick={async () => setCopied(await copyToClipboard(ssh))}>
              {copied === undefined ? "⌨ ssh" : copied ? "✓ copied" : "✗ copy failed"}
            </button>
          )}
          {consoleHref && <a href={consoleHref} target="_blank" rel="noopener noreferrer">Cloud console ↗</a>}
        </span>
      </header>
      <div class={`status ${state.error ? "error" : ""}`}>
        {[
          state.error,
          state.fromListAt !== undefined ? `showing VM list cached ${ageText(Date.now() - state.fromListAt)}` : "",
          state.running ? "fetching…" : state.durationMs !== undefined ? `gcloud ${state.durationMs} ms` : "",
        ].filter(Boolean).join(" · ")}
      </div>
      {vm && <VmDetails vm={vm} />}
    </div>
  );
}

function statusClass(status: string): string {
  if (status === "RUNNING") return "ok";
  if (["TERMINATED", "STOPPED", "SUSPENDED"].includes(status)) return "off";
  return "busy";
}

function VmDetails({ vm }: { vm: Row }) {
  const lbls = labels(vm);
  const tags = networkTags(vm);
  const meta = metadataItems(vm);
  return (
    <div class="vm-sections">
      <Section title="Summary"><Fields list={summary(vm)} /></Section>
      <Section title="Network interfaces"><SmallTable table={networkInterfaces(vm)} /></Section>
      {tags.length > 0 && <Section title="Network tags"><p class="vm-tags">{tags.map((t) => <code key={t}>{t}</code>)}</p></Section>}
      <Section title="Disks"><SmallTable table={disks(vm)} /></Section>
      <Section title="Service accounts"><Fields list={serviceAccounts(vm)} empty="none" /></Section>
      <Section title="Scheduling"><Fields list={scheduling(vm)} /></Section>
      {lbls.length > 0 && <Section title="Labels"><Fields list={lbls} /></Section>}
      {meta.length > 0 && <Section title="Metadata"><Fields list={meta} pre /></Section>}
      <details class="vm-raw">
        <summary>Raw JSON</summary>
        <pre>{JSON.stringify(vm, null, 2)}</pre>
      </details>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ComponentChildren }) {
  return (
    <section class="vm-section">
      <h2>{title}</h2>
      {children}
    </section>
  );
}

function Fields({ list, pre, empty }: { list: Field[]; pre?: boolean; empty?: string }) {
  if (list.length === 0) return <p class="muted">{empty ?? "—"}</p>;
  return (
    <dl class="fields">
      {list.map(([k, v], i) => [
        <dt key={`k${i}`}>{k}</dt>,
        <dd key={`v${i}`}>{pre ? <pre>{v}</pre> : v}</dd>,
      ])}
    </dl>
  );
}

function SmallTable({ table }: { table: Table }) {
  if (table.rows.length === 0) return <p class="muted">none</p>;
  return (
    <table class="small">
      <thead><tr>{table.columns.map((c) => <th key={c}>{c}</th>)}</tr></thead>
      <tbody>
        {table.rows.map((r, i) => <tr key={i}>{r.map((v, j) => <td key={j}>{v}</td>)}</tr>)}
      </tbody>
    </table>
  );
}
