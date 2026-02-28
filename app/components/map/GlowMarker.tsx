"use client";

export interface GlowMarkerProps {
  score: number;
  rank: number;
  isTopPick?: boolean;
  onClick?: () => void;
}

export function GlowMarker({
  score,
  rank,
  isTopPick,
  onClick,
}: GlowMarkerProps) {
  void score;
  void rank;
  void isTopPick;
  void onClick;

  return <div data-component="GlowMarker" />;
}
