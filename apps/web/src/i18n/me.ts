import type { MeMessages } from "./me.zh-CN";
import { makeNsHook } from "./ns";

export type { MeMessages };
export const useMeT = makeNsHook<MeMessages>("me");
