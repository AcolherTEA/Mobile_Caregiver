/** Utilitários de máscara para formulários (BR). */

export function onlyDigits(value: string, max?: number) {
  const digits = value.replace(/\D/g, "");
  return max != null ? digits.slice(0, max) : digits;
}

/** Digits → `DD/MM/AAAA`. */
export function maskDateBr(raw: string): string {
  const digits = onlyDigits(raw, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
}

/** `DD/MM/AAAA` → `AAAA-MM-DD`, ou null se inválida. */
export function dateBrToIso(masked: string): string | null {
  const trimmed = masked.trim();
  const isoAlready = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (isoAlready) {
    return isValidYmd(+isoAlready[1], +isoAlready[2], +isoAlready[3])
      ? trimmed
      : null;
  }
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(trimmed);
  if (!m) return null;
  const day = Number(m[1]);
  const month = Number(m[2]);
  const year = Number(m[3]);
  if (!isValidYmd(year, month, day)) return null;
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/** `AAAA-MM-DD` → `DD/MM/AAAA`. */
export function isoToDateBr(iso?: string | null): string {
  if (!iso) return "";
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso.trim());
  if (!m) return iso.includes("/") ? maskDateBr(iso) : "";
  return `${m[3]}/${m[2]}/${m[1]}`;
}

function isValidYmd(year: number, month: number, day: number) {
  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const dt = new Date(year, month - 1, day);
  return (
    dt.getFullYear() === year && dt.getMonth() === month - 1 && dt.getDate() === day
  );
}

/** Digits → `(XX) XXXXX-XXXX` ou `(XX) XXXX-XXXX`. */
export function maskPhoneBr(raw: string): string {
  const digits = onlyDigits(raw, 11);
  if (digits.length <= 2) return digits.length ? `(${digits}` : "";
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  if (digits.length <= 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
}

export function phoneBrToDigits(masked: string): string {
  return onlyDigits(masked, 11);
}
