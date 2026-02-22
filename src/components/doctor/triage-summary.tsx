"use client";

import { cjk } from "@streamdown/cjk";
import { code } from "@streamdown/code";
import { math } from "@streamdown/math";
import { mermaid } from "@streamdown/mermaid";
import { Streamdown } from "streamdown";

const streamdownPlugins = { cjk, code, math, mermaid };

export function TriageSummary({ summary }: { summary: string }) {
  return (
    <Streamdown
      className="text-xs text-muted-foreground leading-relaxed prose prose-sm max-w-none [&>*:first-child]:mt-0 [&>*:last-child]:mb-0 [&_h3]:text-xs [&_h3]:font-semibold [&_h3]:text-foreground [&_h3]:mt-3 [&_h3]:mb-1.5 [&_p]:my-1.5 [&_strong]:text-foreground [&_strong]:font-medium [&_ol]:my-1.5 [&_ol]:ml-4 [&_li]:my-0.5"
      plugins={streamdownPlugins}
    >
      {summary}
    </Streamdown>
  );
}
