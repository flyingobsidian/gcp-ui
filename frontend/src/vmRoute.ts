// The VM details page is addressed by the URL query
//
//   ?vm=<project>/<zone>/<name>
//
// Every part is validated, so a crafted link can never put anything but a
// well-formed project, zone and instance name into a gcloud command.

import { lastSegment } from "./consoleLinks.ts";
import { isValidLocation } from "./services.ts";
import { isValidProject } from "./viewState.ts";

export interface VmTarget {
  project: string;
  zone: string;
  name: string;
}

// Compute Engine instance names: RFC 1035 labels of at most 63 characters.
const VM_NAME = /^[a-z]([-a-z0-9]{0,61}[a-z0-9])?$/;

export function isValidVmTarget(t: VmTarget): boolean {
  return isValidProject(t.project) && isValidLocation(t.zone) && VM_NAME.test(t.name);
}

// readVmTarget returns the VM named by a URL query string, or undefined when
// there is none or it is malformed.
export function readVmTarget(search: string): VmTarget | undefined {
  const raw = new URLSearchParams(search).get("vm");
  if (!raw) return undefined;
  const parts = raw.split("/");
  if (parts.length !== 3) return undefined;
  const [project, zone, name] = parts as [string, string, string];
  const t = { project, zone, name };
  return isValidVmTarget(t) ? t : undefined;
}

// vmPageUrl is the in-app URL of a VM's details page. Every character of a
// valid target is legal unescaped in a query.
export function vmPageUrl(t: VmTarget): string | undefined {
  return isValidVmTarget(t) ? `/?vm=${t.project}/${t.zone}/${t.name}` : undefined;
}

// vmTargetOf builds a target from a row of `gcloud compute instances list`.
export function vmTargetOf(row: Record<string, unknown>, project: string): VmTarget {
  return { project, zone: lastSegment(row["zone"]), name: typeof row["name"] === "string" ? row["name"] : "" };
}

export function describeArgs(t: VmTarget): string[] {
  return ["compute", "instances", "describe", t.name, `--zone=${t.zone}`];
}
