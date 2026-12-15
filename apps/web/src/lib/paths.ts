/*
 * Page addresses. Orders go by their number, which people quote; printers by their ID written short with
 * a type prefix ("prt_" and 22 base-62 characters), so a link says what it points at. The ID never
 * changes through renames or rebinding and is never reused. The API still takes the plain ID.
 */

const DIGITS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
const LENGTH = 22;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PRINTER = /^prt_([0-9A-Za-z]{22})$/;

function shorten(uuid: string): string {
  let n = BigInt(`0x${uuid.replace(/-/g, "")}`);
  let out = "";
  while (n > 0n) {
    out = DIGITS[Number(n % 62n)] + out;
    n /= 62n;
  }
  return out.padStart(LENGTH, "0");
}

function expand(short: string): string | null {
  let n = 0n;
  for (const c of short) n = n * 62n + BigInt(DIGITS.indexOf(c));
  if (n >= 1n << 128n) return null;
  const hex = n.toString(16).padStart(32, "0");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export const printerPath = (id: string) => `/console/printers/prt_${UUID.test(id) ? shorten(id) : id}`;

/** The printer ID in a page address, or null when it is not one. */
export function printerIdFrom(param: string): string | null {
  const m = PRINTER.exec(param);
  return m ? expand(m[1]) : null;
}

export const orderPath = (number: number, console = true) => `${console ? "/console" : ""}/orders/${number}`;

/** The order number in a page address, or null when it is not one. */
export function orderNumberFrom(param: string): number | null {
  return /^[1-9]\d{0,15}$/.test(param) ? Number(param) : null;
}
