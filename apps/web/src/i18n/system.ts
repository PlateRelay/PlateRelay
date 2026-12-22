import { makeNsHook } from "./ns";
import type { SystemMessages } from "./system.zh-CN";

export type { SystemMessages };
export const useSystemT = makeNsHook<SystemMessages>("system");
