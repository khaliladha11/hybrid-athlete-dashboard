"use client";

import { BUTTON } from "@/components/ui/Card";
import { useT } from "@/lib/i18n/client";
import { ONBOARDING } from "@/lib/i18n/messages/onboarding";
import { PREF_KEYS } from "@/lib/preference-keys";
import { useStoredString } from "@/lib/preferences";

/** Catatan tenang sekali di Profil: data baru dipulihkan dari perangkat lain (1.4.1). */
export function RestoredNotice() {
  const [raw, setRaw] = useStoredString(PREF_KEYS.restoredNotice, "");
  const t = useT(ONBOARDING).gate;
  if (!raw) return null;
  return (
    <div role="note" className="flex items-start gap-3 rounded-inner border border-line bg-subtle px-3 py-2">
      <p className="min-w-0 flex-1 py-2 text-[14px] text-ink">{t.restored}</p>
      <button type="button" onClick={() => setRaw(null)} className={`${BUTTON.base} ${BUTTON.ghost} shrink-0 px-3 text-[13px]`}>
        {t.dismiss}
      </button>
    </div>
  );
}
