const oneDecimal = new Intl.NumberFormat("sk-SK", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** Score with one decimal and a Slovak comma: 87,5 */
export function formatScore(value: number): string {
  return oneDecimal.format(value);
}

/** Slovak number with the right word form: 1 tím, 3 tímy, 5 tímov (0 too). */
export function counted(n: number, one: string, few: string, many: string): string {
  return `${n} ${wordFor(n, one, few, many)}`;
}
const wordFor = (n: number, one: string, few: string, many: string) => (n === 1 ? one : n >= 2 && n <= 4 ? few : many);

/** Next to a number shown on its own: 1 deň, 3 dni, 5 dní. */
export const dayWord = (n: number) => wordFor(n, "deň", "dni", "dní");
