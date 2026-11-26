import { useEffect, useRef } from "react";
import { useLocation } from "react-router";

type ActivePage = {
  path: string;
  previousPath: string;
  startedAt: number;
  referrerHost: string;
};

const visitIdKey = "dfg.codes.visit-id";

function trackingAllowed() {
  const hasGlobalPrivacyControl =
    "globalPrivacyControl" in navigator && navigator.globalPrivacyControl === true;
  return !hasGlobalPrivacyControl && navigator.doNotTrack !== "1";
}

function getVisitId() {
  try {
    const stored = sessionStorage.getItem(visitIdKey);
    if (stored) return stored;
    const visitId = crypto.randomUUID();
    sessionStorage.setItem(visitIdKey, visitId);
    return visitId;
  } catch {
    return null;
  }
}

function initialReferrer() {
  if (!document.referrer) return { path: "", host: "" };
  const referrer = new URL(document.referrer);
  return referrer.origin === window.location.origin
    ? { path: referrer.pathname, host: "" }
    : { path: "", host: referrer.host };
}

/** Sends one record for each route left and for the active route when the tab hides. */
export function PageViews() {
  const { pathname } = useLocation();
  const activePage = useRef<ActivePage | null>(null);

  useRouteChanges(pathname, activePage);
  useVisibilityTime(activePage);

  return null;
}

function useRouteChanges(pathname: string, activePage: { current: ActivePage | null }) {
  useEffect(() => {
    if (!trackingAllowed()) return;
    const visitId = getVisitId();
    if (!visitId) return;

    const current = activePage.current;
    if (!current) {
      const referrer = initialReferrer();
      activePage.current = {
        path: pathname,
        previousPath: referrer.path,
        startedAt: performance.now(),
        referrerHost: referrer.host,
      };
      return;
    }

    if (current.path !== pathname) {
      sendPageView(current, visitId);
      activePage.current = {
        path: pathname,
        previousPath: current.path,
        startedAt: performance.now(),
        referrerHost: "",
      };
    }
  }, [pathname]);
}

function useVisibilityTime(activePage: { current: ActivePage | null }) {
  useEffect(() => {
    const visitId = trackingAllowed() ? getVisitId() : null;
    const hiddenRecordSent = { current: false };

    const sendCurrentPage = () => {
      if (!visitId || !trackingAllowed()) return;
      const current = activePage.current;
      if (!current) return;
      sendPageView(current, visitId);
    };
    const onPageHide = () => {
      if (document.visibilityState !== "hidden" || !hiddenRecordSent.current) sendCurrentPage();
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        sendCurrentPage();
        hiddenRecordSent.current = true;
      } else {
        const current = activePage.current;
        if (current) current.startedAt = performance.now();
        hiddenRecordSent.current = false;
      }
    };

    if (visitId) {
      window.addEventListener("pagehide", onPageHide);
      document.addEventListener("visibilitychange", onVisibilityChange);
    }
    return () => {
      window.removeEventListener("pagehide", onPageHide);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, []);
}

function sendPageView(page: ActivePage, visitId: string) {
  navigator.sendBeacon(
    "/api/page-view",
    new Blob(
      [
        JSON.stringify({
          path: page.path,
          previous_path: page.previousPath,
          time_on_page_ms: Math.max(0, Math.round(performance.now() - page.startedAt)),
          visit_id: visitId,
          referrer_host: page.referrerHost,
        }),
      ],
      { type: "application/json" },
    ),
  );
}
