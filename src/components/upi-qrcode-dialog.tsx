
"use client";

import QRCode from 'qrcode.react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from './ui/button';

interface UpiQrCodeDialogProps {
    isOpen: boolean;
    setIsOpen: (paid: boolean) => void;
    upiString: string;
    amount?: number;
    description?: string;
    upiId: string;
}

export function UpiQrCodeDialog({ isOpen, setIsOpen, upiString, amount, description, upiId }: UpiQrCodeDialogProps) {

    return (
        <Dialog open={isOpen} onOpenChange={(open) => !open && setIsOpen(false)}>
            <DialogContent className="sm:max-w-md bg-white text-black">
                <DialogHeader>
                    <DialogTitle className="text-2xl text-center font-bold">Scan to Pay with any UPI App</DialogTitle>
                    <DialogDescription className="text-center">
                        {description} (Works with GPay, PhonePe, Paytm, etc.)
                    </DialogDescription>
                </DialogHeader>
                <div className="flex flex-col items-center justify-center p-4 gap-4">
                    <div className="p-4 bg-white border-4 border-black rounded-lg">
                       <QRCode value={upiString} size={200} />
                    </div>
                    {amount && <p className="text-3xl font-bold">₹{amount}</p>}
                    <div className='text-center'>
                        <p className="text-sm">Or pay to UPI ID:</p>
                        <p className="font-mono bg-gray-100 px-2 py-1 rounded">{upiId}</p>
                    </div>
                </div>
                 <DialogFooter>
                    <Button onClick={() => setIsOpen(true)} className="w-full bg-primary text-white hover:bg-primary/90">I Have Paid</Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    )
}
