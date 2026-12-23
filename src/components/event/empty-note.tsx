/** Dashed box in place of a list that has nothing in it yet. */
export function EmptyNote(props: Omit<React.ComponentProps<"p">, "className">) {
  return <p className="rounded-2xl border border-dashed border-input p-6 text-muted-foreground" {...props} />;
}
