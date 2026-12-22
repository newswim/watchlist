import type { ComponentProps } from "react";

export function Select(props: ComponentProps<"select">) {
  return (
    <span className="select">
      <select {...props} />
      <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
        <path
          d="m2 4 4 4 4-4"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}
