import { test } from "node:test";
import assert from "node:assert/strict";
import { at, flatColumns, flattenRow, shallowColumns } from "./flatten.ts";

const service = {
  apiVersion: "serving.knative.dev/v1",
  kind: "Service",
  metadata: { name: "api", labels: { "cloud.googleapis.com/location": "europe-west1" }, annotations: {} },
  spec: { traffic: [{ latestRevision: true, percent: 100 }] },
  status: { url: "https://api.run.app", conditions: [] },
};

test("flattenRow uses dot paths and keeps arrays as JSON", () => {
  assert.deepEqual(flattenRow(service), {
    apiVersion: "serving.knative.dev/v1",
    kind: "Service",
    "metadata.name": "api",
    "metadata.labels.cloud.googleapis.com/location": "europe-west1",
    "spec.traffic": '[{"latestRevision":true,"percent":100}]',
    "status.url": "https://api.run.app",
    "status.conditions": "",
  });
  assert.deepEqual(flattenRow({ name: "vm", cpus: 2, deleted: null }), { name: "vm", cpus: 2, deleted: null });
});

test("flatColumns unions the columns of every row in data order", () => {
  assert.deepEqual(flatColumns([{ a: 1, b: { c: 2 } }, { a: 1, d: [1], b: { e: 3 } }]), ["a", "b.c", "d", "b.e"]);
});

test("shallowColumns prefers top-level scalars", () => {
  assert.deepEqual(shallowColumns([{ name: "vm", zone: "z", status: "RUNNING", disks: [], scheduling: { preemptible: false } }]),
    ["name", "zone", "status"]);
});

test("shallowColumns goes deeper when there are too few top-level scalars", () => {
  assert.deepEqual(shallowColumns([service]), ["apiVersion", "kind", "metadata.name", "status.url"]);
  assert.deepEqual(shallowColumns([{ a: { b: { c: 1 } } }]), ["a.b.c"]);
  assert.deepEqual(shallowColumns([]), []);
});

test("at follows a path through objects", () => {
  assert.equal(at(service, "metadata", "labels", "cloud.googleapis.com/location"), "europe-west1");
  assert.equal(at(service, "metadata", "missing", "x"), undefined);
  assert.equal(at(service, "spec", "traffic", "0"), undefined);
  assert.equal(at("text", "length"), undefined);
});
