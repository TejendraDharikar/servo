export interface CategoryItem {
  id: string;
  name: string;
  slug: string;
  description: string;
  serviceCount: number;
  iconName: "Sparkles" | "Wrench" | "Zap" | "Paintbrush" | "Tv" | "Truck";
}
