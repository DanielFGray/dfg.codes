import { useNavigate } from "react-router";
import { Label, Tag, TagGroup, TagList, type Selection } from "react-aria-components";
import clsx from "clsx";

/**
 * The Blog section's tag filter. Each tag toggles its membership in the `?tag=` search
 * params of /blog, so a filter is a shareable URL and the back button walks filter
 * states. The React Aria TagGroup supplies multiple selection and keyboard behaviour.
 *
 * It navigates to /blog by path rather than editing the current search: scrolling
 * rewrites the address bar with `history.replaceState`, which the router does not see,
 * so the router's own location may still name another section.
 */
export function TagFilter({
  allTags,
  selectedTags,
  intersectingTags,
}: {
  allTags: readonly string[];
  selectedTags: readonly string[];
  intersectingTags: readonly string[];
}) {
  const navigate = useNavigate();

  const onSelectionChange = (selection: Selection) => {
    const params = new URLSearchParams();
    for (const key of selection === "all" ? allTags : selection) {
      params.append("tag", String(key));
    }
    const search = params.size ? `?${params}` : "";
    void navigate(`/blog${search}`, { preventScrollReset: true });
  };

  return (
    <TagGroup
      selectionMode="multiple"
      selectedKeys={new Set(selectedTags)}
      onSelectionChange={onSelectionChange}
      disabledKeys={
        new Set(
          // An empty intersection (the selected tags match no article) disables
          // nothing: the selection that emptied the list must stay undoable, and a
          // selected tag is never disabled.
          selectedTags.length && intersectingTags.length
            ? allTags.filter((tag) => !intersectingTags.includes(tag))
            : [],
        )
      }
      className="mb-6 flex flex-wrap items-baseline gap-x-3 gap-y-1 font-mono text-xs"
    >
      <Label className="text-stack-faint">filter by: </Label>
      {/* contents: the tag <div>s join the label's wrapping row instead of the list
          sitting in it as one flex item, which would push the whole list to its own row. */}
      <TagList items={allTags.map((id) => ({ id }))} className="contents">
        {({ id }) => (
          <Tag
            id={id}
            className={({ isSelected, isDisabled, isFocusVisible }) =>
              clsx(
                "rounded px-1 pb-0.5 outline outline-1 outline-transparent transition-opacity duration-200",
                isDisabled && "opacity-20",
                !isDisabled && "cursor-pointer",
                !isDisabled && !isSelected && "hover:text-stack-accent",
                !isDisabled && isFocusVisible && "outline-2 outline-offset-2 outline-stack-accent",
                isSelected ? "bg-stack-accent text-stack-bg" : "text-stack-muted",
              )
            }
          >
            #{id}
          </Tag>
        )}
      </TagList>
    </TagGroup>
  );
}
