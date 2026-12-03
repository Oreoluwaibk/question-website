"use client";

import { useEffect, useState } from "react";
import { uploadApi } from "@/lib/api";

export type UploadLimits = {
  maxFileBytes: number;
  maxFileLabel: string;
};

/** Shown until GET /upload responds. The server value replaces this. */
export const FALLBACK_UPLOAD_LIMITS: UploadLimits = {
  maxFileBytes: 10 * 1024 * 1024,
  maxFileLabel: "10 MB",
};

export function fileExceedsUploadLimit(
  size: number | null | undefined,
  maxFileBytes: number
) {
  return typeof size === "number" && Number.isFinite(size) && size > maxFileBytes;
}

export function fileTooLargeMessage(maxFileLabel: string) {
  return `This file is too large. The maximum upload size is ${maxFileLabel}.`;
}

export function useUploadLimits() {
  const [limits, setLimits] = useState<UploadLimits>(FALLBACK_UPLOAD_LIMITS);

  useEffect(() => {
    let cancelled = false;
    uploadApi
      .limits()
      .then((next) => {
        if (cancelled || !(next.maxFileBytes > 0) || !next.maxFileLabel) return;
        setLimits({
          maxFileBytes: next.maxFileBytes,
          maxFileLabel: next.maxFileLabel,
        });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  return limits;
}
