// Central registry for fonts available in the rich text editor.
// Each entry maps a friendly label to a CSS font-family string.
// Categories are used for the picker UI.

export type FontEntry = {
  label: string;
  family: string;       // CSS font-family value
  category: "Sans" | "Serif" | "Mono" | "Display";
  weights: number[];    // available weights
  italic: boolean;
};

export const FONT_FAMILIES: FontEntry[] = [
  { label: "Inter",            family: "Inter, ui-sans-serif, system-ui, sans-serif",        category: "Sans",    weights: [300, 400, 500, 600, 700, 800], italic: false },
  { label: "Roboto",           family: "Roboto, ui-sans-serif, system-ui, sans-serif",       category: "Sans",    weights: [300, 400, 500, 700],            italic: true },
  { label: "Poppins",          family: "Poppins, ui-sans-serif, system-ui, sans-serif",      category: "Sans",    weights: [300, 400, 500, 600, 700],       italic: true },
  { label: "Montserrat",       family: "Montserrat, ui-sans-serif, system-ui, sans-serif",   category: "Sans",    weights: [300, 400, 500, 600, 700],       italic: true },
  { label: "Lora",             family: "Lora, ui-serif, Georgia, serif",                     category: "Serif",   weights: [400, 500, 600, 700],            italic: true },
  { label: "Merriweather",     family: "Merriweather, ui-serif, Georgia, serif",             category: "Serif",   weights: [300, 400, 700],                 italic: true },
  { label: "Playfair Display", family: "'Playfair Display', ui-serif, Georgia, serif",       category: "Display", weights: [400, 500, 600, 700],            italic: true },
  { label: "Source Code Pro",  family: "'Source Code Pro', ui-monospace, monospace",         category: "Mono",    weights: [400, 500, 700],                 italic: false },
];

export const DEFAULT_FONT = FONT_FAMILIES[0];

export function findFontByFamily(family?: string): FontEntry {
  if (!family) return DEFAULT_FONT;
  return FONT_FAMILIES.find((f) => f.family === family) || DEFAULT_FONT;
}
