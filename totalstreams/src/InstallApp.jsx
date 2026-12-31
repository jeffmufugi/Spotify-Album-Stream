import { useId } from "react";
import { hasAccounts, useAccount } from "./account";
import Bubble from "./Bubble";
import { askToInstall, useInstallWay } from "./install";
import "./InstallApp.css";

const STEPS = {
  apple: ["Tap Share. It may be under the ⋯ button.", "Choose Add to Home Screen.", "Tap Add."],
  android: ["Open your browser's menu.", "Choose Install or Add to Home screen."],
  mac: ["Open the File menu.", "Choose Add to Dock."],
  "in-app": ["Open this page in your phone's own browser, from this app's menu.", "Tap the same button there."],
};

// Adds the site to the visitor's home screen, or shows how. It's gone once they're in the added app.
export default function InstallApp() {
  const way = useInstallWay();
  const user = useAccount();
  const id = `install${useId().replaceAll(":", "")}`;
  if (!way) return null;
  if (way === "prompt") return <button type="button" className="in-open" onClick={askToInstall}><span className="line">Install Euphonia</span></button>;

  const isMac = way === "mac";
  return (
    <Bubble
      id={id}
      titleId={`${id}-title`}
      button={{ className: "in-open", children: <span className="line">{isMac ? "Add Euphonia to your Dock" : "Add Euphonia to your home screen"}</span> }}
    >
      <h3 id={`${id}-title`}>{isMac ? "Keep Euphonia in your Dock" : "Keep Euphonia on your home screen"}</h3>
      <ol className="in-steps">
        {STEPS[way].map((step) => <li key={step}>{step}</li>)}
      </ol>
      {/* Apple keeps an added app's storage apart from the browser's. */}
      {(way === "apple" || isMac) && hasAccounts && (
        <p>{user ? "Sign in again when you open it, and your page will be there." : "It starts with an empty page. To bring yours along, sign in on the You page here first, then in the app."}</p>
      )}
    </Bubble>
  );
}
