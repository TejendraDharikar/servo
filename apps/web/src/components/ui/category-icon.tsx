import { Wrench } from "lucide-react";
import type { CategoryIcon } from "@servo/contracts";
import { CATEGORY_ICON_IMAGES } from "@/lib/category-icons";

/** A category's icon, or a wrench when it has none (or one this version doesn't know). */
export function CategoryIconImage({ name, className }: { name: string | null | undefined; className?: string }) {
  const Icon = (name && CATEGORY_ICON_IMAGES[name as CategoryIcon]) || Wrench;
  return <Icon className={className} aria-hidden="true" />;
}
