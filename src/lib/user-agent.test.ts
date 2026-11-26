import { describe, expect, it } from "vitest";
import { browserFamily, deviceClass } from "./user-agent.js";

describe("user-agent classification", () => {
  it.each([
    [
      "iPhone Safari",
      "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
      "mobile",
      "Safari",
    ],
    [
      "Android phone Chrome",
      "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Mobile Safari/537.36",
      "mobile",
      "Chrome",
    ],
    [
      "Android tablet Chrome",
      "Mozilla/5.0 (Linux; Android 13; SM-X700) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      "tablet",
      "Chrome",
    ],
    [
      "desktop Firefox",
      "Mozilla/5.0 (X11; Linux x86_64; rv:122.0) Gecko/20100101 Firefox/122.0",
      "desktop",
      "Firefox",
    ],
    [
      "desktop Edge",
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 Edg/120.0.0.0",
      "desktop",
      "Edge",
    ],
  ])("classifies %s", (_name, userAgent, expectedDevice, expectedBrowser) => {
    expect(deviceClass(userAgent)).toBe(expectedDevice);
    expect(browserFamily(userAgent)).toBe(expectedBrowser);
  });
});
