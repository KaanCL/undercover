import { createContext, useContext } from "react";
import { type Language, LANGUAGES } from "./strings";

const STORAGE_KEY = "language";

/** Returns the language's text, and how it writes money, dates and values. */
function translation(language: Language) {
  const { locale, strings } = LANGUAGES[language];
  const dollars = new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "USD",
  });
  const day = new Intl.DateTimeFormat(locale, { dateStyle: "medium" });
  const clock = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "medium",
  });

  return {
    language,
    t: strings,
    money: (amount: number) => dollars.format(amount),
    date: (iso: string) => day.format(new Date(`${iso}T00:00:00`)),
    time: (iso: string) => clock.format(new Date(iso)),
    /** Translates a value such as trip_delay, or turns it into Trip delay. */
    label: (value: string) => {
      const words = value.replaceAll("_", " ");
      return (
        strings.values[value] ?? words.charAt(0).toUpperCase() + words.slice(1)
      );
    },
  };
}

export const TRANSLATIONS = {
  en: translation("en"),
  tr: translation("tr"),
};

export const LanguageContext = createContext<ReturnType<typeof translation>>(
  TRANSLATIONS.en,
);
export const useLanguage = () => useContext(LanguageContext);

/** Returns the language chosen last time, or English. */
export const savedLanguage = (): Language =>
  localStorage.getItem(STORAGE_KEY) === "tr" ? "tr" : "en";

export function saveLanguage(language: Language) {
  localStorage.setItem(STORAGE_KEY, language);
}
