import type { MockData } from "./mockFixtures";

/** Keep the synthetic appearance & default preferences editable during manual previews. */
export function updateMockFamilySettings(data: MockData, method: string, body: Record<string, unknown>) {
  if (method !== "PATCH") return data.family;
  const next = { ...data.family };
  if (typeof body.minimizedChatLayout === "boolean") next.minimizedChatLayout = body.minimizedChatLayout;
  if (typeof body.richTextEnabled === "boolean") next.richTextEnabled = body.richTextEnabled;
  if (body.defaultProfileVisibility === "everyone" || body.defaultProfileVisibility === "nobody") {
    next.defaultProfileVisibility = body.defaultProfileVisibility;
  }
  if (body.defaultLastSeenVisibility === "everyone" || body.defaultLastSeenVisibility === "nobody") {
    next.defaultLastSeenVisibility = body.defaultLastSeenVisibility;
  }
  if (typeof body.defaultReadReceiptsEnabled === "boolean") {
    next.defaultReadReceiptsEnabled = body.defaultReadReceiptsEnabled;
  }
  if (typeof body.defaultNotificationSettings === "string") {
    next.defaultNotificationSettings = body.defaultNotificationSettings;
  }
  if (typeof body.defaultComposerToolbarEnabled === "boolean") {
    next.defaultComposerToolbarEnabled = body.defaultComposerToolbarEnabled;
  }
  data.family = next;
  return data.family;
}
