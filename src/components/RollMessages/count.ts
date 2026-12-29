export const num = (n: number) => n.toLocaleString("en-US");
export const count = (n: number, one: string, many: string) => `${num(n)} ${n === 1 ? one : many}`;
