import { makeNsHook } from "./ns";
import type { AdminMessages } from "./admin.zh-CN";

export type { AdminMessages };
export const useAdminT = makeNsHook<AdminMessages>("admin");
