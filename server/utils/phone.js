export function canonicalPhone(input) {
  const digits = String(input || "").replace(/\D/g, "");
  if (digits.startsWith("0092")) return `+92${digits.slice(4)}`;
  if (digits.startsWith("92")) return `+${digits}`;
  if (digits.startsWith("0") && digits.length === 11) return `+92${digits.slice(1)}`;
  if (digits.length === 10 && digits.startsWith("3")) return `+92${digits}`;
  if (digits.length >= 10 && digits.length <= 15) return `+${digits}`;
  return "";
}
