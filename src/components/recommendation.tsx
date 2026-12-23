import type { Item } from "@/lib/model";

export function Recommendation({
  item,
  query,
  compact,
}: {
  item: Item;
  query: string;
  compact: boolean;
}) {
  const term = query.trim().toLowerCase();

  function line(value: string | undefined, prefix: string) {
    if (!value) return null;
    const index = term ? value.toLowerCase().indexOf(term) : -1;
    if (index < 0)
      return compact ? null : (
        <small>
          {prefix}
          {value}
        </small>
      );
    return (
      <small className="match-line">
        {prefix}
        {index > 12 ? "…" : ""}
        {value.slice(Math.max(0, index - 12), index)}
        <mark>{value.slice(index, index + term.length)}</mark>
        {value.slice(index + term.length, index + term.length + 18)}
        {value.length > index + term.length + 18 ? "…" : ""}
      </small>
    );
  }

  return (
    <>
      {line(item.source, "From ")}
      {line(item.note, "")}
    </>
  );
}
