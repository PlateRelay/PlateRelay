import { type BambuCompat, compatMessage } from "@platerelay/shared";
import type { components } from "@platerelay/shared/api";
import data from "@platerelay/shared/data/bambu-compat.json";
import type { useTranslation } from "react-i18next";

/** Bambu Studio's filament blacklist, preset compatibility and nozzle hardness, generated from a Studio install. */
export const BAMBU_COMPAT = data as BambuCompat;

type Check = components["schemas"]["MappingCheck"];
type Nozzle = components["schemas"]["Nozzle"];
type TFn = ReturnType<typeof useTranslation>["t"];

/** A blacklist or hardness check's message in the current language, null for other checks. */
export function compatText(check: Check, nozzles: Pick<Nozzle, "extruder" | "side">[], t: TFn, lang: string): string | null {
  if (check.rule !== "BLACKLIST" && check.rule !== "HARDNESS") return null;
  const side = (extruder: number) => nozzles.find((n) => n.extruder === extruder)?.side ?? null;
  return compatMessage(BAMBU_COMPAT, check.params, lang.startsWith("zh") ? "zh-CN" : "en", (key, value) => {
    if (key === "material") return t(`dispatch.nozzleMaterial.${value as NonNullable<Nozzle["material"]>}`);
    if (key === "nozzle" && typeof value === "string") return t("dispatch.hotendName", { label: value });
    const s = side(Number(value));
    if (key === "extruder") return s === "LEFT" ? t("dispatch.side.left") : s === "RIGHT" ? t("dispatch.side.right") : String(value);
    return s === "LEFT" ? t("dispatch.left") : s === "RIGHT" ? t("dispatch.right") : t("dispatch.nozzleN", { n: Number(value) });
  });
}
