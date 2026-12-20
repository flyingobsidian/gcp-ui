// Presentation of one Compute Engine instance (the JSON of
// `gcloud compute instances describe`) as labelled fields and small tables.
// Values come from gcloud and are only ever rendered as text.

import { lastSegment } from "./consoleLinks.ts";
import { isRecord } from "./flatten.ts";

type Row = Record<string, unknown>;

export type Field = [label: string, value: string];

export interface Table {
  columns: string[];
  rows: string[][];
}

export const text = (v: unknown): string => {
  if (v === undefined || v === null) return "";
  if (typeof v === "string") return v;
  if (typeof v === "number" || typeof v === "boolean") return String(v);
  return JSON.stringify(v);
};

const records = (v: unknown): Row[] => (Array.isArray(v) ? v.filter(isRecord) : []);

// fields drops fields with no value.
const fields = (list: Field[]): Field[] => list.filter(([, v]) => v !== "");

// metadataItems lists the instance metadata as key/value pairs.
export function metadataItems(vm: Row): Field[] {
  const m = vm["metadata"];
  return records(isRecord(m) ? m["items"] : undefined).map((i) => [text(i["key"]), text(i["value"])] as Field);
}

function metadataValue(vm: Row, key: string): string {
  return metadataItems(vm).find(([k]) => k === key)?.[1] ?? "";
}

export function summary(vm: Row): Field[] {
  return fields([
    ["status", text(vm["status"])],
    ["zone", lastSegment(vm["zone"])],
    ["machine type", lastSegment(vm["machineType"])],
    ["CPU platform", text(vm["cpuPlatform"])],
    ["created", text(vm["creationTimestamp"])],
    ["last started", text(vm["lastStartTimestamp"])],
    ["last stopped", text(vm["lastStopTimestamp"])],
    ["id", text(vm["id"])],
    ["description", text(vm["description"])],
    ["hostname", text(vm["hostname"])],
    ["deletion protection", vm["deletionProtection"] === undefined ? "" : text(vm["deletionProtection"])],
    ["MIG", lastSegment(metadataValue(vm, "created-by"))],
    ["instance template", lastSegment(metadataValue(vm, "instance-template"))],
  ]);
}

export function labels(vm: Row): Field[] {
  const l = vm["labels"];
  return isRecord(l) ? Object.entries(l).map(([k, v]) => [k, text(v)] as Field) : [];
}

export function networkTags(vm: Row): string[] {
  const t = vm["tags"];
  const items = isRecord(t) ? t["items"] : undefined;
  return Array.isArray(items) ? items.map(text) : [];
}

export function networkInterfaces(vm: Row): Table {
  return {
    columns: ["name", "network", "subnetwork", "internal IP", "external IP", "stack"],
    rows: records(vm["networkInterfaces"]).map((n) => [
      text(n["name"]),
      lastSegment(n["network"]),
      lastSegment(n["subnetwork"]),
      text(n["networkIP"]),
      records(n["accessConfigs"]).map((a) => text(a["natIP"])).filter(Boolean).join(", "),
      text(n["stackType"]),
    ]),
  };
}

export function disks(vm: Row): Table {
  return {
    columns: ["device", "disk", "boot", "mode", "type", "size GB", "auto-delete"],
    rows: records(vm["disks"]).map((d) => [
      text(d["deviceName"]),
      lastSegment(d["source"]),
      d["boot"] === true ? "yes" : "",
      text(d["mode"]),
      text(d["type"]),
      text(d["diskSizeGb"]),
      d["autoDelete"] === true ? "yes" : d["autoDelete"] === false ? "no" : "",
    ]),
  };
}

// serviceAccounts lists each service account with its OAuth scopes, shortened
// to the scope name ("https://www.googleapis.com/auth/cloud-platform" →
// "cloud-platform").
export function serviceAccounts(vm: Row): Field[] {
  return records(vm["serviceAccounts"]).map((s) => [
    text(s["email"]),
    (Array.isArray(s["scopes"]) ? s["scopes"] : []).map(lastSegment).join(", "),
  ] as Field);
}

export function scheduling(vm: Row): Field[] {
  const s = isRecord(vm["scheduling"]) ? vm["scheduling"] : {};
  return fields([
    ["provisioning model", text(s["provisioningModel"])],
    ["preemptible", s["preemptible"] === undefined ? "" : text(s["preemptible"])],
    ["on host maintenance", text(s["onHostMaintenance"])],
    ["automatic restart", s["automaticRestart"] === undefined ? "" : text(s["automaticRestart"])],
    ["termination action", text(s["instanceTerminationAction"])],
  ]);
}

// findInList returns the instance named name in zone from the output of
// `gcloud compute instances list`, so the page can paint before describe
// returns.
export function findInList(output: unknown, zone: string, name: string): Row | undefined {
  return records(output).find((r) => r["name"] === name && lastSegment(r["zone"]) === zone);
}
