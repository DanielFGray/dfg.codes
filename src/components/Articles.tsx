import { Link } from "react-router";
import clsx from "clsx";

export function TagLink({
  children: tag,
  selectedTags,
}: {
  children: string;
  selectedTags?: string[];
}) {
  // The link targets the current filter with this tag toggled; the toggled tag
  // goes first, matching the hrefs the links built before the filter selected.
  const next = selectedTags?.includes(tag)
    ? selectedTags.filter((t) => t !== tag)
    : [tag, ...(selectedTags ?? [])];
  const params = new URLSearchParams();
  next.forEach((t) => params.append("tag", t));
  const search = params.toString() ? `?${params}` : "";

  return (
    <li>
      <Link
        to={`/blog${search}`}
        className={clsx(
          "block rounded-md px-1 pb-0.5 outline outline-1 outline-transparent transition-opacity duration-200",
          selectedTags?.includes(tag)
            ? "bg-secondary-600 text-secondary-50"
            : "bg-primary-100/50 text-primary-600 hover:outline-secondary-300 dark:bg-primary-800 dark:text-primary-400 dark:hover:outline-secondary-800",
        )}
      >
        {tag}
      </Link>
    </li>
  );
}
