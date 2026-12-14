import { useTranslation } from "react-i18next";
import type { OrderMessages } from "./order.zh-CN";

/*
 * The order pages' texts. They are left out of i18next's typed keys, which would grow too large to
 * check; keys here are checked against the order namespace alone.
 */

type Paths<T> = { [K in keyof T & string]: T[K] extends string ? K : `${K}.${Paths<T[K]>}` }[keyof T & string];
export type OrderKey = Paths<OrderMessages>;
export type OrderT = (key: OrderKey, options?: Record<string, unknown>) => string;

export function useOrderT(): { t: OrderT; lang: string } {
  const { t, i18n } = useTranslation();
  const plain = t as unknown as (key: string, options?: Record<string, unknown>) => string;
  return { t: (key, options) => plain(key, { ns: "order", ...options }), lang: i18n.language };
}
