import type { LucideIcon } from "lucide-react";
import type { AppNotification } from "@/src/api/notifications";
import { MapPin, MessageSquare, Star, UserPlus } from "@/src/components/atoms/Icon/icons";
import { pinHref, profileHref } from "@/src/utils/routes";

export type NotificationDisplay = {
    Icon: LucideIcon;
    title: string;
    subtitle: string | null;
    href: string;
};

export function describeNotification(n: AppNotification): NotificationDisplay {
    const who = n.actor.username;
    const pinLink = n.pin ? pinHref(n.pin) : profileHref(who);

    switch (n.type) {
        case "follow":
            return { Icon: UserPlus, title: `${who} started following you`, subtitle: null, href: profileHref(who) };
        case "pin_like":
            return { Icon: Star, title: `${who} liked your pin`, subtitle: n.pin?.trackName ?? null, href: pinLink };
        case "pin_comment":
            return {
                Icon: MessageSquare,
                title: `${who} commented on your pin`,
                subtitle: n.comment && `“${n.comment}”`,
                href: pinLink,
            };
        case "friend_pin":
            return { Icon: MapPin, title: `${who} dropped a new pin`, subtitle: n.pin?.trackName ?? null, href: pinLink };
    }
}