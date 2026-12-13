import Link from "next/link";
import {
  Sparkles,
  Wrench,
  Zap,
  Paintbrush,
  Tv,
  Truck,
  ArrowRight,
  type LucideIcon,
} from "lucide-react";
import type { CategoryDto } from "@servo/contracts";

const ICON_MAP: Record<string, LucideIcon> = {
  Sparkles,
  Wrench,
  Zap,
  Paintbrush,
  Tv,
  Truck,
};

interface CategoryCardProps {
  category: CategoryDto;
  isActive?: boolean;
  onClick?: () => void;
}

export function CategoryCard({ category, isActive = false, onClick }: CategoryCardProps) {
  const Icon = (category.iconName && ICON_MAP[category.iconName]) || Wrench;

  const content = (
    <div
      className={`group relative flex flex-col justify-between rounded-xl border p-5 transition-all duration-200 cursor-pointer ${
        isActive
          ? "border-brand-primary bg-brand-lavender/40 shadow-sm ring-1 ring-brand-primary"
          : "border-zinc-200/80 bg-white hover:border-brand-primary/40 hover:bg-brand-lavender/10 hover:shadow-md"
      }`}
    >
      <div className="flex items-start justify-between mb-4">
        <div
          className={`flex h-12 w-12 items-center justify-center rounded-xl transition-colors duration-200 ${
            isActive
              ? "bg-brand-primary text-white"
              : "bg-brand-lavender text-brand-primary group-hover:bg-brand-primary group-hover:text-white"
          }`}
        >
          <Icon className="h-6 w-6 transition-transform group-hover:scale-110" />
        </div>
        <span className="text-xs font-medium text-brand-muted">
          {category.serviceCount} {category.serviceCount === 1 ? "service" : "services"}
        </span>
      </div>

      <div>
        <h3 className="font-semibold text-base text-brand-text group-hover:text-brand-primary transition-colors mb-1">
          {category.name}
        </h3>
        <p className="text-xs text-brand-muted line-clamp-2 leading-relaxed mb-3">
          {category.description}
        </p>
      </div>

      <div className="flex items-center text-xs font-medium text-brand-primary pt-2 border-t border-zinc-100">
        <span>Explore</span>
        <ArrowRight className="h-3 w-3 ml-1 transition-transform group-hover:translate-x-1" />
      </div>
    </div>
  );

  if (onClick) {
    return (
      <button type="button" onClick={onClick} className="text-left w-full">
        {content}
      </button>
    );
  }

  return (
    <Link href={`/services?category=${category.slug}`} className="block">
      {content}
    </Link>
  );
}
