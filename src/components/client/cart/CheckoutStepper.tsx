"use client";

import React from "react";
import { Check } from "lucide-react";
import { CHECKOUT_STEPS, type CheckoutStep } from "./types";

interface CheckoutStepperProps {
  step: CheckoutStep;
  onSelectStep: (step: CheckoutStep) => void;
}

export function CheckoutStepper({ step, onSelectStep }: CheckoutStepperProps) {
  return (
    <nav
      aria-label="Tiến trình đặt tour"
      className="bg-white rounded-[16px] border border-subtle p-4 sm:px-6"
      style={{ boxShadow: "0 4px 16px rgba(22,34,41,0.04)" }}
    >
      <ol className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {CHECKOUT_STEPS.map((s) => {
          const isCurrent = step === s.step;
          const isCompleted = step > s.step;
          const canJumpBack = s.step < step;
          return (
            <li key={s.step}>
              <button
                type="button"
                disabled={!canJumpBack}
                onClick={() => {
                  if (canJumpBack) onSelectStep(s.step);
                }}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-[10px] border text-left transition-colors ${
                  isCurrent
                    ? "bg-client-soft border-client-border text-client-primary"
                    : isCompleted
                      ? "bg-status-success-bg border-status-success-border text-status-success hover:opacity-90 cursor-pointer"
                      : "bg-surface-page border-subtle text-ink-muted cursor-default"
                }`}
              >
                <span
                  className={`w-7 h-7 rounded-full flex items-center justify-center text-[13px] font-bold shrink-0 ${
                    isCurrent
                      ? "bg-client-primary text-white"
                      : isCompleted
                        ? "bg-status-success text-white"
                        : "bg-surface-muted text-ink-muted"
                  }`}
                >
                  {isCompleted ? <Check className="w-4 h-4" /> : s.step}
                </span>
                <span className="text-[13.5px] font-bold truncate">
                  {s.label}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
