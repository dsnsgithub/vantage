"use client";

import Image from "next/image";
import { useState } from "react";

export interface StreetViewPhotoProps {
  imageUrl: string;
  alt?: string;
}

export function StreetViewPhoto({ imageUrl, alt }: StreetViewPhotoProps) {
  const [hasError, setHasError] = useState(false);

  if (!imageUrl || hasError) {
    return null;
  }

  return (
    <div className="overflow-hidden rounded-xl border border-[rgba(119,100,71,0.12)] bg-[rgba(255,255,255,0.48)]">
      <Image
        src={imageUrl}
        alt={alt ?? "Street View"}
        width={960}
        height={540}
        className="h-auto w-full object-cover"
        unoptimized
        onError={() => setHasError(true)}
      />
    </div>
  );
}
