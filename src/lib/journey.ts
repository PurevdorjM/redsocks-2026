import { useSyncExternalStore } from "react";

/** Fired on window once the guest has left the opening and the invitation is shown. */
export const INVITATION_OPEN_EVENT = "invitation:open";

/** Sections the automatic tour walks through, in page order. The last one is where the tour stops. */
export const journeySections = [
  { id: "welcome", label: "Мэндчилгээ" },
  { id: "event-details", label: "Баярын тов" },
  { id: "dress", label: "Үдшийн өнгө төрх" },
  { id: "programme", label: "Хөтөлбөр" },
  { id: "lottery", label: "Сугалаа" },
  { id: "safety", label: "Дэг журам" },
  { id: "rsvp", label: "Бүртгүүлэх" },
] as const;

const reducedQuery = "(prefers-reduced-motion: reduce)";

export function useReducedMotion() {
  return useSyncExternalStore(
    notify => {
      const query = window.matchMedia(reducedQuery);
      query.addEventListener("change", notify);
      return () => query.removeEventListener("change", notify);
    },
    () => window.matchMedia(reducedQuery).matches,
    () => true,
  );
}

let invitationSeen = false;

function invitationVisible() {
  if (invitationSeen) return true;
  const main = document.getElementById("invitation");
  if (main && main.getBoundingClientRect().top < window.innerHeight * 0.6) invitationSeen = true;
  return invitationSeen;
}

/** True once the opening is over (button/«Урилга үзэх»/or the guest simply scrolled past it). Never goes back to false. */
export function useInvitationReady() {
  return useSyncExternalStore(
    notify => {
      const onOpen = () => { invitationSeen = true; notify(); };
      window.addEventListener(INVITATION_OPEN_EVENT, onOpen);
      window.addEventListener("scroll", notify, { passive: true });
      return () => { window.removeEventListener(INVITATION_OPEN_EVENT, onOpen); window.removeEventListener("scroll", notify); };
    },
    invitationVisible,
    () => false,
  );
}
