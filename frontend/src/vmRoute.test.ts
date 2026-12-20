import { test } from "node:test";
import assert from "node:assert/strict";
import { describeArgs, readVmTarget, vmPageUrl, vmTargetOf } from "./vmRoute.ts";

const T = { project: "my-proj", zone: "europe-west2-a", name: "vm-1" };

test("readVmTarget parses ?vm=project/zone/name", () => {
  assert.deepEqual(readVmTarget("?vm=my-proj/europe-west2-a/vm-1"), T);
  assert.deepEqual(readVmTarget("?layout=x/vms&vm=example.com:my-proj/us-east1-b/a"),
    { project: "example.com:my-proj", zone: "us-east1-b", name: "a" });
});

test("readVmTarget rejects missing or malformed targets", () => {
  for (const q of [
    "", "?layout=my-proj/vms", "?vm=", "?vm=my-proj/europe-west2-a", "?vm=my-proj/europe-west2-a/vm-1/x",
    "?vm=Bad/europe-west2-a/vm-1", "?vm=my-proj/europe west2/vm-1", "?vm=my-proj/europe-west2-a/-vm",
    "?vm=my-proj/europe-west2-a/vm-", "?vm=my-proj/europe-west2-a/VM", "?vm=my-proj/europe-west2-a/vm;rm",
    `?vm=my-proj/europe-west2-a/${"a".repeat(64)}`,
  ]) {
    assert.equal(readVmTarget(q), undefined, q);
  }
});

test("vmPageUrl round-trips through readVmTarget", () => {
  const url = vmPageUrl(T)!;
  assert.equal(url, "/?vm=my-proj/europe-west2-a/vm-1");
  assert.deepEqual(readVmTarget(url.slice(1)), T);
  assert.equal(vmPageUrl({ ...T, name: "" }), undefined);
});

test("vmTargetOf reads a list row", () => {
  const row = { name: "vm-1", zone: "https://www.googleapis.com/compute/v1/projects/my-proj/zones/europe-west2-a" };
  assert.deepEqual(vmTargetOf(row, "my-proj"), T);
  assert.deepEqual(vmTargetOf({ name: 3 }, "p"), { project: "p", zone: "", name: "" });
});

test("describeArgs", () => {
  assert.deepEqual(describeArgs(T), ["compute", "instances", "describe", "vm-1", "--zone=europe-west2-a"]);
});
