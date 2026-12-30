import { describe, expect, it } from "vitest";
import { isAllowedPushEndpoint } from "../../supabase/functions/send-push/endpoint";

describe("push delivery addresses", () => {
  it("accepts real browser push services", () => {
    for (const ok of [
      "https://fcm.googleapis.com/fcm/send/abc123:def",
      "https://updates.push.services.mozilla.com/wpush/v2/gAAAA",
      "https://wns2-by3p.notify.windows.com/w/?token=abc",
      "https://web.push.apple.com/QGk3",
      "fcm:" + "a".repeat(140),
    ]) expect(isAllowedPushEndpoint(ok), ok).toBe(true);
  });

  it("refuses addresses a user could point elsewhere", () => {
    for (const bad of [
      "https://attacker.example/collect",
      "http://fcm.googleapis.com/fcm/send/abc",
      "https://fcm.googleapis.com.attacker.example/x",
      "https://attacker.example/?fcm.googleapis.com",
      "https://user@fcm.googleapis.com/x",
      "https://fcm.googleapis.com:8443/x",
      "https://169.254.169.254/latest/meta-data",
      "https://localhost/x",
      "https://notify.windows.com.evil.io/x",
      "fcm:short",
      "fcm:../../admin",
      "",
      null,
    ]) expect(isAllowedPushEndpoint(bad), String(bad)).toBe(false);
  });
});
