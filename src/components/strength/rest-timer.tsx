"use client";

import { useEffect, useState } from "react";
import { useT } from "@/i18n/client";

export function RestTimer({
  deadline,
  exercise,
  onClose,
}: {
  deadline: number;
  exercise: string;
  onClose: () => void;
}) {
  const t = useT();
  const [seconds, setSeconds] = useState(() =>
    Math.max(0, Math.ceil((deadline - Date.now()) / 1000)),
  );

  useEffect(() => {
    function update() {
      const remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setSeconds(remaining);
      if (remaining === 0) window.clearInterval(interval);
    }

    const interval = window.setInterval(update, 250);
    return () => window.clearInterval(interval);
  }, [deadline]);

  const remaining = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

  return (
    <div className="sticky bottom-4 z-10 flex flex-wrap items-center justify-between gap-2 rounded-box border border-primary/30 bg-base-100 p-3 shadow-md">
      <div>
        <p className="font-medium">{exercise}</p>
        <p aria-live="polite" className="text-sm">
          {t(seconds === 0 ? "strength.restComplete" : "strength.restTimer")}
        </p>
      </div>
      <div className="flex items-center gap-2">
        <span role="timer" className="font-mono font-semibold text-lg tabular-nums">
          {remaining}
        </span>
        <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
          {t(seconds === 0 ? "common.close" : "strength.stopRest")}
        </button>
      </div>
    </div>
  );
}
