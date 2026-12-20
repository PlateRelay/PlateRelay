import { makeNsHook } from "./ns";
import type { OpsMessages } from "./ops.zh-CN";

export type { OpsMessages };
export const useOpsT = makeNsHook<OpsMessages>("ops");
