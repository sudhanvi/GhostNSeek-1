"use client";

import { useState } from "react";
import React from "react";
import { ChevronDown, Heart } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "./ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "./ui/dropdown-menu";
import { UpiQrCodeDialog } from "./upi-qrcode-dialog";

type Currency = "USD" | "EUR" | "INR" | "GBP" | "AUD";

interface PaymentInfo {
  label: string;
  url: string;
  amount?: number;
  description?: string;
}

const upiId = "ghostnseek@ybl";
const paypalBaseUrl = "https://paypal.me/VellalaCreations";

const paymentOptions: Record<Currency, PaymentInfo> = {
  USD: { label: "Choose Amount", url: paypalBaseUrl },
  EUR: { label: "Choose Amount", url: paypalBaseUrl },
  INR: {
    label: "Choose Amount",
    url: `upi://pay?pa=${upiId}&pn=GhostNSeek&cu=INR&tn=Support%20Ghost%20N%20Seek`,
    description: "Support Ghost N Seek",
  },
  GBP: { label: "Choose Amount", url: paypalBaseUrl },
  AUD: { label: "Choose Amount", url: paypalBaseUrl },
};

interface PaymentButtonProps extends Omit<React.ComponentPropsWithoutRef<typeof Button>, "context"> {
  context: "support";
  size?: "default" | "sm" | "lg" | "icon" | null;
}

export const PaymentButton = React.forwardRef<HTMLDivElement, PaymentButtonProps>(
  ({ size, className, ...props }, ref) => {
    const [selectedCurrency, setSelectedCurrency] = useState<Currency>("USD");
    const [isQrVisible, setIsQrVisible] = useState(false);
    const paymentInfo = paymentOptions[selectedCurrency];

    const handlePayment = () => {
      if (selectedCurrency === "INR") {
        setIsQrVisible(true);
        return;
      }
      window.open(paymentInfo.url, "_blank", "noopener,noreferrer");
    };

    return (
      <>
        <div className={cn("flex w-full", className)} ref={ref}>
          <Button
            size={size || "default"}
            className="w-full rounded-r-none border-r-0 bg-gradient-to-r from-pink-500 to-rose-500 text-white"
            onClick={handlePayment}
            {...props}
          >
            <Heart className="mr-2" />
            Support Developer ({paymentInfo.label})
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                size={size || "default"}
                className="rounded-l-none px-2 bg-gradient-to-r from-pink-500 to-rose-500 text-white"
                disabled={props.disabled}
                aria-label="Select support currency"
              >
                <ChevronDown />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem onSelect={() => setSelectedCurrency("USD")}>USD ($)</DropdownMenuItem>
              <DropdownMenuItem onSelect={() => setSelectedCurrency("EUR")}>EUR (€)</DropdownMenuItem>
              <DropdownMenuItem onSelect={() => setSelectedCurrency("INR")}>INR (₹)</DropdownMenuItem>
              <DropdownMenuItem onSelect={() => setSelectedCurrency("GBP")}>GBP (£)</DropdownMenuItem>
              <DropdownMenuItem onSelect={() => setSelectedCurrency("AUD")}>AUD (A$)</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        {selectedCurrency === "INR" && (
          <UpiQrCodeDialog
            isOpen={isQrVisible}
            setIsOpen={setIsQrVisible}
            upiString={paymentInfo.url}
            amount={paymentInfo.amount}
            description={paymentInfo.description}
            upiId={upiId}
          />
        )}
      </>
    );
  }
);
PaymentButton.displayName = "PaymentButton";
