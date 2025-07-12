
"use client";

import { useEffect, useState } from 'react';
import { Button } from './ui/button';
import Link from 'next/link';

interface LocalizedButtonsProps {
    context: 'support' | 'extend' | 'nft';
}

export function LocalizedButtons({ context }: LocalizedButtonsProps) {
    const [isIndia, setIsIndia] = useState(false);

    useEffect(() => {
        // This effect runs only on the client-side
        if (typeof window !== 'undefined' && navigator.language.startsWith('en-IN')) {
            setIsIndia(true);
        }
    }, []);

    const upiId = "sudhanvi.vellala-2@okhdfcbank"; 

    const getUpiUrl = (amount: number, note: string) => `upi://pay?pa=${upiId}&pn=GhostNSeek&am=${amount}&cu=INR&tn=${encodeURIComponent(note)}`;

    if (context === 'support') {
        const upiUrl = getUpiUrl(50, 'Support Ghost N Seek');
        return (
            <div className="flex gap-2 mt-2">
                {isIndia ? (
                     <Link href={upiUrl} target="_blank" rel="noopener noreferrer">
                        <Button className="bg-gradient-to-r from-blue-500 to-cyan-500 text-white rounded-full">Support (₹50)</Button>
                     </Link>
                ) : (
                    <Link href="https://paypal.me/VellalaCreations/1.99" target="_blank" rel="noopener noreferrer">
                        <Button className="bg-gradient-to-r from-pink-500 to-rose-500 text-white rounded-full">Support ($1.99)</Button>
                    </Link>
                )}
            </div>
        );
    }

    if (context === 'extend') {
        const upiUrl = getUpiUrl(30, 'Extend Chat');
        return (
            <>
                <Button size="sm" className="bg-gradient-to-r from-primary to-purple-700 rounded-full text-xs" disabled>+3m</Button>
                {isIndia ? (
                     <Link href={upiUrl} target="_blank" rel="noopener noreferrer">
                        <Button size="sm" className="bg-gradient-to-r from-secondary to-pink-700 rounded-full text-xs">Extend (₹30)</Button>
                     </Link>
                ) : (
                    <Link href="https://paypal.me/VellalaCreations/0.99" target="_blank" rel="noopener noreferrer">
                        <Button size="sm" className="bg-gradient-to-r from-secondary to-pink-700 rounded-full text-xs">Extend ($0.99)</Button>
                    </Link>
                )}
            </>
        )
    }

    if (context === 'nft') {
         const upiUrl = getUpiUrl(250, 'Generate NFT Art');
        return (
             <>
                {isIndia ? (
                     <Link href={upiUrl} target="_blank" rel="noopener noreferrer">
                        <Button variant="outline" className="border-primary text-primary bg-transparent rounded-full hover:bg-primary hover:text-white">Generate NFT Art (₹250)</Button>
                     </Link>
                ) : (
                    <Link href="https://paypal.me/VellalaCreations/4.99" target="_blank" rel="noopener noreferrer">
                         <Button variant="outline" className="border-primary text-primary bg-transparent rounded-full hover:bg-primary hover:text-white">Generate NFT Art ($4.99)</Button>
                    </Link>
                )}
            </>
        )
    }


    return null;
}
