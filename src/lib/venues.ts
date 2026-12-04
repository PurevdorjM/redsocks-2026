export type MapKind = "roadmap" | "satellite";
type Point = { lat: number; lng: number };

const at = ({ lat, lng }: Point) => `${lat},${lng}`;

/** Opens the place in the Google Maps app or site. */
export const mapOpenUrl = (p: Point) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(at(p))}`;
/** Turn-by-turn directions from the guest's own position. */
export const mapDirectionsUrl = (p: Point) => `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(at(p))}`;
/** Key-free embed. Google's plain embed address, so it may change; the card always keeps a button that opens Google Maps instead. */
export const mapEmbedUrl = (p: Point, kind: MapKind = "roadmap") =>
  `https://www.google.com/maps?q=${encodeURIComponent(at(p))}&z=${kind === "satellite" ? 15 : 13}&t=${kind === "satellite" ? "k" : "m"}&hl=mn&output=embed`;
/** "43.71709, 105.56231": short enough to read out or paste into any map app. */
export const formatCoordinates = (p: Point) => `${p.lat.toFixed(5)}, ${p.lng.toFixed(5)}`;
