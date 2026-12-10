import { cva, type VariantProps } from "class-variance-authority";
import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

/*
 * The design's pill buttons. ink: the main action; outline: secondary; quiet: on a tinted bar;
 * danger: destructive; ghost: text only. Disabled ones turn grey whatever their variant.
 */
export const buttonVariants = cva(
  "inline-flex flex-none items-center justify-center gap-2 rounded-full text-sm font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none disabled:bg-muted disabled:text-muted-foreground disabled:shadow-none [&_svg]:size-4 [&_svg]:flex-none",
  {
    variants: {
      variant: {
        ink: "bg-primary text-primary-foreground hover:bg-primary/90",
        outline: "bg-card text-foreground shadow-[inset_0_0_0_1px_var(--input)] hover:bg-muted/60",
        quiet: "bg-card text-foreground hover:bg-muted/60",
        danger: "bg-status-alert-surface text-status-alert hover:brightness-95",
        ghost: "bg-transparent text-muted-foreground hover:text-foreground",
      },
      size: {
        md: "h-9 px-[18px]",
        sm: "h-8 px-3.5 text-[13px]",
        lg: "h-10 px-5",
      },
    },
    defaultVariants: { variant: "outline", size: "md" },
  },
);

export function Button({ className, variant, size, type = "button", ...props }: ButtonHTMLAttributes<HTMLButtonElement> & VariantProps<typeof buttonVariants>) {
  return <button type={type} className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}
