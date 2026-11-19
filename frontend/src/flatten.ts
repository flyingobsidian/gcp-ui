// Flattening of nested gcloud JSON rows into dot-path table columns, so that
// e.g. a Cloud Run service's metadata.name and status.url can be shown,
// sorted and filtered like any top-level field.

type Row = Record<string, unknown>;

export const isRecord = (v: unknown): v is Row => typeof v === "object" && v !== null && !Array.isArray(v);

// at returns the value at path inside v, or undefined.
export function at(v: unknown, ...path: string[]): unknown {
  return path.reduce<unknown>((o, k) => (isRecord(o) ? o[k] : undefined), v);
}

const isScalar = (v: unknown) => v === null || ["string", "number", "boolean"].includes(typeof v);

// leaves calls visit for every non-object value under v, with its dot path
// and its depth (1 for top-level fields). Empty objects have no leaves.
function leaves(v: Row, visit: (path: string, value: unknown, depth: number) => void, prefix = "", depth = 1) {
  for (const [k, c] of Object.entries(v)) {
    const path = prefix ? `${prefix}.${k}` : k;
    if (isRecord(c)) leaves(c, visit, path, depth + 1);
    else visit(path, c, depth);
  }
}

// flattenRow turns nested objects into dot-path keys
// ({metadata: {name: "x"}} → {"metadata.name": "x"}). Arrays are kept whole,
// as compact JSON text; empty arrays become "" so they sort as empty.
export function flattenRow(row: Row): Row {
  const out: Row = {};
  leaves(row, (path, v) => {
    out[path] = Array.isArray(v) ? (v.length ? JSON.stringify(v) : "") : v;
  });
  return out;
}

// flatColumns lists the dot-path columns found in rows, in data order.
export function flatColumns(rows: readonly Row[]): string[] {
  const cols = new Set<string>();
  for (const row of rows) leaves(row, (path) => cols.add(path));
  return [...cols];
}

// MIN_SHOWN is how many columns shallowColumns aims to show.
const MIN_SHOWN = 3;

// shallowColumns picks the columns to show for a table with no configured
// defaults: the top-level scalar fields, and deeper scalar fields only while
// there are fewer than MIN_SHOWN of those. A Cloud Run service, whose only
// top-level scalars are apiVersion and kind, thus also shows metadata.name,
// status.url and the like, but not every label and annotation.
export function shallowColumns(rows: readonly Row[]): string[] {
  const byDepth: string[][] = [];
  for (const row of rows) {
    leaves(row, (path, v, depth) => {
      if (!isScalar(v)) return;
      const at = (byDepth[depth] ??= []);
      if (!at.includes(path)) at.push(path);
    });
  }
  const out: string[] = [];
  for (const cols of byDepth) {
    if (out.length >= MIN_SHOWN) break;
    if (cols) out.push(...cols);
  }
  return out;
}
