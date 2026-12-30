import {
  Bus,
  HeartHandshake,
  Home,
  Hotel as HotelIcon,
  Languages,
  MapPinned,
  QrCode,
} from "lucide-react";

export const navItems = [
  { href: "/", label: "Home", icon: Home },
  { href: "/map", label: "Map", icon: MapPinned },
  { href: "/hotels", label: "Hotels", icon: HotelIcon },
  { href: "/impact", label: "Impact", icon: HeartHandshake },
  { href: "/scan", label: "Scan", icon: QrCode },
  { href: "/talk", label: "Talk", icon: Languages },
  { href: "/transport", label: "Transit", icon: Bus },
];

export const primaryNavItems = navItems.filter((item) =>
  ["/", "/map", "/hotels", "/impact"].includes(item.href),
);

export const toolNavItems = navItems.filter((item) =>
  ["/scan", "/talk", "/transport"].includes(item.href),
);

export function navKeyFor(href: string): string {
  if (href === "/") return "home";
  return href.replace(/^\//, "");
}
