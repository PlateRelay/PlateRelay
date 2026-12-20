import { useTranslation } from "react-i18next";

/*
 * Namespaces beyond the main one keep i18next's typed keys small enough to check: each one's keys
 * are checked against that namespace alone.
 */
type Paths<T> = { [K in keyof T & string]: T[K] extends string ? K : `${K}.${Paths<T[K]>}` }[keyof T & string];
export type NsT<M> = (key: Paths<M>, options?: Record<string, unknown>) => string;

export function makeNsHook<M>(ns: string) {
  return function useNsT(): { t: NsT<M>; lang: string } {
    const { t, i18n } = useTranslation();
    const plain = t as unknown as (key: string, options?: Record<string, unknown>) => string;
    return { t: (key, options) => plain(key, { ns, ...options }), lang: i18n.language };
  };
}
