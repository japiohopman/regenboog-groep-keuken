export type CustomIconName =
  | "agenda"
  | "bread"
  | "citrus-fruit"
  | "fish"
  | "fruit"
  | "herbs"
  | "steak"
  | "zuivel";

export const SHOPPING_CATEGORY_SUGGESTIONS = [
  "Brood & bakkerij", "Citrusfruit", "Vis", "Fruit", "Kruiden", "Vlees", "Zuivel",
  "Groente", "Aardappelen", "Rijst, pasta & granen", "Peulvruchten", "Eieren",
  "Olie & vetten", "Conserven", "Diepvries", "Noten & zaden", "Dranken", "Overig",
] as const;

function normalizeCategory(value: string): string {
  return value.trim().toLocaleLowerCase("nl-NL").normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/&/g, " en ").replace(/[^a-z0-9]+/g, " ").trim().replace(/\s+/g, " ");
}

type ShoppingCategoryIconName = Exclude<CustomIconName, "agenda">;

const CATEGORY_ALIASES: Record<ShoppingCategoryIconName, string[]> = {
  bread: ["brood", "broden", "brood en bakkerij", "bakkerij", "broodproducten", "bakery"],
  "citrus-fruit": ["citrus", "citrusfruit", "citrus fruit"],
  fish: ["vis", "visproducten", "vis en zeevruchten", "zeevis", "zeevruchten", "schaal en schelpdieren", "seafood", "fish"],
  fruit: ["fruit", "vers fruit", "fresh fruit"],
  herbs: ["kruiden", "verse kruiden", "gedroogde kruiden", "kruiden en specerijen", "specerijen", "herbs"],
  steak: ["vlees", "vlees en gevogelte", "vleeswaren", "rundvlees", "varkensvlees", "gevogelte", "kip", "gehakt", "steak", "meat"],
  zuivel: ["zuivel", "zuivelproducten", "melk en zuivel", "melkproducten", "melk", "kaas", "yoghurt", "room", "boter", "dairy"],
};

const NORMALIZED_CATEGORY_ICONS = new Map<string, ShoppingCategoryIconName>();
(Object.keys(CATEGORY_ALIASES) as ShoppingCategoryIconName[]).forEach((icon) => {
  CATEGORY_ALIASES[icon].forEach((alias) => NORMALIZED_CATEGORY_ICONS.set(normalizeCategory(alias), icon));
});

export function getShoppingCategoryIcon(category: string): ShoppingCategoryIconName | null {
  return NORMALIZED_CATEGORY_ICONS.get(normalizeCategory(category)) ?? null;
}
