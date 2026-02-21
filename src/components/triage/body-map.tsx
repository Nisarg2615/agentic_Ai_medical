"use client";

import { useEffect, useState } from "react";
import { useDataChannel } from "@livekit/components-react";
import { Badge } from "@/components/ui/badge";

// react-body-highlighter types — the package ships its own types
// Import the default export (Model) and exercise data shape
// eslint-disable-next-line @typescript-eslint/no-require-imports
const ReactBodyHighlighter =
  typeof window !== "undefined"
    ? require("react-body-highlighter")
    : { default: null };

interface PainLocation {
  region: string;
  intensity: number;
  description: string;
}

interface BodyMapProps {
  /** Additional pain locations set programmatically (e.g. from parent state) */
  extraLocations?: PainLocation[];
  /** Whether the patient can click to add their own pain locations */
  interactive?: boolean;
  /** Read-only mode: only show provided locations, no clicks, no agent channel */
  readOnly?: boolean;
  /** Controlled value for read-only mode */
  locations?: PainLocation[];
}

// Map from our region strings to react-body-highlighter muscle names
// See: https://github.com/Body-Visualization/react-body-highlighter
const REGION_TO_MUSCLES: Record<string, string[]> = {
  head: ["head"],
  neck: ["neck"],
  "left-shoulder": ["front-deltoids", "back-deltoids"],
  "right-shoulder": ["front-deltoids", "back-deltoids"],
  shoulders: ["front-deltoids", "back-deltoids"],
  chest: ["chest"],
  "upper-back": ["upper-back"],
  "lower-back": ["lower-back"],
  abdomen: ["abs"],
  "left-knee": ["left-quadriceps", "left-hamstring"],
  "right-knee": ["right-quadriceps", "right-hamstring"],
  "left-leg": ["left-quadriceps", "left-hamstring", "left-calves"],
  "right-leg": ["right-quadriceps", "right-hamstring", "right-calves"],
  "left-arm": ["left-biceps", "left-triceps", "left-forearm"],
  "right-arm": ["right-biceps", "right-triceps", "right-forearm"],
  "left-foot": ["left-calves"],
  "right-foot": ["right-calves"],
  hip: ["gluteal"],
  glutes: ["gluteal"],
};

function regionToMuscles(region: string): string[] {
  const key = region.toLowerCase().replace(/\s+/g, "-");
  return REGION_TO_MUSCLES[key] ?? [key];
}

function locationsToBhData(locations: PainLocation[]) {
  // Group by location and merge muscles
  const muscles: string[] = [];
  locations.forEach((loc) => {
    muscles.push(...regionToMuscles(loc.region));
  });
  // react-body-highlighter expects an array of exercise objects
  return [{ name: "Pain", muscles }];
}

export function BodyMap({
  extraLocations = [],
  interactive = true,
  readOnly = false,
  locations: controlledLocations,
}: BodyMapProps) {
  const [agentLocations, setAgentLocations] = useState<PainLocation[]>([]);
  const [manualLocations, setManualLocations] = useState<PainLocation[]>([]);

  const allLocations = readOnly
    ? (controlledLocations ?? [])
    : [...agentLocations, ...manualLocations, ...extraLocations];

  // Listen for pain location pins from the agent
  useDataChannel("pain_location", (msg) => {
    try {
      const data = JSON.parse(
        typeof msg.payload === "string"
          ? msg.payload
          : new TextDecoder().decode(msg.payload),
      ) as PainLocation;
      setAgentLocations((prev) => {
        const exists = prev.some((l) => l.region === data.region);
        return exists ? prev : [...prev, data];
      });
    } catch {
      // ignore malformed messages
    }
  });

  const handleMuscleClick = (muscle: { muscle: string }) => {
    if (!interactive || readOnly) return;
    const region = muscle.muscle;
    setManualLocations((prev) => {
      const exists = prev.some((l) => l.region === region);
      if (exists) {
        // Toggle off on second click
        return prev.filter((l) => l.region !== region);
      }
      return [
        ...prev,
        { region, intensity: 5, description: "Patient-selected" },
      ];
    });
  };

  const ModelComponent = ReactBodyHighlighter?.default ?? null;

  const exerciseData = locationsToBhData(allLocations);

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3 text-xs text-muted-foreground font-medium">
        <span>Front</span>
        <div className="flex-1 h-px bg-border" />
        <span>Back</span>
      </div>

      {ModelComponent ? (
        <div className="flex gap-2 justify-center">
          {/* Anterior (front) view */}
          <div className="flex-1 max-w-[140px]">
            {/* @ts-ignore — react-body-highlighter doesn't ship strict TS types */}
            <ModelComponent
              data={exerciseData}
              style={{ width: "100%" }}
              bodyColor="#e8f4fd"
              highlightedColors={["#ef4444", "#f97316", "#eab308"]}
              onClick={handleMuscleClick}
            />
          </div>

          {/* Posterior (back) view */}
          <div className="flex-1 max-w-[140px]">
            {/* @ts-ignore — react-body-highlighter doesn't ship strict TS types */}
            <ModelComponent
              data={exerciseData}
              type="posterior"
              style={{ width: "100%" }}
              bodyColor="#e8f4fd"
              highlightedColors={["#ef4444", "#f97316", "#eab308"]}
              onClick={handleMuscleClick}
            />
          </div>
        </div>
      ) : (
        <div className="h-40 flex items-center justify-center text-xs text-muted-foreground bg-muted/30 rounded-lg">
          Body map loading…
        </div>
      )}

      {/* Selected regions list */}
      {allLocations.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-[--color-dark]">
            Marked locations
          </p>
          <div className="flex flex-wrap gap-1.5">
            {allLocations.map((loc, i) => (
              <Badge
                key={`${loc.region}-${i}`}
                variant="secondary"
                className="text-xs gap-1 bg-red-50 text-red-700 border-red-200"
              >
                <span className="size-1.5 rounded-full bg-red-500 inline-block" />
                {loc.region}
                <span className="text-red-400">({loc.intensity}/10)</span>
              </Badge>
            ))}
          </div>
        </div>
      )}

      {interactive && !readOnly && allLocations.length === 0 && (
        <p className="text-xs text-muted-foreground text-center py-1">
          Tap the body diagram to mark pain locations, or tell the agent.
        </p>
      )}
    </div>
  );
}
