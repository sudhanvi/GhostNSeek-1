
"use client";

import { useState } from 'react';
import Link from 'next/link';
import { Button, buttonVariants } from './ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from './ui/dropdown-menu';
import { ChevronDown, CreditCard, ShoppingCart, Heart, Album } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { VariantProps } from 'class-variance-authority';

type Currency = 'USD' | 'EUR' | 'INR';

interface PaymentInfo {
    label: string;
    url: string;
}

const upiId = "sudhanvi.vellala-2@okhdfcbank";
const paypalBaseUrl = "https://paypal.me/VellalaCreations";

const paymentOptions: Record<string, Record<Currency, PaymentInfo>> = {
    support: {
        USD: { label: '$1.99', url: `${paypalBaseUrl}/1.99` },
        EUR: { label: '€1.99', url: `${paypalBaseUrl}/1.99EUR` },
        INR: { label: '₹50', url: `upi://pay?pa=${upiId}&pn=GhostNSeek&am=50&cu=INR&tn=Support%20Ghost%20N%20Seek` },
    },
    extend: {
        USD: { label: '$0.99', url: `${paypalBaseUrl}/0.99` },
        EUR: { label: '€0.99', url: `${paypalBaseUrl}/0.99EUR` },
        INR: { label: '₹30', url: `upi://pay?pa=${upiId}&pn=GhostNSeek&am=30&cu=INR&tn=Extend%20Chat` },
    },
    nft: {
        USD: { label: '$4.99', url: `${paypalBaseUrl}/4.99` },
        EUR: { label: '€4.99', url: `${paypalBaseUrl}/4.99EUR` },
        INR: { label: '₹250', url: `upi://pay?pa=${upiId}&pn=GhostNSeek&am=250&cu=INR&tn=Generate%20NFT%20Art` },
    },
    audio: {
        USD: { label: '$2.99', url: `${paypalBaseUrl}/2.99` },
        EUR: { label: '€2.99', url: `${paypalBaseUrl}/2.99EUR` },
        INR: { label: '₹150', url: `upi://pay?pa=${upiId}&pn=GhostNSeek&am=150&cu=INR&tn=Generate%20Audio%20Memory` },
    }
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
        text: 'Generate NFT Art',
        icon: ShoppingCart,
        variant: 'outline',
        className: 'border-primary text-primary bg-transparent rounded-full hover:bg-primary hover:text-white'
    },
    audio: {
        text: 'Generate Audio Memory',
        icon: Album,
        variant: 'default',
        className: 'bg-gradient-to-r from-primary to-secondary text-white rounded-full'
    }
};

interface PaymentButtonProps extends VariantProps<typeof buttonVariants> {
    context: 'support' | 'extend' | 'nft' | 'audio';
}

export function PaymentButton({ context, size, className }: PaymentButtonProps) {
    const [selectedCurrency, setSelectedCurrency] = useState<Currency>('USD');
    const config = contextConfig[context];
    const paymentInfo = paymentOptions[context][selectedCurrency];

    const Icon = config.icon;

    return (
        <div className={cn("flex w-full", className)}>
            <Link href={paymentInfo.url} target="_blank" rel="noopener noreferrer" className="flex-grow">
                 <Button size={size} className={cn(config.className, "rounded-r-none border-r-0 w-full")}>
                    <Icon className="mr-2" />
                    {config.text} ({paymentInfo.label})
                </Button>
            </Link>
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
                </DropdownMenuContent>
            </DropdownMenu>
        </div>
    );
}
