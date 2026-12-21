import { cva, type VariantProps } from "class-variance-authority";
import { LoaderCircle } from "lucide-react";
import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

/*
 * The design's pill buttons. ink: the main action; outline: secondary; quiet: on a tinted bar;
 * soft: grey, beside content on a card; danger: destructive; ghost: text only. Disabled ones turn grey whatever their variant; one being
 * submitted keeps its colour and words, dims, and spins.
 */
export const buttonVariants = cva(
  "inline-flex flex-none items-center justify-center gap-2 rounded-full text-sm font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none disabled:bg-muted disabled:text-muted-foreground disabled:shadow-none [&_svg]:size-4 [&_svg]:flex-none",
  {
    variants: {
      variant: {
        ink: "bg-primary text-primary-foreground hover:bg-primary/90",
        outline: "bg-card text-foreground shadow-[inset_0_0_0_1px_var(--input)] hover:bg-muted/60",
        quiet: "bg-card text-foreground hover:bg-muted/60",
        soft: "bg-muted text-foreground hover:bg-track",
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

export function Button({
  className,
  variant,
  size,
  type = "button",
  pending = false,
  disabled,
  children,
  onClick,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & VariantProps<typeof buttonVariants> & { pending?: boolean }) {
  return (
    <button
      type={type}
      disabled={disabled}
      /* Not disabled, which would turn it grey: it only stops taking clicks. */
      aria-disabled={pending || undefined}
      aria-busy={pending || undefined}
      className={cn(buttonVariants({ variant, size }), pending && "pointer-events-none opacity-60", className)}
      {...props}
      /* Keys still reach it while a request runs; ignore them as well, and keep a form from sending twice. */
      onClick={(e) => {
        if (pending) return e.preventDefault();
        onClick?.(e);
      }}
    >
      {pending && <LoaderCircle className="animate-spin" aria-hidden="true" />}
      {children}
    </button>
  );
}
