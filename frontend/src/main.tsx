import { render } from "preact";
import { meta } from "./api.ts";
import { App } from "./App.tsx";
import { adoptFragmentToken } from "./auth.ts";
import { AuthGate } from "./components/AuthGate.tsx";
import { VmPage } from "./components/VmPage.tsx";
import { readVmTarget } from "./vmRoute.ts";
import "./styles.css";

const cookieName = meta("gcpui-cookie");
adoptFragmentToken(cookieName);

// Opening the printed URL in a tab that already shows gcp-ui only changes the
// fragment, which does not reload the page: adopt the token and start over.
window.addEventListener("hashchange", () => {
  if (!location.hash) return;
  adoptFragmentToken(cookieName);
  location.reload();
});

// ?vm=project/zone/name shows one VM's details instead of the panes.
const vm = readVmTarget(location.search);
render(<AuthGate>{vm ? <VmPage target={vm} /> : <App />}</AuthGate>, document.getElementById("app")!);
