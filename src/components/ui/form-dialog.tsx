"use client";

import { useState, type ReactElement, type ReactNode } from "react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useToastAfter } from "@/components/ui/toast";

/**
 * A button opening a form in a dialog. The form closes it once saved, with
 * the `close` its `children` get; a toast its action left shows then.
 */
export function FormDialog({
  trigger,
  label,
  title,
  description,
  children,
}: {
  /** The button, without its content. */
  trigger: ReactElement;
  /** The button's content. */
  label: ReactNode;
  title: string;
  description?: ReactNode;
  children: (close: () => void) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  // Remounting the form on every opening starts it afresh.
  const [opened, setOpened] = useState(0);
  useToastAfter(open);

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) setOpened((count) => count + 1);
        setOpen(next);
      }}
    >
      <DialogTrigger render={trigger}>{label}</DialogTrigger>
      <DialogContent showCloseButton={false} className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        <div key={opened} className="contents">
          {children(() => setOpen(false))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
