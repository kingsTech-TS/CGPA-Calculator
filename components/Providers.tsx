"use client";

import { MotionConfig } from "motion/react";
import { ToastProvider } from "./Toaster";
import { ConfirmProvider } from "./Confirm";

export default function Providers({ children }: { children: React.ReactNode }) {
  return (
    // Honour the OS "reduce motion" setting across every animation.
    <MotionConfig reducedMotion="user">
      <ToastProvider>
        <ConfirmProvider>{children}</ConfirmProvider>
      </ToastProvider>
    </MotionConfig>
  );
}
