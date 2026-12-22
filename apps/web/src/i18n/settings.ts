import { makeNsHook } from "./ns";
import type { SettingsMessages } from "./settings.zh-CN";

export type { SettingsMessages };
export const useSettingsT = makeNsHook<SettingsMessages>("settings");
