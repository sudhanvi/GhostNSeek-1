
"use client";

import { useState } from 'react';
import Link from 'next/link';
import { Button, buttonVariants } from './ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from './ui/dropdown-menu';
import { ChevronDown, CreditCard, ShoppingCart, Heart } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { VariantProps } from 'class-variance-authority';
import { UpiQrCodeDialog } from './upi-qrcode-dialog';
import React from 'react';

type Currency = 'USD' | 'EUR' | 'INR' | 'GBP' | 'AUD';

interface PaymentInfo {
    label: string;
    url: string;
    amount?: number;
    description?: string;
}

const upiId = "sudhanvi.vellala-2@okhdfcbank";
const paypalBaseUrl = "https://paypal.me/VellalaCreations";

const paymentOptions: Record<string, Record<Currency, PaymentInfo>> = {
    support: {
        USD: { label: 'Choose Amount', url: paypalBaseUrl },
        EUR: { label: 'Choose Amount', url: paypalBaseUrl },
        INR: { label: 'Choose Amount', url: `upi://pay?pa=${upiId}&pn=GhostNSeek&cu=INR&tn=Support%20Ghost%20N%20Seek`, description: 'Support Ghost N Seek' },
        GBP: { label: 'Choose Amount', url: paypalBaseUrl },
        AUD: { label: 'Choose Amount', url: paypalBaseUrl },
    },
    extend: {
        USD: { label: '$0.69', url: `${paypalBaseUrl}/0.69USD` },
        EUR: { label: '€0.69', url: `${paypalBaseUrl}/0.69EUR` },
        INR: { label: '₹20', url: `upi://pay?pa=${upiId}&pn=GhostNSeek&am=20&cu=INR&tn=Extend%20Chat`, amount: 20, description: 'Extend Chat' },
        GBP: { label: '£0.69', url: `${paypalBaseUrl}/0.69GBP` },
        AUD: { label: 'A$0.69', url: `${paypalBaseUrl}/0.69AUD` },
    },
    nft: {
        USD: { label: '$0.89', url: `${paypalBaseUrl}/0.89USD` },
        EUR: { label: '€0.89', url: `${paypalBaseUrl}/0.89EUR` },
        INR: { label: '₹30', url: `upi://pay?pa=${upiId}&pn=GhostNSeek&am=30&cu=INR&tn=Generate%20NFT%20Art`, amount: 30, description: 'View Your NFT Art' },
        GBP: { label: '£0.89', url: `${paypalBaseUrl}/0.89GBP` },
        AUD: { label: 'A$0.89', url: `${paypalBaseUrl}/0.89AUD` },
    },
};

const contextConfig = {
    support: {
        text: 'Support Developer',
        icon: Heart,
        variant: 'default',
        className: 'bg-gradient-to-r from-pink-500 to-rose-500 text-white rounded-full'
    },
    extend: {
        text: 'Extend Chat',
        icon: CreditCard,
        variant: 'default',
        className: 'bg-gradient-to-r from-secondary to-pink-700 text-white rounded-full'
    },
    nft: {
        text: 'Pay to View Art',
        icon: ShoppingCart,
        variant: 'outline',
        className: 'border-primary text-primary bg-transparent rounded-full hover:bg-primary hover:text-white'
    },
};

interface PaymentButtonProps extends React.ComponentPropsWithoutRef<'div'>, VariantProps<typeof buttonVariants> {
    context: 'support' | 'extend' | 'nft';
    onPaymentInitiated?: () => void;
}

export const PaymentButton = React.forwardRef<HTMLDivElement, PaymentButtonProps>(
    ({ context, size, className, onPaymentInitiated, ...props }, ref) => {
    const [selectedCurrency, setSelectedCurrency] = useState<Currency>('USD');
    const [isQrVisible, setIsQrVisible] = useState(false);
    const config = contextConfig[context];
    const paymentInfo = paymentOptions[context][selectedCurrency];

    const Icon = config.icon;

    const handlePayment = () => {
        if (selectedCurrency === 'INR') {
            setIsQrVisible(true);
        } else {
            window.open(paymentInfo.url, '_blank', 'noopener,noreferrer');
        }
        if (onPaymentInitiated) {
            onPaymentInitiated();
        }
    };

    return (
        <>
            <div className={cn("flex w-full", className)} ref={ref} {...props}>
                <Button size={size} className={cn(config.className, "rounded-r-none border-r-0 w-full")} onClick={handlePayment}>
                    <Icon className="mr-2" />
                    {config.text} ({paymentInfo.label})
                </Button>
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <Button size={size} className={cn(config.className, "rounded-l-none px-2")}>
                            <ChevronDown />
                        </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent>
                        <DropdownMenuItem onSelect={() => setSelectedCurrency('USD')}>USD ($)</DropdownMenuItem>
                        <DropdownMenuItem onSelect={() => setSelectedCurrency('EUR')}>EUR (€)</DropdownMenuItem>
                        <DropdownMenuItem onSelect={() => setSelectedCurrency('INR')}>INR (₹)</DropdownMenuItem>
                        <DropdownMenuItem onSelect={() => setSelectedCurrency('GBP')}>GBP (£)</DropdownMenuItem>
                        <DropdownMenuItem onSelect={() => setSelectedCurrency('AUD')}>AUD (A$)</DropdownMenuItem>
                    </DropdownMenuContent>
                </DropdownMenu>
            </div>
            {selectedCurrency === 'INR' && (
                 <UpiQrCodeDialog 
                    isOpen={isQrVisible}
                    setIsOpen={(isOpen) => {
                        setIsQrVisible(isOpen);
                        if (!isOpen && onPaymentInitiated) {
                            onPaymentInitiated();
                        }
                    }}
                    upiString={paymentInfo.url}
                    amount={paymentInfo.amount}
                    description={paymentInfo.description}
                    upiId={upiId}
                 />
            )}
        </>
    );
});
PaymentButton.displayName = 'PaymentButton';
