
"use client";

import { useState } from 'react';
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

const upiId = "ghostnseek@ybl";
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
        INR: { label: '₹20', url: `upi://pay?pa=${upiId}&pn=GhostNSeek&am=20&cu=INR&tn=Extend%20Chat`, amount: 20, description: 'Extend Chat for 3 mins' },
        GBP: { label: '£0.69', url: `${paypalBaseUrl}/0.69GBP` },
        AUD: { label: 'A$0.69', url: `${paypalBaseUrl}/0.69AUD` },
    },
    nft: {
        USD: { label: '$0.89', url: `${paypalBaseUrl}/0.89USD` },
        EUR: { label: '€0.89', url: `${paypalBaseUrl}/0.89EUR` },
        INR: { label: '₹30', url: `upi://pay?pa=${upiId}&pn=GhostNSeek&am=30&cu=INR&tn=Generate%20Digital%20Echo`, amount: 30, description: 'Generate Your Digital Echo' },
        GBP: { label: '£0.89', url: `${paypalBaseUrl}/0.89GBP` },
        AUD: { label: 'A$0.89', url: `${paypalBaseUrl}/0.89AUD` },
    },
};

const contextConfig = {
    support: {
        text: 'Support Developer',
        icon: Heart,
        variant: 'default',
        className: 'bg-gradient-to-r from-pink-500 to-rose-500 text-white'
    },
    extend: {
        text: 'Extend Chat (+3m)',
        icon: CreditCard,
        variant: 'default',
        className: 'bg-gradient-to-r from-secondary to-pink-700 text-white'
    },
    nft: {
        text: 'Generate NFT Art',
        icon: ShoppingCart,
        variant: 'default',
        className: 'bg-gradient-to-r from-primary to-purple-600 text-white'
    },
};

interface PaymentButtonProps extends Omit<React.ComponentPropsWithoutRef<typeof Button>, 'context'> {
    context: 'support' | 'extend' | 'nft';
    size?: 'default' | 'sm' | 'lg' | 'icon' | null;
    onPaymentSuccess?: () => void;
}


export const PaymentButton = React.forwardRef<HTMLDivElement, PaymentButtonProps>(
    ({ context, size, className, onPaymentSuccess, ...props }, ref) => {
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
            // Opening a payment URL is not proof of payment. Entitlements are granted only by verified server webhooks.
        }
    };
    
    const handleQrClose = (paid: boolean) => {
      setIsQrVisible(false);
      // The QR dialog can be dismissed by anyone; never treat this callback as proof of payment.
    }

    return (
        <>
            <div className={cn("flex w-full", className)} ref={ref}>
                <Button 
                    size={size || 'default'} 
                    className={cn(config.className, "rounded-r-none border-r-0 w-full")} 
                    onClick={handlePayment}
                    {...props}
                >
                    <Icon className="mr-2" />
                    {config.text} ({paymentInfo.label})
                </Button>
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <Button 
                            size={size || 'default'} 
                            className={cn(config.className, "rounded-l-none px-2")}
                            disabled={props.disabled}
                        >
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
                    setIsOpen={handleQrClose}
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
