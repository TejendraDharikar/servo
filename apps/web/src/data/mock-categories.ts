import type { CategoryItem } from "../types/category.js";

export const MOCK_CATEGORIES: CategoryItem[] = [
  {
    id: "cat-cleaning",
    name: "Cleaning",
    slug: "cleaning",
    description: "Deep house cleaning, sanitization & move-out services",
    serviceCount: 42,
    iconName: "Sparkles",
  },
  {
    id: "cat-plumbing",
    name: "Plumbing",
    slug: "plumbing",
    description: "Leak detection, pipe repairs, drainage & fixtures",
    serviceCount: 38,
    iconName: "Wrench",
  },
  {
    id: "cat-electrical",
    name: "Electrical",
    slug: "electrical",
    description: "Lighting, circuit repairs, installations & EV chargers",
    serviceCount: 29,
    iconName: "Zap",
  },
  {
    id: "cat-painting",
    name: "Painting",
    slug: "painting",
    description: "Interior & exterior residential wall finishing",
    serviceCount: 24,
    iconName: "Paintbrush",
  },
  {
    id: "cat-appliances",
    name: "Appliance Repair",
    slug: "appliance-repair",
    description: "Washers, refrigerators, dryers & ovens serviced",
    serviceCount: 31,
    iconName: "Tv",
  },
  {
    id: "cat-moving",
    name: "Moving",
    slug: "moving",
    description: "Local moves, heavy lifting, packing & furniture transport",
    serviceCount: 19,
    iconName: "Truck",
  },
];
