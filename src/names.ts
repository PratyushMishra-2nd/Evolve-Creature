// Families keep a surname for life. 20 starts and 20 ends give each of the 400 first families its own.
const START = ["Wob", "Snor", "Plu", "Mog", "Fidd", "Bun", "Quib", "Tood", "Grum", "Nib", "Squid", "Dob", "Hob", "Pumm", "Jell", "Wig", "Zib", "Crum", "Loll", "Sprock"], END = ["ble", "kin", "ster", "dle", "wick", "bert", "gles", "sworth", "nut", "ler", "by", "ton", "let", "wump", "fish", "berry", "shanks", "pot", "bottom", "worthy"];
const FIRST = ["Dot", "Gus", "Mabel", "Otto", "Pip", "Bea", "Hugo", "Olive", "Ziggy", "Fern", "Barnaby", "Mo", "Tilly", "Rufus", "Wanda", "Ned", "Juno", "Clem", "Pearl", "Arlo", "Dolly", "Finn", "Greta", "Ike", "Lulu", "Milo", "Nell", "Percy", "Queenie", "Stan", "Una", "Vern"];
export const surname = (family: number) => { const n = family * 151 % 400; return START[Math.floor(n / 20)]! + END[n % 20]!; };
export const name = (g: { family: number; mark: number }) => `${FIRST[(g.mark >> 2) % FIRST.length]} ${surname(g.family % 400)}`;
/** A whole family: "the Wobbles", "the Zibshanks". */
export const clan = (family: number) => { const n = surname(family % 400); return /(s|sh)$/.test(n) ? n : n.endsWith("y") ? `${n.slice(0, -1)}ies` : `${n}s`; };
