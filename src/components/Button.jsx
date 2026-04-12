import { forwardRef } from "react";
import { cn } from "../utils/cn";

const variants = {
  primary:
    "bg-brand-900 text-white hover:bg-brand-800 focus-visible:outline-brand-400",
  secondary:
    "bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50 focus-visible:outline-brand-300",
  ghost:
    "bg-transparent text-slate-600 hover:bg-slate-100 focus-visible:outline-brand-300",
  danger:
    "bg-rose-600 text-white hover:bg-rose-700 focus-visible:outline-rose-300",
};

export const Button = forwardRef(function Button(
  { className, variant = "primary", children, disabled, ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      disabled={disabled}
      className={cn(
        "inline-flex max-w-full min-w-0 flex-wrap items-center justify-center gap-2 rounded-2xl px-4 py-2.5 text-center text-sm font-semibold leading-5 transition duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
        variants[variant],
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
});
