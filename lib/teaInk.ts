import type { Stroke } from "@/components/Ink";
import { TEAS } from "@/content/ink/teas";

/**
 * Each tea's own character: the first of its region's name (宇治 Uji, 西尾 Nishio,
 * 鹿児島 Kagoshima), or what is done to the leaf (焙 roasted, hojicha; 紅 red,
 * the Japanese name for black tea).
 */
const BY_NAME: Record<string, Stroke[]> = { Uji: TEAS.宇, Nishio: TEAS.西, Kagoshima: TEAS.鹿, Hojicha: TEAS.焙, "Black Tea": TEAS.紅 };

export const teaInk = (name: string): Stroke[] => BY_NAME[name] ?? TEAS.宇;
