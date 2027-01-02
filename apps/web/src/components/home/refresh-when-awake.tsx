"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { serverAwake } from "@/lib/server-wake";

/**
 * Put beside something the server couldn't load: loads the page's data again, once, when the
 * API answers. It stays mounted through that refresh, so it can't go round in circles.
 */
export function RefreshWhenAwake() {
  const router = useRouter();
  useEffect(() => {
    let gone = false;
    void serverAwake().then((result) => {
      if (!gone && result !== "down") router.refresh();
    });
    return () => {
      gone = true;
    };
  }, [router]);
  return null;
}
