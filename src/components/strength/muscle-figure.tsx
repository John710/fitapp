"use client";

import type { MuscleGroup } from "@/data/exercises";
import { useT } from "@/i18n/client";
import type { MuscleActivity } from "@/lib/strength-muscles";
import {
  anteriorLandmarks,
  anteriorMuscles,
  bodyOutline,
  headOutline,
  posteriorLandmarks,
  posteriorMuscles,
} from "./muscle-anatomy";

const mainColors = ["fill-primary/35", "fill-primary/65", "fill-primary"];
const supportingColors = ["fill-secondary/35", "fill-secondary/65", "fill-secondary"];
const mirror = "translate(144 0) scale(-1 1)";

function regionColor(activity: MuscleActivity | undefined, maximum: number) {
  const sets = (activity?.primary ?? 0) + (activity?.secondary ?? 0);
  if (!sets) return "fill-base-300";
  const colors = activity?.primary ? mainColors : supportingColors;
  return colors[Math.ceil((sets / maximum) * colors.length) - 1];
}

export function MuscleFigure({
  side,
  activity,
  selected,
  onSelect,
}: {
  side: "front" | "back";
  activity: Map<string, MuscleActivity>;
  selected: MuscleGroup;
  onSelect: (group: MuscleGroup) => void;
}) {
  const t = useT();
  const maximum = Math.max(
    1,
    ...[...activity.entries()].flatMap(([group, load]) =>
      group === "full_body" ? [] : load.primary + load.secondary,
    ),
  );
  const front = side === "front";
  const regions = front ? anteriorMuscles : posteriorMuscles;
  const landmarks = front ? anteriorLandmarks : posteriorLandmarks;

  return (
    <figure className="flex min-w-0 flex-col items-center gap-1">
      <svg aria-hidden="true" viewBox="0 0 144 290" className="w-full max-w-48">
        <g
          className="fill-base-200 stroke-base-content/40"
          strokeWidth="1.1"
          strokeLinejoin="round"
        >
          <path d={bodyOutline} />
          <path d={headOutline} />
        </g>
        <g className="fill-none stroke-base-content/30" strokeWidth=".8" strokeLinecap="round">
          <path d={landmarks} />
          <path d={landmarks} transform={mirror} />
        </g>
        {regions.map(({ group, area, fibers }) => (
          // biome-ignore lint/a11y/useValidAnchor: the map links to the matching details. The adjacent buttons are keyboard controls for the same regions.
          <a
            key={group}
            href="#muscle-map-details"
            tabIndex={-1}
            onClick={() => onSelect(group)}
            className={`cursor-pointer ${regionColor(activity.get(group), maximum)} ${selected === group ? "stroke-base-content" : "stroke-base-content/30 hover:stroke-base-content"}`}
          >
            <title>{t(`strength.groups.${group}`)}</title>
            <g strokeWidth={selected === group ? 1.65 : 0.8} strokeLinejoin="round">
              <path d={area} />
              <path d={area} transform={mirror} />
            </g>
            {fibers && (
              <g
                className="pointer-events-none fill-none stroke-base-content/35"
                strokeWidth=".7"
                strokeLinecap="round"
              >
                <path d={fibers} />
                <path d={fibers} transform={mirror} />
              </g>
            )}
          </a>
        ))}
      </svg>
      <figcaption className="text-sm text-base-content/70">
        {t(`strength.muscleMap.${side}`)}
      </figcaption>
    </figure>
  );
}
