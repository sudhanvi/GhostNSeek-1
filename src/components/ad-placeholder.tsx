import { cn } from "@/lib/utils";

interface AdPlaceholderProps {
  width: number;
  height: number;
  className?: string;
}

export function AdPlaceholder({ width, height, className }: AdPlaceholderProps) {
  const isMobileSize = width <= 320;
  return (
    <div className={cn("hidden md:flex justify-center", className, isMobileSize && "flex md:hidden")}>
      <div
        style={{ width: `${width}px`, height: `${height}px` }}
        className="bg-black/20 border border-dashed border-white/20 flex items-center justify-center text-white/40 font-code text-sm rounded-lg"
      >
        Ad Placeholder ({width}x{height})
      </div>
    </div>
  );
}
