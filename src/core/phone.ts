/** Nepal mobile number as 10 digits (98XXXXXXXX), or null if it doesn't look like one. */
export function nepalMobile(phone: string): string | null {
  let d = phone.replace(/[०-९]/g, (x) => String('०१२३४५६७८९'.indexOf(x))).replace(/\D/g, '');
  if (d.startsWith('977') && d.length === 13) d = d.slice(3);
  if (d.startsWith('0') && d.length === 11) d = d.slice(1);
  return /^9[678]\d{8}$/.test(d) ? d : null;
}
