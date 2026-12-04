/** Holds the card's place while Clerk's form loads, so nothing jumps. */
export function AuthCardSkeleton() {
  return (
    <div
      aria-hidden
      className="skeleton h-[30rem] w-full max-w-[25rem] rounded-[var(--radius-entry)]"
    />
  );
}
