// Links from list table cells: to a gcp-ui page where gcp-ui has one (VMs),
// otherwise to the Google Cloud console (see consoleLinks.ts).

import { linkerFor as consoleLinkerFor } from "./consoleLinks.ts";
import { vmPageUrl, vmTargetOf } from "./vmRoute.ts";

type Row = Record<string, unknown>;

export interface CellLink {
  href: string;
  // inApp is true for gcp-ui's own pages and false for the console.
  inApp: boolean;
}

export type CellLinker = (row: Row, column: string) => CellLink | undefined;

interface AppLinkSpec {
  columns: readonly string[];
  url: (row: Row, project: string) => string | undefined;
}

export const APP_LINKS: Readonly<Record<string, AppLinkSpec>> = {
  vms: { columns: ["name"], url: (r, p) => vmPageUrl(vmTargetOf(r, p)) },
};

// cellLinkerFor returns a function giving the link for a table cell, or
// undefined when the service has no links. A gcp-ui page wins over the
// console for the same column.
export function cellLinkerFor(serviceId: string | undefined, project: string): CellLinker | undefined {
  const app = serviceId ? APP_LINKS[serviceId] : undefined;
  const toConsole = consoleLinkerFor(serviceId, project);
  if ((!app && !toConsole) || !project) return undefined;
  return (row, column) => {
    const own = app?.columns.includes(column) ? app.url(row, project) : undefined;
    if (own) return { href: own, inApp: true };
    const ext = toConsole?.(row, column);
    return ext ? { href: ext, inApp: false } : undefined;
  };
}

// linkTarget is the anchor target for a link: the console always opens in a
// new tab. gcp-ui pages replace a single-pane view, but open in a new tab when
// the window is split, so the layout is kept. Ctrl/Cmd-click still forces a
// new tab.
export function linkTarget(link: CellLink, multiPane: boolean): "_blank" | undefined {
  return !link.inApp || multiPane ? "_blank" : undefined;
}
