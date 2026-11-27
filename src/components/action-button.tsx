"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type { ActionResult } from "@/lib/action-result";

/** Bouton qui appelle une Server Action sans formulaire et affiche le toast du résultat. */
export function ActionButton({
  action, children, ...props
}: { action: () => Promise<ActionResult> } & Omit<React.ComponentProps<typeof Button>, "onClick" | "action">) {
  const [pending, startTransition] = useTransition();
  return (
    <Button
      {...props}
      disabled={pending || props.disabled}
      onClick={() =>
        startTransition(async () => {
          const res = await action();
          if (res.success) toast.success(res.message);
          else toast.error(res.message);
        })
      }
    >
      {children}
    </Button>
  );
}
