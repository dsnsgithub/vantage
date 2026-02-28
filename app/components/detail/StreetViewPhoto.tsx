"use client";

export interface StreetViewPhotoProps {
  imageUrl: string;
  alt?: string;
}

export function StreetViewPhoto({
  imageUrl,
  alt = "Street View",
}: StreetViewPhotoProps) {
  if (!imageUrl) return null;

  return (
    <div className="rounded-xl overflow-hidden border border-white/10">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={imageUrl}
        alt={alt}
        className="w-full h-40 object-cover"
        loading="lazy"
      />
    </div>
  );
}
