import {
  UtensilsCrossed, Wine, ShoppingCart, Cookie, Shirt, Film,
  FileText, Gift, Briefcase, Plane, Smartphone, Trophy,
  AlertTriangle, HeartPulse, Home, Car, Droplets, TrendingUp,
  Sparkles, Users, Fuel, Utensils, Wallet, ArrowLeftRight
} from "lucide-react";

const CATEGORY_MAP = {
  "Dining":          { icon: UtensilsCrossed, bg: "#FDE8E0", color: "#C56A4E" },
  "Drinks":          { icon: Wine,            bg: "#E4EAF2", color: "#4A6FA5" },
  "Groceries":       { icon: ShoppingCart,    bg: "#E0F0E0", color: "#3D7A3D" },
  "Snacks":          { icon: Cookie,          bg: "#FFF3D6", color: "#B8862B" },
  "Clothes":         { icon: Shirt,           bg: "#EDE0F5", color: "#7B4CA0" },
  "Entertainment":   { icon: Film,            bg: "#F5E0ED", color: "#A04A7B" },
  "Bills & Fees":    { icon: FileText,        bg: "#E8E8EC", color: "#5A5A70" },
  "Gifts":           { icon: Gift,            bg: "#FCE4EC", color: "#C43E3E" },
  "Work":            { icon: Briefcase,       bg: "#E0E4F5", color: "#4A50A5" },
  "Travel":          { icon: Plane,           bg: "#E0F0F5", color: "#2E86AB" },
  "Electronics":     { icon: Smartphone,      bg: "#E0F2F1", color: "#00695C" },
  "Sports":          { icon: Trophy,          bg: "#EDF5E0", color: "#558B2F" },
  "Fines":           { icon: AlertTriangle,   bg: "#FFEBEE", color: "#B6463A" },
  "Health care":     { icon: HeartPulse,      bg: "#FCE4EC", color: "#AD1457" },
  "Home Assets":     { icon: Home,            bg: "#EFEBE9", color: "#5D4037" },
  "Parking":         { icon: Car,             bg: "#ECEFF1", color: "#455A64" },
  "Laundry":         { icon: Droplets,        bg: "#E1F5FE", color: "#0277BD" },
  "Investment":      { icon: TrendingUp,      bg: "#E8F5E9", color: "#2E7D32" },
  "Home cleaning":   { icon: Sparkles,        bg: "#E0F7FA", color: "#00838F" },
  "Family Support":  { icon: Users,           bg: "#FFF8E1", color: "#E6A817" },
  "Fuel":            { icon: Fuel,            bg: "#FFF3E0", color: "#D4710A" },
  "3zoma":           { icon: Utensils,        bg: "#FBE9E7", color: "#BF360C" },
  "Salary":          { icon: Wallet,          bg: "#E8F5E9", color: "#1B5E20" },
  "Money transfers": { icon: ArrowLeftRight,  bg: "#EDE7F6", color: "#4527A0" },
};

export const CATEGORIES = Object.keys(CATEGORY_MAP);

export function getCategoryConfig(name) {
  return CATEGORY_MAP[name] || { icon: FileText, bg: "#E8E8EC", color: "#5A5A70" };
}

export default CATEGORY_MAP;
