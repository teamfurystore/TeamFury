import { Gamepad2, Mail, MessageCircle, UsersRound } from "lucide-react";
import { InstagramIcon } from "@/components/icons/InstagramIcon";

export const CONTACT_HERO = {
  Icon: Mail,
  heading: "Contact Us",
  subheading: "We're here to help — reach out anytime",
};

export const CONTACT_CHANNELS = [
  {
    Icon: MessageCircle,
    title: "WhatsApp",
    desc: "Fastest response — usually within minutes",
    label: "Chat on WhatsApp",
    href: "https://wa.me/918511037477?text=Hi%20TEAM%20FURY!%20I%27m%20interested%20in%20purchasing%20a%20Valorant%20account.%20Could%20you%20please%20help%20me%20choose%20the%20right%20one?",
    highlight: true,
  },
  {
    Icon: Gamepad2,
    title: "Discord",
    desc: "Join our community server for support & updates",
    label: "Join Discord",
    href: "http://discord.com/invite/Bbsd68NmqT",
    highlight: false,
  },
  {
    Icon: InstagramIcon,
    title: "Instagram",
    desc: "Follow us for the latest drops and offers",
    label: "Follow on Instagram",
    href: "http://instagram.com/teamfury.store",
    highlight: false,
  },
  {
    Icon: UsersRound,
    title: "WhatsApp Community",
    desc: "Join our group for exclusive deals and announcements",
    label: "Join Community",
    href: "http://chat.whatsapp.com/H7LvFLMR88IAs2T1Quy6wZ",
    highlight: false,
  },
];

export const CONTACT_FORM_SUBJECTS = [
  "I want to buy an account",
  "Account issue / support",
  "Refund / dispute",
  "Partnership inquiry",
  "Other",
];

export const CONTACT_FAQ = [
  {
    q: "How fast do I get my account after payment?",
    a: "Delivery is instant — within 5 minutes of confirmed payment.",
  },
  {
    q: "What if I face issues after purchase?",
    a: "Our team provides active post-sale support via WhatsApp and Discord. We don't disappear after the sale.",
  },
  {
    q: "Are the accounts safe to use?",
    a: "Yes. Every account is verified, legitimately acquired, and manually checked before listing.",
  },
  {
    q: "Do you offer refunds?",
    a: "We handle disputes on a case-by-case basis. Reach out to us directly and we'll make it right.",
  },
];
