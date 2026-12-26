import { useEffect, useState, useSyncExternalStore } from "react";
import { ClaimPage } from "./ClaimPage";
import { Instructions } from "./Instructions";
import {
  LanguageContext,
  savedLanguage,
  saveLanguage,
  TRANSLATIONS,
} from "./language";
import { Queue } from "./Queue";
import { type Language, LANGUAGES } from "./strings";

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
  const [language, setLanguage] = useState(savedLanguage);
  const translation = TRANSLATIONS[language];
  const { t } = translation;

  useEffect(() => {
    document.documentElement.lang = language;
    saveLanguage(language);
  }, [language]);

  return (
    <LanguageContext value={translation}>
      <nav>
        <a className="brand" href="#/">
          UnderCover
        </a>
        <a href="#/">{t.queue}</a>
        <a href="#/instructions">{t.instructions}</a>
        <select
          className="language"
          aria-label={t.language}
          value={language}
          onChange={(event) => {
            setLanguage(event.target.value as Language);
          }}
        >
          {Object.entries(LANGUAGES).map(([code, { name }]) => (
            <option key={code} value={code} lang={code}>
              {name}
            </option>
          ))}
        </select>
      </nav>
      <main>
        <Page route={route} />
      </main>
    </LanguageContext>
  );
}
