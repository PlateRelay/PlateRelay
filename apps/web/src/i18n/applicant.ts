import type { ApplicantMessages } from "./applicant.zh-CN";
import { makeNsHook } from "./ns";

export type { ApplicantMessages };
export const useApplicantT = makeNsHook<ApplicantMessages>("applicant");
