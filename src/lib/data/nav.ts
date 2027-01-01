import {
  Bus,
  Compass,
  Home,
  Hotel as HotelIcon,
  Languages,
  MapPinned,
  QrCode,
  User,
  HeartHandshake,
} from "lucide-react";

export type NavIcon = typeof Home;

export type NavItem = {
  href: string;
  label: string;
  icon: NavIcon;
  /** i18n key suffix under nav.* */
  key: string;
};

export const exploreNavItems: NavItem[] = [
  { href: "/", label: "Home", icon: Home, key: "home" },
  { href: "/map", label: "Map", icon: MapPinned, key: "map" },
  { href: "/hotels", label: "Stays", icon: HotelIcon, key: "hotels" },
  { href: "/guides", label: "Guides", icon: Compass, key: "guides" },
  { href: "/impact", label: "Impact", icon: HeartHandshake, key: "impact" },
];

export const toolNavItems: NavItem[] = [
  { href: "/talk", label: "Talk", icon: Languages, key: "talk" },
  { href: "/transport", label: "Transport", icon: Bus, key: "transport" },
  { href: "/scan", label: "Scan permits", icon: QrCode, key: "scan" },
];

export const mobileTabItems: NavItem[] = [
  { href: "/", label: "Home", icon: Home, key: "home" },
  { href: "/map", label: "Map", icon: MapPinned, key: "map" },
  { href: "/hotels", label: "Stays", icon: HotelIcon, key: "hotels" },
  { href: "/talk", label: "Talk", icon: Languages, key: "talk" },
  { href: "/profile", label: "Profile", icon: User, key: "profile" },
];

/** Flat list used for title/active resolution. */
export const navItems: NavItem[] = [
  ...exploreNavItems,
  ...toolNavItems,
  { href: "/profile", label: "Profile", icon: User, key: "profile" },
  { href: "/notifications", label: "Notifications", icon: User, key: "notifications" },
];

export function navKeyFor(href: string): string {
  const found = navItems.find((item) => item.href === href);
  if (found) return found.key;
  if (href === "/") return "home";
  return href.replace(/^\//, "");
}
