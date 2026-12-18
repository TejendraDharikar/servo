import { ValidationError } from "../errors/validation.error.js";

export const CATEGORY_NAME_MAX_LENGTH = 40;
export const CATEGORY_DESCRIPTION_MAX_LENGTH = 160;
export const CATEGORY_SLUG_MAX_LENGTH = 40;
/** Lowercase words joined by single hyphens, e.g. "home-cleaning". */
export const CATEGORY_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export interface CategoryProps {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  iconName: string | null;
  sortOrder: number;
  isHidden: boolean;
}

export interface CategoryFields {
  name?: string;
  /** Without one, a new category gets a slug made from its name. */
  slug?: string;
  description?: string | null;
  iconName?: string | null;
}

/** "Pest Control & Fumigation" -> "pest-control-and-fumigation". */
export function slugify(name: string): string {
  return name
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, CATEGORY_SLUG_MAX_LENGTH)
    .replace(/-+$/, "");
}

const blankToNull = (text: string | null | undefined) => (text?.trim() ? text.trim() : null);

export class Category {
  constructor(private readonly props: CategoryProps) {
    Category.validate(props);
  }

  static create(id: string, fields: CategoryFields & { name: string }, sortOrder: number): Category {
    const name = fields.name.trim().replace(/\s+/g, " ");
    return new Category({
      id,
      name,
      slug: fields.slug?.trim() || slugify(name),
      description: blankToNull(fields.description),
      iconName: blankToNull(fields.iconName),
      sortOrder,
      isHidden: false,
    });
  }

  /**
   * Applies the given fields and describes what changed, for the audit trail
   * (e.g. `Name: "Cleaning" → "Home cleaning"`). Nothing changes if the result is invalid.
   */
  update(fields: CategoryFields): string[] {
    const next: CategoryProps = { ...this.props };
    if (fields.name !== undefined) next.name = fields.name.trim().replace(/\s+/g, " ");
    if (fields.slug !== undefined) next.slug = fields.slug.trim();
    if (fields.description !== undefined) next.description = blankToNull(fields.description);
    if (fields.iconName !== undefined) next.iconName = blankToNull(fields.iconName);
    Category.validate(next);

    const show = (value: string | null) => (value === null ? "none" : `"${value}"`);
    const changes: string[] = [];
    if (next.name !== this.props.name) changes.push(`Name: ${show(this.props.name)} → ${show(next.name)}`);
    if (next.slug !== this.props.slug) changes.push(`Link: ${show(this.props.slug)} → ${show(next.slug)}`);
    if (next.description !== this.props.description) changes.push("Description changed");
    if (next.iconName !== this.props.iconName) changes.push(`Icon: ${show(this.props.iconName)} → ${show(next.iconName)}`);
    Object.assign(this.props, next);
    return changes;
  }

  /** Returns false when it was already in that state. */
  setHidden(hidden: boolean): boolean {
    if (this.props.isHidden === hidden) return false;
    this.props.isHidden = hidden;
    return true;
  }

  get id(): string {
    return this.props.id;
  }

  get name(): string {
    return this.props.name;
  }

  get slug(): string {
    return this.props.slug;
  }

  get description(): string | null {
    return this.props.description;
  }

  get iconName(): string | null {
    return this.props.iconName;
  }

  get sortOrder(): number {
    return this.props.sortOrder;
  }

  get isHidden(): boolean {
    return this.props.isHidden;
  }

  private static validate(props: CategoryProps): void {
    if (props.name.length < 2 || props.name.length > CATEGORY_NAME_MAX_LENGTH) {
      throw new ValidationError(`Give the category a name of 2 to ${CATEGORY_NAME_MAX_LENGTH} characters.`);
    }
    if (!props.slug || props.slug.length > CATEGORY_SLUG_MAX_LENGTH || !CATEGORY_SLUG_PATTERN.test(props.slug)) {
      throw new ValidationError(
        `The link name must be up to ${CATEGORY_SLUG_MAX_LENGTH} lowercase letters, numbers and single hyphens, like "home-cleaning".`,
      );
    }
    if (props.description && props.description.length > CATEGORY_DESCRIPTION_MAX_LENGTH) {
      throw new ValidationError(`Keep the description under ${CATEGORY_DESCRIPTION_MAX_LENGTH} characters.`);
    }
  }

  toJSON(): CategoryProps {
    return { ...this.props };
  }
}
