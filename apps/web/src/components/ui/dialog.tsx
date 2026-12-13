import { X } from "lucide-react";
import { Dialog as D } from "radix-ui";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/*
 * The design's centred dialog: dimmed page, a 400px white panel near the top, a bold title, an
 * optional line under it, then the body and the buttons on the right. Pickers without buttons get a
 * round close button beside the title instead.
 */
export function Dialog({
  open,
  onOpenChange,
  title,
  description,
  role = "dialog",
  width = 400,
  close,
  className,
  children,
  actions,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  description?: ReactNode;
  role?: "dialog" | "alertdialog";
  width?: number;
  /** The close button's label; shows the button. */
  close?: string;
  className?: string;
  children?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      <D.Portal>
        <D.Overlay className="fixed inset-0 z-50 bg-black/45 data-[state=open]:animate-in data-[state=open]:fade-in-0" />
        <D.Content
          role={role}
          /* Without a description, say so rather than repeat the title (which may hold buttons). */
          {...(description ? {} : { "aria-describedby": undefined })}
          style={{ width }}
          className={cn(
            /* Tall dialogs (a colour picker opened) scroll rather than run off the bottom. */
            "fixed top-[min(220px,20vh)] left-1/2 z-50 flex max-h-[calc(100dvh-min(220px,20vh)-16px)] max-w-[calc(100vw-32px)] -translate-x-1/2 flex-col gap-6 overflow-y-auto rounded-2xl bg-card p-7 shadow-[0_20px_50px_rgba(0,0,0,.25)] outline-none",
            "data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95",
            className,
          )}
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 flex-col gap-2">
              <D.Title className="m-0 text-xl/[26px] font-bold">{title}</D.Title>
              {description && <D.Description className="text-sm/5 [overflow-wrap:anywhere] text-muted-foreground">{description}</D.Description>}
            </div>
            {close && (
              <D.Close aria-label={close} className="grid size-9 flex-none place-items-center rounded-full bg-muted text-foreground">
                <X className="size-[18px]" />
              </D.Close>
            )}
          </div>
          {children}
          {actions && <div className="flex justify-end gap-2">{actions}</div>}
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}

export const DialogClose = D.Close;
