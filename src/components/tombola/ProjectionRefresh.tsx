"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";

// Interroge les donnees serveur : ne cree jamais de gagnant dans le navigateur.
export default function ProjectionRefresh() {
  const router = useRouter();
  useEffect(() => {
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, 2000);
    return () => window.clearInterval(interval);
  }, [router]);
  return null;
}
