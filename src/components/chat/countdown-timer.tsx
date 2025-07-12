"use client";
import { useState, useEffect } from "react";
import { Timer } from "lucide-react";

interface CountdownTimerProps {
  expiryTimestamp: Date;
  onExpire: () => void;
}

export default function CountdownTimer({ expiryTimestamp, onExpire }: CountdownTimerProps) {
  const [timeLeft, setTimeLeft] = useState({ minutes: 0, seconds: 0 });

  useEffect(() => {
    if (!expiryTimestamp) return;
    const interval = setInterval(() => {
      const now = new Date().getTime();
      const distance = expiryTimestamp.getTime() - now;

      if (distance < 0) {
        clearInterval(interval);
        onExpire();
        setTimeLeft({ minutes: 0, seconds: 0 });
        return;
      }

      const minutes = Math.floor((distance % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((distance % (1000 * 60)) / 1000);

      setTimeLeft({ minutes, seconds });
    }, 1000);

    return () => clearInterval(interval);
  }, [expiryTimestamp, onExpire]);

  return (
    <div className="flex items-center gap-2 font-code text-lg text-secondary">
      <Timer className="w-5 h-5" />
      <span>
        {String(timeLeft.minutes).padStart(2, "0")}:
        {String(timeLeft.seconds).padStart(2, "0")}
      </span>
    </div>
  );
}
