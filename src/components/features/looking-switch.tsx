"use client";

import { useOptimistic, useState, useTransition } from "react";
import { Switch } from "@/components/ui/switch";
import { setLookingForMembers } from "@/lib/actions/teams";
import { initialActionState } from "@/lib/actions/result";

/** "Hľadáme ľudí" toggle in the lobby team card. Optimistic; reverts and shows the error if the action fails. */
export function LookingSwitch({ teamId, initial, disabled }: { teamId: string; initial: boolean; disabled?: boolean }) {
  const [value, setValue] = useState(initial);
  const [optimistic, setOptimistic] = useOptimistic(value);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function onChange(next: boolean) {
    setError(null);
    start(async () => {
      setOptimistic(next);
      const fd = new FormData();
      fd.set("teamId", teamId);
      if (next) fd.set("lookingForMembers", "on");
      const res = await setLookingForMembers(initialActionState, fd);
      if (res.ok) setValue(next);
      else setError(res.message ?? "Nepodarilo sa uložiť.");
    });
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <Switch
        checked={optimistic}
        onCheckedChange={onChange}
        disabled={disabled || pending}
        aria-label="Hľadáme ľudí"
      />
      {error && (
        <span role="alert" className="text-xs font-semibold text-destructive">
          {error}
        </span>
      )}
    </div>
  );
}
