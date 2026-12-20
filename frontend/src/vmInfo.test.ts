import { test } from "node:test";
import assert from "node:assert/strict";
import { disks, findInList, labels, metadataItems, networkInterfaces, networkTags, scheduling, serviceAccounts, summary } from "./vmInfo.ts";

const API = "https://www.googleapis.com/compute/v1/projects/my-proj";

const VM = {
  name: "web-abcd",
  id: "1234567890",
  status: "RUNNING",
  zone: `${API}/zones/europe-west2-a`,
  machineType: `${API}/zones/europe-west2-a/machineTypes/e2-medium`,
  cpuPlatform: "Intel Broadwell",
  creationTimestamp: "2026-01-02T03:04:05.000-08:00",
  deletionProtection: false,
  labels: { env: "prod", team: "web" },
  tags: { items: ["http-server", "ssh"] },
  metadata: { items: [
    { key: "created-by", value: "projects/123/zones/europe-west2-a/instanceGroupManagers/web" },
    { key: "instance-template", value: "projects/123/global/instanceTemplates/web-v2" },
    { key: "startup-script", value: "#!/bin/sh\necho hi" },
  ] },
  networkInterfaces: [{
    name: "nic0",
    network: `${API}/global/networks/default`,
    subnetwork: `${API}/regions/europe-west2/subnetworks/default`,
    networkIP: "10.0.0.2",
    accessConfigs: [{ natIP: "34.1.2.3" }, { name: "no ip" }],
    stackType: "IPV4_ONLY",
  }],
  disks: [
    { deviceName: "persistent-disk-0", source: `${API}/zones/europe-west2-a/disks/web-abcd`, boot: true, mode: "READ_WRITE", type: "PERSISTENT", diskSizeGb: "10", autoDelete: true },
    { deviceName: "data", source: `${API}/zones/europe-west2-a/disks/data`, mode: "READ_ONLY", autoDelete: false },
  ],
  serviceAccounts: [{ email: "sa@my-proj.iam.gserviceaccount.com", scopes: ["https://www.googleapis.com/auth/cloud-platform", "https://www.googleapis.com/auth/logging.write"] }],
  scheduling: { provisioningModel: "STANDARD", preemptible: false, onHostMaintenance: "MIGRATE", automaticRestart: true },
};

test("summary shortens resource URLs and skips missing fields", () => {
  assert.deepEqual(summary(VM), [
    ["status", "RUNNING"],
    ["zone", "europe-west2-a"],
    ["machine type", "e2-medium"],
    ["CPU platform", "Intel Broadwell"],
    ["created", "2026-01-02T03:04:05.000-08:00"],
    ["id", "1234567890"],
    ["deletion protection", "false"],
    ["MIG", "web"],
    ["instance template", "web-v2"],
  ]);
  assert.deepEqual(summary({}), []);
});

test("labels, tags and metadata", () => {
  assert.deepEqual(labels(VM), [["env", "prod"], ["team", "web"]]);
  assert.deepEqual(networkTags(VM), ["http-server", "ssh"]);
  assert.deepEqual(metadataItems(VM).map(([k]) => k), ["created-by", "instance-template", "startup-script"]);
  assert.deepEqual([labels({}), networkTags({}), metadataItems({ metadata: { items: "x" } })], [[], [], []]);
});

test("network interfaces list every external IP", () => {
  assert.deepEqual(networkInterfaces(VM).rows, [["nic0", "default", "default", "10.0.0.2", "34.1.2.3", "IPV4_ONLY"]]);
  assert.deepEqual(networkInterfaces({ networkInterfaces: "bad" }).rows, []);
});

test("disks", () => {
  assert.deepEqual(disks(VM).rows, [
    ["persistent-disk-0", "web-abcd", "yes", "READ_WRITE", "PERSISTENT", "10", "yes"],
    ["data", "data", "", "READ_ONLY", "", "", "no"],
  ]);
});

test("service accounts and scheduling", () => {
  assert.deepEqual(serviceAccounts(VM), [["sa@my-proj.iam.gserviceaccount.com", "cloud-platform, logging.write"]]);
  assert.deepEqual(scheduling(VM), [
    ["provisioning model", "STANDARD"],
    ["preemptible", "false"],
    ["on host maintenance", "MIGRATE"],
    ["automatic restart", "true"],
  ]);
});

test("findInList matches name and zone", () => {
  const list = [{ name: "web-abcd", zone: `${API}/zones/europe-west2-b` }, VM];
  assert.equal(findInList(list, "europe-west2-a", "web-abcd"), VM);
  assert.equal(findInList(list, "europe-west2-c", "web-abcd"), undefined);
  assert.equal(findInList({ not: "a list" }, "europe-west2-a", "web-abcd"), undefined);
});
