import React, { useEffect, useState } from "react";
import { ImageOff } from "lucide-react";
import type { VisualAsset } from "@domain/schemas";
import { getVisualAssetById } from "@domain/assets/assetCatalog";

interface VisualAssetFigureProps {
  assetId?: string;
  assetPath?: string;
  altVi: string;
  captionVi?: string;
  showAttribution?: boolean;
  aspectClass?: string;
  className?: string;
}

export const VisualAssetFigure: React.FC<VisualAssetFigureProps> = ({
  assetId,
  assetPath,
  altVi,
  captionVi,
  showAttribution = true,
  aspectClass = "aspect-[16/10]",
  className = ""
}) => {
  const [assetMeta, setAssetMeta] = useState<VisualAsset | null>(null);
  const [broken, setBroken] = useState(false);

  useEffect(() => {
    setBroken(false);
    if (!assetId) return;
    let active = true;
    void getVisualAssetById(assetId).then((meta) => {
      if (active) setAssetMeta(meta);
    });
    return () => {
      active = false;
    };
  }, [assetId]);

  const src = assetPath ?? assetMeta?.path ?? "";
  const effectiveAlt = assetMeta?.altVi || altVi;

  if (!src || broken) {
    return (
      <div
        className={`flex flex-col items-center justify-center rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-subtle)] p-4 text-center text-xs text-[var(--text-muted)] ${aspectClass} ${className}`}
      >
        <ImageOff className="mb-1.5 h-5 w-5 opacity-70" />
        <span>Chưa tải được hình minh họa ngoại tuyến ({effectiveAlt}).</span>
      </div>
    );
  }

  return (
    <figure
      className={`w-full max-w-full overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] ${className}`}
    >
      <div className={`relative flex w-full items-center justify-center overflow-hidden bg-[var(--bg-subtle)] ${aspectClass}`}>
        <img
          src={src}
          alt={effectiveAlt}
          loading="lazy"
          decoding="async"
          onError={() => setBroken(true)}
          className="h-full w-full object-contain"
        />
      </div>
      {(captionVi || (showAttribution && assetMeta)) && (
        <figcaption className="space-y-0.5 break-words border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-[11px] text-[var(--text-secondary)]">
          {captionVi && <div className="font-medium text-[var(--text-primary)]">{captionVi}</div>}
          {showAttribution && assetMeta && (
            <div className="truncate text-[10px] text-[var(--text-muted)]" title={assetMeta.attribution}>
              Nguồn: {assetMeta.source} ({assetMeta.license}) | {assetMeta.author}
            </div>
          )}
        </figcaption>
      )}
    </figure>
  );
};
