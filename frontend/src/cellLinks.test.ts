import { test } from "node:test";
import assert from "node:assert/strict";
import { APP_LINKS, cellLinkerFor, linkTarget } from "./cellLinks.ts";
import { serviceById } from "./services.ts";

const P = "my-proj";
const VM = { name: "vm-1", zone: "https://www.googleapis.com/compute/v1/projects/my-proj/zones/europe-west2-a" };

test("every app link spec belongs to a catalogue service", () => {
  for (const id of Object.keys(APP_LINKS)) assert.ok(serviceById(id), id);
});

test("VM names link to the gcp-ui VM page", () => {
  const link = cellLinkerFor("vms", P)!;
  assert.deepEqual(link(VM, "name"), { href: "/?vm=my-proj/europe-west2-a/vm-1", inApp: true });
  assert.equal(link(VM, "zone"), undefined);
  assert.equal(link({ name: "vm-1" }, "name"), undefined);
  assert.equal(link({ ...VM, name: "Not;Valid" }, "name"), undefined);
});

test("other services link to the console", () => {
  const link = cellLinkerFor("buckets", P)!;
  assert.deepEqual(link({ name: "b" }, "name"), { href: "https://console.cloud.google.com/storage/browser/b?project=my-proj", inApp: false });
});

test("cellLinkerFor without links or project", () => {
  assert.equal(cellLinkerFor("enabled-apis", P), undefined);
  assert.equal(cellLinkerFor(undefined, P), undefined);
  assert.equal(cellLinkerFor("vms", ""), undefined);
});

test("linkTarget opens gcp-ui pages in place only for a single pane", () => {
  const app = { href: "/?vm=a", inApp: true };
  const ext = { href: "https://console.cloud.google.com/", inApp: false };
  assert.equal(linkTarget(app, false), undefined);
  assert.equal(linkTarget(app, true), "_blank");
  assert.equal(linkTarget(ext, false), "_blank");
  assert.equal(linkTarget(ext, true), "_blank");
});
