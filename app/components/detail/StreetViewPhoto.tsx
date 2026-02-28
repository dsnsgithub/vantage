"use client";

export interface StreetViewPhotoProps {
  imageUrl: string;
  alt?: string;
}

export function StreetViewPhoto({ imageUrl, alt }: StreetViewPhotoProps) {
  void imageUrl;
  void alt;

  return <div data-component="StreetViewPhoto" />;
}
