import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import { applicantEn } from "./applicant.en";
import { applicantZhCN } from "./applicant.zh-CN";
import { baseEn } from "./base.en";
import { meEn } from "./me.en";
import { meZhCN } from "./me.zh-CN";
import { adminEn } from "./admin.en";
import { adminZhCN } from "./admin.zh-CN";
import { opsEn } from "./ops.en";
import { settingsEn } from "./settings.en";
import { settingsZhCN } from "./settings.zh-CN";
import { systemEn } from "./system.en";
import { systemZhCN } from "./system.zh-CN";
import { opsZhCN } from "./ops.zh-CN";
import { baseZhCN } from "./base.zh-CN";
import { en } from "./en";
import { orderEn } from "./order.en";
import { orderZhCN } from "./order.zh-CN";
import { type Messages, zhCN } from "./zh-CN";

export type Locale = "zh-CN" | "en";

/* Until the account or the site settings say otherwise, follow the browser: Chinese unless it prefers English. */
function initialLocale(): Locale {
  return navigator.language.toLowerCase().startsWith("en") ? "en" : "zh-CN";
}

/* Keys are grouped by nesting (nav.overview, theme.dark); the order pages have a namespace of their own. */
void i18n.use(initReactI18next).init({
  resources: { "zh-CN": { translation: zhCN, order: orderZhCN, base: baseZhCN, applicant: applicantZhCN, me: meZhCN, ops: opsZhCN, admin: adminZhCN, system: systemZhCN, settings: settingsZhCN }, en: { translation: en, order: orderEn, base: baseEn, applicant: applicantEn, me: meEn, ops: opsEn, admin: adminEn, system: systemEn, settings: settingsEn } },
  lng: initialLocale(),
  fallbackLng: "zh-CN",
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
    resources: { translation: Messages };
  }
}

export default i18n;
