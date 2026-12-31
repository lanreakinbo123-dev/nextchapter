"use client";

import { useMemo } from "react";
import { planPageFill, type PageFillKind } from "@/lib/page-fill";

export default function PageFillFrame({
  charCount,
  kind,
  children,
}: {
  charCount: number;
  kind: PageFillKind;
  children: React.ReactNode;
}) {
  const plan = useMemo(() => planPageFill({ charCount, kind }), [charCount, kind]);
  return (
    <div
      className="page-fill-frame origin-top"
      data-page-fill={plan.applied ? "scaled" : "default"}
      data-font-scale={plan.fontScale}
      style={
        plan.applied
          ? {
              zoom: plan.fontScale,
              lineHeight: plan.spacingScale,
            }
          : undefined
      }
    >
      {children}
    </div>
  );
}
