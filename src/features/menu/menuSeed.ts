import type { MenuItem } from "@/lib/types";

export const menuSeed: MenuItem[] = [
  {
    id: "smoky-burger",
    name: "The Smoky",
    description: "Flame-grilled beef, smoked cheddar, house sauce and onion.",
    ingredients: ["beef patty", "smoked cheddar", "onion", "house sauce"],
    price_cents: 12900,
    image_path: null,
    is_available: true,
    category_id: "burgers",
  },
  {
    id: "peri-wings",
    name: "Peri-Peri Wings",
    description: "Charred wings finished in our bright South African peri-peri.",
    ingredients: ["chicken wings", "peri-peri", "lime"],
    price_cents: 9900,
    image_path: null,
    is_available: true,
    category_id: "wings",
  },
  {
    id: "boerewors-roll",
    name: "Boerewors Roll",
    description: "Traditional boerewors, chakalaka and mustard in a toasted roll.",
    ingredients: ["boerewors", "chakalaka", "mustard"],
    price_cents: 7900,
    image_path: null,
    is_available: true,
    category_id: "grill",
  },
];
