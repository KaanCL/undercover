import { useSyncExternalStore } from "react";
import { ClaimPage } from "./ClaimPage";
import { Instructions } from "./Instructions";
import { Queue } from "./Queue";

function subscribe(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  return () => {
    window.removeEventListener("hashchange", onChange);
  };
}

function Page({ route }: Readonly<{ route: string }>) {
  const claimId = /^#\/claims\/([\w-]+)$/.exec(route)?.[1];
  if (claimId) return <ClaimPage key={claimId} claimId={claimId} />;
  return route === "#/instructions" ? <Instructions /> : <Queue />;
}

export function App() {
  const route = useSyncExternalStore(subscribe, () => window.location.hash);
  return (
    <>
      <nav>
        <a className="brand" href="#/">
          UnderCover
        </a>
        <a href="#/">Queue</a>
        <a href="#/instructions">Agent instructions</a>
      </nav>
      <main>
        <Page route={route} />
      </main>
    </>
  );
}
