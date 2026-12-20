import type { CellLinker } from "../cellLinks.ts";
import { flatColumns, isRecord, shallowColumns } from "../flatten.ts";
import { defaultsFor } from "../tableDefaults.ts";
import type { TablePrefs } from "../tablePrefs.ts";
import { DataTable } from "./DataTable.tsx";

interface Props {
  value: unknown;
  prefs: TablePrefs;
  table: string;
  project: string;
  linkFor?: CellLinker;
  multiPane?: boolean;
}

// JsonView renders an array of objects as an interactive table, with nested
// fields as dot-path columns (e.g. metadata.name), and anything else as
// pretty-printed JSON.
export function JsonView({ value, prefs, table, project, linkFor, multiPane }: Props) {
  if (Array.isArray(value) && value.length > 0 && value.every(isRecord)) {
    // Keyed by table: the filter survives a project switch but resets when
    // a different kind of table is shown.
    return <DataTable key={table} rows={value} columns={flatColumns(value)} prefs={prefs} table={table}
      project={project} defaults={defaultsFor(table)} fallbackColumns={shallowColumns(value)} linkFor={linkFor} multiPane={multiPane} />;
  }
  return <pre>{typeof value === "string" ? value : JSON.stringify(value, null, 2)}</pre>;
}
