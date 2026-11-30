"use client";

import { Suspense } from "react";
import { LoginScreenFromParams } from "@/components/auth/LoginScreen";

export default function EntrarPage() {
  return (
    <Suspense
      fallback={
        <div className="flex-1 flex items-center justify-center">
          <div className="h-64 w-full animate-pulse rounded-2xl bg-walk-muted" />
        </div>
      }
    >
      <LoginScreenFromParams />
    </Suspense>
  );
}
