
"use client";

import { useEffect, useState } from 'react';
import { Button } from './ui/button';
import Link from 'next/link';

interface LocalizedButtonsProps {
    context: 'support' | 'extend';
}

export function LocalizedButtons({ context }: LocalizedButtonsProps) {
    const [isIndia, setIsIndia] = useState(false);

    useEffect(() => {
        // This effect runs only on the client-side
        if (navigator.language.startsWith('en-IN')) {
            setIsIndia(true);
        }
    }, []);

    const upiId = "your-gpay-id@okicici"; // Replace with your actual UPI ID
    
    if (context === 'support') {
        const upiUrl = `upi://pay?pa=${upiId}&pn=Vellala%20Creations&am=30&cu=INR&tn=Support%20Ghost%20N%20Seek`;
        return (
            <div className="flex gap-2 mt-2">
                {isIndia ? (
                     <Link href={upiUrl} target="_blank" rel="noopener noreferrer">
                        <Button className="bg-gradient-to-r from-blue-500 to-cyan-500 text-white rounded-full">Support (₹30)</Button>
                     </Link>
                ) : (
                    <Link href="https://paypal.me/VellalaCreations" target="_blank" rel="noopener noreferrer">
                        <Button className="bg-gradient-to-r from-pink-500 to-rose-500 text-white rounded-full">Support ($0.99)</Button>
                    </Link>
                )}
            </div>
        );
    }

    if (context === 'extend') {
        const upiUrl = `upi://pay?pa=${upiId}&pn=Vellala%20Creations&am=30&cu=INR&tn=Extend%20Chat`;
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

    return null;
}
