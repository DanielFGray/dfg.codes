export const deviceClass = (userAgent: string) => {
  if (/ipad|tablet|playbook|silk/i.test(userAgent)) return "tablet";
  if (/android/i.test(userAgent)) return /mobile/i.test(userAgent) ? "mobile" : "tablet";
  if (/mobi|iphone|ipod|iemobile|windows phone/i.test(userAgent)) return "mobile";
  return "desktop";
};

export const browserFamily = (userAgent: string) => {
  if (/edg(e|a|ios)?\//i.test(userAgent)) return "Edge";
  if (/opr\//i.test(userAgent) || /opera/i.test(userAgent)) return "Opera";
  if (/samsungbrowser/i.test(userAgent)) return "Samsung Internet";
  if (/firefox\//i.test(userAgent) || /fxios\//i.test(userAgent)) return "Firefox";
  if (/chromium\//i.test(userAgent)) return "Chromium";
  if (/chrome\//i.test(userAgent) || /crios\//i.test(userAgent)) return "Chrome";
  if (/safari\//i.test(userAgent) && !/chrome\//i.test(userAgent)) return "Safari";
  if (/trident\//i.test(userAgent)) return "Internet Explorer";
  return "Other";
};
