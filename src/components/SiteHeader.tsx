import Link from "next/link";
import { MapPin } from "lucide-react";
import { getTargetArea } from "@/lib/settings";
import { ThemeToggle } from "@/components/ThemeToggle";

export async function SiteHeader() {
  const targetArea = await getTargetArea();

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/80 backdrop-blur">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6 lg:px-8">
        <Link href="/" className="text-lg font-bold tracking-tight text-foreground">
          Orlando<span className="text-indigo-600 dark:text-indigo-400">Events</span>
        </Link>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 rounded-full bg-muted px-3 py-1.5 text-sm text-muted-foreground">
            <MapPin className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
            <span>
              Within {targetArea.radiusMiles}mi of {targetArea.targetZip}
            </span>
          </div>
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
