
"use client";
import { useState, useEffect, useRef } from "react";
import { Timer } from "lucide-react";
import { cn } from "@/lib/utils";

interface CountdownTimerProps {
  expiryTimestamp: Date;
  onExpire: () => void;
  onPromptExtend: () => void;
}

export default function CountdownTimer({ expiryTimestamp, onExpire, onPromptExtend }: CountdownTimerProps) {
  const [timeLeft, setTimeLeft] = useState({ minutes: 0, seconds: 0 });
  const [isLowTime, setIsLowTime] = useState(false);
  const promptShownRef = useRef(false);

  useEffect(() => {
    if (!expiryTimestamp) return;
    const interval = setInterval(() => {
      const now = new Date().getTime();
      const distance = expiryTimestamp.getTime() - now;

      if (distance < 0) {
        clearInterval(interval);
        if (!promptShownRef.current) { // Prevent double-firing
            onExpire();
        }
        setTimeLeft({ minutes: 0, seconds: 0 });
        return;
      }

      const minutes = Math.floor((distance % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((distance % (1000 * 60)) / 1000);

      setTimeLeft({ minutes, seconds });
      
      const isNowLow = distance < 30 * 1000;
      setIsLowTime(isNowLow);

      if (isNowLow && !promptShownRef.current) {
        promptShownRef.current = true;
        onPromptExtend();
      }

    }, 1000);

    return () => clearInterval(interval);
  }, [expiryTimestamp, onExpire, onPromptExtend]);

  return (
    <div className={cn(
      "flex items-center gap-2 font-code text-lg transition-colors",
      isLowTime ? "text-destructive animate-pulse" : "text-secondary"
    )}>
      <Timer className="w-5 h-5" />
      <span>
        {String(timeLeft.minutes).padStart(2, "0")}:
        {String(timeLeft.seconds).padStart(2, "0")}
      </span>
    </div>
  );
}
