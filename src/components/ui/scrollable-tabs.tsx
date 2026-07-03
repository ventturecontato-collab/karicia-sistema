import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Wrapper that makes a TabsList horizontally scrollable on mobile.
 * Use this around any TabsList that has 4+ tabs.
 */
export function ScrollableTabs({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "overflow-x-auto -mx-1 px-1 scrollbar-none",
        className
      )}
      style={{ WebkitOverflowScrolling: "touch" }}
    >
      {children}
    </div>
  );
}
