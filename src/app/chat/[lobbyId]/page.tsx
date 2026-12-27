
"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useApp } from "@/components/app-providers";
import { useLobby, Message } from "@/hooks/use-lobby";
import { sendMessage, endChat as endChatAction, extendChat } from "@/actions/chat-actions";
import { auth } from "@/lib/firebase";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Loader2, Send, Timer, X } from "lucide-react";
import CountdownTimer from "@/components/chat/countdown-timer";
import { GhostIcon } from "@/components/icons";
import { PaymentButton } from "@/components/payment-button";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";

function ChatMessage({ message, isCurrentUser }: { message: Message, isCurrentUser: boolean }) {
  return (
    <div className={`flex items-end gap-2 animate-in fade-in slide-in-from-bottom-4 duration-500 ${isCurrentUser ? "justify-end" : "justify-start"}`}>
      <div className={`max-w-xs md:max-w-md p-3 rounded-2xl ${isCurrentUser ? "bg-primary rounded-br-none" : "bg-gray-700 rounded-bl-none"}`}>
        <p className="text-sm">{message.text}</p>
      </div>
    </div>
  );
}

export default function ChatPage() {
    const { user } = useApp();
    const router = useRouter();
    const params = useParams();
    const lobbyId = params.lobbyId as string;

    const { lobby, messages, loading } = useLobby(lobbyId);
    const [message, setMessage] = useState("");
    const [isSending, setIsSending] = useState(false);
    const [isExtendPromptOpen, setIsExtendPromptOpen] = useState(false);

    const scrollAreaRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);
    const { toast } = useToast();

    const isPartnerConnected = lobby?.status === 'active';
    const currentUserId = user?.uid;

    useEffect(() => {
        const viewport = scrollAreaRef.current?.querySelector('div[data-radix-scroll-area-viewport]');
        if (viewport) {
            viewport.scrollTop = viewport.scrollHeight;
        }
    }, [messages]);

    useEffect(() => {
        if (isPartnerConnected && inputRef.current) {
            inputRef.current.focus();
        }
    }, [isPartnerConnected]);
    
    const handleEndChat = async () => {
        if (!auth.currentUser) return;
        try {
            await endChatAction(await auth.currentUser.getIdToken(), lobbyId);
            router.push(`/craft/${lobbyId}`);
        } catch (error) {
            console.error("Failed to end chat", error);
            toast({ variant: "destructive", title: "Could not end chat", description: "Please try again." });
        }
    };

    const handleSendMessage = async (e: FormEvent) => {
        e.preventDefault();
        if (!message.trim() || !lobbyId || isSending || !auth.currentUser) return;
        
        const textToSend = message;
        setMessage(""); // Clear input immediately for better UX
        setIsSending(true);

        try {
            const idToken = await auth.currentUser.getIdToken();
            const result = await sendMessage(idToken, lobbyId, textToSend);
            if (!result.success) {
                setMessage(textToSend);
                const descriptions: Record<string, string> = {
                    blocked: "Your message was blocked by our content filter.",
                    invalid: "Messages must contain 1–500 characters.",
                    closed: "This chat has ended.",
                    rate_limited: "You are sending messages too quickly. Please slow down.",
                };
                toast({
                    variant: "destructive",
                    title: result.reason === "blocked" ? "Message blocked" : "Message not sent",
                    description: descriptions[result.reason] ?? "Please try again.",
                });
            }
        } catch (error) {
            console.error("Failed to send message", error);
            setMessage(textToSend); // Restore message on error
            toast({
                variant: "destructive",
                title: "Error",
                description: "Could not send message.",
            });
        } finally {
            setIsSending(false);
            requestAnimationFrame(() => {
                inputRef.current?.focus();
            });
        }
    };

    const handleExtendChat = async () => {
      // The existing payment handoff is not a verified payment signal.
      // Do not extend the chat until a provider webhook grants an entitlement.
      toast({
        variant: "destructive",
        title: "Payment verification unavailable",
        description: "Chat extensions are disabled until server-side payment verification is configured.",
      });
      setIsExtendPromptOpen(false);
    };


    if (loading || !currentUserId) {
        return (
            <div className="flex flex-col items-center justify-center min-h-screen">
                <Loader2 className="w-12 h-12 animate-spin text-primary" />
                <p className="mt-4 text-lg">Loading Chat...</p>
            </div>
        );
    }
    
    return (
        <div className="min-h-screen flex flex-col items-center justify-center p-4 bg-background">
            <AlertDialog open={isExtendPromptOpen} onOpenChange={setIsExtendPromptOpen}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                    <AlertDialogTitle>Time is running out!</AlertDialogTitle>
                    <AlertDialogDescription>
                        Would you like to extend the chat for another 3 minutes?
                    </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter className="gap-2 sm:gap-0">
                        <Button variant="destructive" onClick={handleEndChat}>End Now</Button>
                        <PaymentButton context="extend" onPaymentSuccess={handleExtendChat} />
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>

            <div className="w-full max-w-2xl h-[90vh] flex flex-col bg-black/70 backdrop-blur-sm border-purple-500/50 text-white rounded-xl shadow-2xl shadow-purple-900/50">
                <header className="flex-shrink-0 p-3 border-b border-white/20">
                    <h1 className="text-xl font-headline text-center mb-2">
                        {isPartnerConnected ? "Partner Connected!" : "Waiting for partner..."}
                    </h1>
                    <div className="flex items-center justify-between">
                        {lobby?.endsAt && isPartnerConnected ? (
                            <CountdownTimer 
                                expiryTimestamp={lobby.endsAt} 
                                onExpire={handleEndChat} 
                                onPromptExtend={() => setIsExtendPromptOpen(true)}
                            />
                        ) : (
                            <div className="flex items-center gap-2 font-code text-primary"><Timer className="w-4 h-4" /> 03:00</div>
                        )}
                        <Button size="sm" variant="destructive" className="rounded-full text-xs" onClick={handleEndChat}><X className="w-4 h-4 mr-1" /> End Chat</Button>
                    </div>
                </header>
                
                <main className="flex-grow flex flex-col min-h-0">
                    <ScrollArea className="flex-grow p-4" ref={scrollAreaRef}>
                        {!isPartnerConnected && (
                            <div className="flex flex-col items-center justify-center h-full text-center">
                                <GhostIcon className="w-16 h-16 animate-pulse" />
                                <p className="mt-4 font-headline text-2xl">Seeking another spirit...</p>
                                <p className="text-white/70">Please wait a moment.</p>
                            </div>
                        )}
                        {isPartnerConnected && messages.length === 0 && (
                            <div className="text-center text-white/70 py-4">Partner connected! Say hi 👻</div>
                        )}
                        <div className="flex flex-col gap-3">
                            {messages.map((msg) => (
                                <ChatMessage key={msg.id} message={msg} isCurrentUser={msg.senderId === currentUserId} />
                            ))}
                        </div>
                    </ScrollArea>
                </main>

                <footer className="flex-shrink-0 p-4 border-t border-white/20">
                    <form onSubmit={handleSendMessage} className="w-full flex gap-2">
                        <Input
                            ref={inputRef}
                            type="text"
                            placeholder={isPartnerConnected ? "Type your message..." : "Waiting for partner to connect..."}
                            value={message}
                            onChange={(e) => setMessage(e.target.value)}
                            disabled={!isPartnerConnected || isSending}
                            className="bg-white/10 border-white/30 rounded-full focus:ring-secondary"
                        />
                        <Button type="submit" disabled={!isPartnerConnected || !message.trim() || isSending} className="rounded-full bg-secondary hover:bg-secondary/80">
                            {isSending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                        </Button>
                    </form>
                </footer>
            </div>
        </div>
    );
}
