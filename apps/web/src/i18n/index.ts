import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import { en } from "./en";
import { type Messages, zhCN } from "./zh-CN";

export type Locale = "zh-CN" | "en";

/* Until the account or the site settings say otherwise, follow the browser: Chinese unless it prefers English. */
function initialLocale(): Locale {
  return navigator.language.toLowerCase().startsWith("en") ? "en" : "zh-CN";
}

void i18n.use(initReactI18next).init({
  resources: { "zh-CN": zhCN, en },
  lng: initialLocale(),
  fallbackLng: "zh-CN",
  defaultNS: "common",
  ns: Object.keys(zhCN),
  interpolation: { escapeValue: false },
});

document.documentElement.lang = i18n.language;
i18n.on("languageChanged", (lng) => {
  document.documentElement.lang = lng;
});

export function setLocale(locale: Locale) {
  void i18n.changeLanguage(locale);
}

declare module "i18next" {
  interface CustomTypeOptions {
    defaultNS: "common";
    resources: Messages;
  }
}

export default i18n;
