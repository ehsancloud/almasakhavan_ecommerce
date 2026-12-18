import { MapPinIcon } from "@/components/icons";
import { SITE_CONTACT } from "@/data/site";
import { cn } from "@/lib/cn";

export interface ContactMapProps {
  lat?: number;
  lng?: number;
  brandLabel?: string;
  cityLabel?: string;
  address?: string;
  className?: string;
}

/**
 * Interactive embedded OpenStreetMap card with custom brand pin and directions link.
 */
export function ContactMap({
  lat = SITE_CONTACT.mapLat,
  lng = SITE_CONTACT.mapLng,
  brandLabel = "الماس اخوان",
  cityLabel = SITE_CONTACT.cityLabel,
  address = SITE_CONTACT.address,
  className,
}: ContactMapProps) {
  const bbox = `${lng - 0.045},${lat - 0.024},${lng + 0.045},${lat + 0.024}`;
  const embedUrl = `https://www.openstreetmap.org/export/embed.html?bbox=${encodeURIComponent(bbox)}&layer=mapnik&marker=${lat}%2C${lng}`;
  const externalMapUrl = `https://www.google.com/maps?q=${lat},${lng}`;

  return (
    <div
      className={cn(
        "flex h-full flex-col overflow-hidden rounded-[26px] border border-border-subtle bg-white shadow-card",
        className,
      )}
    >
      {/* Map Frame */}
      <div className="relative min-h-[270px] sm:min-h-[320px] flex-1 w-full bg-[#E9EFE0]">
        <iframe
          title={`نقشه موقعیت ${brandLabel} - ${address}`}
          src={embedUrl}
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
          className="h-full w-full border-0 saturate-[0.9] contrast-[0.98]"
        />

        {/* Brand Pin Overlay */}
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-1.5 pb-6">
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-brand-dark text-white shadow-lg ring-4 ring-white/80">
            <MapPinIcon className="h-5 w-5" />
          </span>
          <span className="rounded-full bg-white/95 px-3.5 py-1 text-xs font-bold text-brand-dark shadow-card backdrop-blur-xs">
            {brandLabel}
          </span>
          <span className="rounded-full bg-[#E8EADF]/95 px-3 py-0.5 text-[11px] font-bold text-text-primary shadow-xs">
            {cityLabel}
          </span>
        </div>
      </div>

      {/* Bottom Caption & Action Bar */}
      <a
        href={externalMapUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="flex items-center justify-between gap-3 border-t border-brand-primary/10 bg-surface-light/85 px-5 py-3.5 transition-colors hover:bg-surface-light"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-brand-primary shadow-xs">
            <MapPinIcon className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-bold text-brand-dark">ما روی نقشه</p>
            <p className="truncate text-xs text-text-muted">
              برای مشاهده مسیر، روی نقشه کلیک کنید.
            </p>
          </div>
        </div>

        <span className="shrink-0 rounded-full bg-white px-3.5 py-1.5 text-xs font-bold text-brand-primary shadow-xs">
          مسیریابی
        </span>
      </a>
    </div>
  );
}
