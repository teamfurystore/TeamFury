import {
  ArrowLeftRight,
  Ban,
  CircleHelp,
  CreditCard,
  LockKeyhole,
  MoreHorizontal,
  RotateCcw,
  ShoppingCart,
  Tag,
  UserRoundX,
} from "lucide-react";

import type { TicketCategory } from "@/lib/constants";
import { cn } from "@/lib/utils";

const ICONS = {
  ban: Ban,
  revoke: RotateCcw,
  lock: LockKeyhole,
  buy: ShoppingCart,
  sell: Tag,
  trade: ArrowLeftRight,
  account: UserRoundX,
  payment: CreditCard,
  question: CircleHelp,
  other: MoreHorizontal,
} as const;

export function CategoryIcon({
  icon,
  className,
}: {
  icon: keyof typeof ICONS;
  className?: string;
}) {
  const Icon = ICONS[icon] ?? CircleHelp;
  return <Icon className={cn("size-5", className)} strokeWidth={1.8} />;
}

const CATEGORY_ICON_KEYS: Record<string, keyof typeof ICONS> = {
  // New 7 Official Categories
  "Account Purchase": "buy",
  "VP Top-Up": "payment",
  "Account Support": "account",
  "Trade / Exchange": "trade",
  "Refund / Cancellation": "revoke",
  "General Enquiry": "question",
  "Report an Issue / Complaint": "ban",

  // Legacy compatibility
  "Ban Appeal": "ban",
  "Revoke Case": "revoke",
  "Lock Case": "lock",
  "Buy Issue": "buy",
  "Sell Issue": "sell",
  "Trade Issue": "trade",
  "Account Problem": "account",
  "Payment/Refund": "payment",
  "General Inquiry": "question",
  Other: "other",
};

export function categoryIconKey(category: string): keyof typeof ICONS {
  return CATEGORY_ICON_KEYS[category] ?? "other";
}

