import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { CategoryDto } from "@servo/contracts";
import { CategoryIconImage } from "@/components/ui/category-icon";

interface CategoryCardProps {
  category: CategoryDto;
  isActive?: boolean;
  onClick?: () => void;
}

export function CategoryCard({ category, isActive = false, onClick }: CategoryCardProps) {
  const content = (
    <div
      data-tilt={isActive ? undefined : "8"}
      className={`group tilt-glare glow-border relative flex h-full flex-col justify-between rounded-2xl border p-4 sm:p-5 cursor-pointer ${
        isActive
          ? "border-brand-primary bg-brand-lavender/40 shadow-sm ring-1 ring-brand-primary"
          : "border-zinc-200/80 bg-white lift hover:border-brand-primary/40 hover:bg-brand-lavender/10"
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
          <CategoryIconImage name={category.iconName} className="h-6 w-6 transition-transform group-hover:scale-110" />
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
    <Link href={`/services?category=${category.slug}`} className="block h-full">
      {content}
    </Link>
  );
}
