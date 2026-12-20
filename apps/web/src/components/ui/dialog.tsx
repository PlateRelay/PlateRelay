import { X } from "lucide-react";
import { Dialog as D } from "radix-ui";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/*
 * The design's centred dialog: dimmed page, a 400px white panel near the top, a bold title, an
 * optional line under it, then the body and the buttons on the right. Pickers without buttons get a
 * round close button beside the title instead. On phones a sheet rises from the bottom instead, with a
 * grab handle on top.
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
  sheet = false,
  centered = false,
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
  /** A bottom sheet, the full width of the screen. */
  sheet?: boolean;
  /** Title, line and body centred, for a dialog that shows one thing. */
  centered?: boolean;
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
          style={sheet ? undefined : { width }}
          className={cn(
            sheet
              ? "fixed inset-x-0 bottom-0 z-50 flex max-h-[92dvh] flex-col gap-5 overflow-y-auto rounded-t-[24px] bg-card px-4 pt-2 pb-6 outline-none"
              : /* Tall dialogs (a colour picker opened) scroll rather than run off the bottom. */
                "fixed top-[min(220px,20vh)] left-1/2 z-50 flex max-h-[calc(100dvh-min(220px,20vh)-16px)] max-w-[calc(100vw-32px)] -translate-x-1/2 flex-col gap-6 overflow-y-auto rounded-2xl bg-card p-7 shadow-[0_20px_50px_rgba(0,0,0,.25)] outline-none",
            sheet ? "data-[state=open]:animate-in data-[state=open]:slide-in-from-bottom" : "data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95",
            className,
          )}
        >
          {sheet && <i className="mx-auto -mb-1 h-1 w-9 flex-none rounded-full bg-border-strong" />}
          <div className={cn("flex items-center gap-3", centered ? "justify-center text-center" : "justify-between")}>
            <div className={cn("flex min-w-0 flex-col gap-2", centered && "items-center")}>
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
