import { makeNsHook } from "./ns";
import type { BaseMessages } from "./base.zh-CN";

export type { BaseMessages };
export const useBaseT = makeNsHook<BaseMessages>("base");
