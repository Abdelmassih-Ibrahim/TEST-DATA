import type { ReactNode } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { useColumnScroll } from "@/hooks/use-column-scroll";
import { useAppPrefs } from "@/lib/i18n";
type ScrollState = ReturnType<typeof useColumnScroll>;

export function ColumnScrollButtons({ scroll }: { scroll: ScrollState }) {
  const { t } = useAppPrefs();
  const { canScrollLeft, canScrollRight, scrollColumns } = scroll;
  if (!canScrollLeft && !canScrollRight) return null;
  return (
    <div
      className="flex rounded-md border border-input divide-x"
      role="group"
      aria-label={t("Bläddra mellan kolumner", "Scroll columns")}
    >
      <Button
        size="icon"
        variant="ghost"
        type="button"
        className="size-[34px] rounded-r-none"
        aria-label={t("Visa kolumner till vänster", "Show columns to the left")}
        title={t("Visa kolumner till vänster", "Show columns to the left")}
        disabled={!canScrollLeft}
        onClick={() => scrollColumns(-1)}
      >
        <ArrowLeft />
      </Button>
      <Button
        size="icon"
        variant="ghost"
        type="button"
        className="size-[34px] rounded-l-none"
        aria-label={t("Visa kolumner till höger", "Show columns to the right")}
        title={t("Visa kolumner till höger", "Show columns to the right")}
        disabled={!canScrollRight}
        onClick={() => scrollColumns(1)}
      >
        <ArrowRight />
      </Button>
    </div>
  );
}
export function ColumnViewport({
  scroll,
  label,
  children,
}: {
  scroll: ScrollState;
  label: string;
  children: ReactNode;
}) {
  const { viewport, canScrollLeft, canScrollRight } = scroll;
  return (
    <div className="relative min-w-0">
      <div
        ref={viewport}
        className="overflow-x-auto overscroll-x-contain focus-visible:-outline-offset-2"
        role="region"
        aria-label={label}
        tabIndex={canScrollLeft || canScrollRight ? 0 : undefined}
      >
        {children}
      </div>
      {canScrollLeft && (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-y-0 left-0 z-10 w-5 bg-linear-to-r from-card to-transparent"
        />
      )}
      {canScrollRight && (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-y-0 right-0 z-10 w-5 bg-linear-to-l from-card to-transparent"
        />
      )}
    </div>
  );
}
