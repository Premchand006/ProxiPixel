"use client";

import { useStudio } from "@/lib/app/store";
import type { AiLabelUIOptions } from "@/lib/app/types";
import { RunButton } from "@/components/RunButton";

const SCOPES: ReadonlyArray<{ v: AiLabelUIOptions["scope"]; label: string }> = [
  { v: "ai", label: "AI labels" },
  { v: "all", label: "All metadata" },
];

export function AiLabelPanel() {
  const { options, setAi } = useStudio();
  const scope = options.ai.scope;

  return (
    <>
      <div className="field">
        <label>Remove</label>
        <div className="seg" id="aiScope" role="group" aria-label="Remove">
          {SCOPES.map((s) => (
            <button
              key={s.v}
              data-v={s.v}
              aria-pressed={scope === s.v}
              onClick={() => setAi({ scope: s.v })}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      <div className="spacer" />
      <RunButton />
      <div className="hint" id="aiHint">
        {scope === "ai"
          ? "Removes C2PA Content Credentials, IPTC and XMP “AI-generated” tags, generator names and prompt data. Camera EXIF without AI tags is kept."
          : "Removes every metadata block, including camera, date and GPS EXIF. The colour profile and photo orientation are kept."}{" "}
        JPG, PNG and WebP keep their exact pixels; other formats are saved as
        PNG, which removes all of their metadata, camera EXIF included.
        Watermarks hidden in the pixels themselves, such as Google&rsquo;s
        SynthID, are not affected.
      </div>
    </>
  );
}
