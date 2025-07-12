import { getClueCardData } from "@/actions/chat-actions";
import { AdPlaceholder } from "@/components/ad-placeholder";
import { ClueCard } from "@/components/clue/clue-card";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { notFound } from "next/navigation";

export default async function ClueCardPage({ params }: { params: { lobbyId: string } }) {
  const { lobbyId } = params;
  let clueData;
  try {
    clueData = await getClueCardData(lobbyId);
  } catch (error) {
    console.error(error);
    notFound();
  }

  if (!clueData) {
     return <div className="text-center p-8">Generating your clue card... please wait.</div>
  }

  const upiId = "your-upi-id@okhdfcbank"; // Replace with your actual UPI ID
  const upiUrl = `upi://pay?pa=${upiId}&pn=Vellala%20Creations&am=100&cu=INR&tn=Support%20Ghost%20N%20Seek`;


  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4">
      <div className="absolute top-4 w-full flex justify-center">
         <AdPlaceholder width={728} height={90} className="md:flex" />
         <AdPlaceholder width={320} height={50} className="md:hidden" />
      </div>

      <ClueCard {...clueData} />
      
      <div className="mt-8 flex flex-col items-center gap-4">
        <div className="flex gap-4">
            <Button className="bg-gradient-to-r from-primary to-secondary text-white rounded-full shadow-lg">Share Clue Card</Button>
            <Button variant="outline" className="border-primary text-primary bg-transparent rounded-full hover:bg-primary hover:text-white">Generate NFT Art</Button>
        </div>
        
        <div className="text-center mt-4">
            <p className="text-sm text-white/70">Enjoying Ghost N Seek?</p>
            <div className="flex gap-2 mt-2">
              <Link href="https://paypal.me/VellalaCreations" target="_blank" rel="noopener noreferrer">
                <Button className="bg-gradient-to-r from-pink-500 to-rose-500 text-white rounded-full">Support via PayPal</Button>
              </Link>
              <Link href={upiUrl} target="_blank" rel="noopener noreferrer">
                <Button className="bg-gradient-to-r from-blue-500 to-cyan-500 text-white rounded-full">Pay with UPI</Button>
              </Link>
            </div>
        </div>

        <div className="mt-4">
            <Link href="/">
                <Button variant="ghost" className="text-white/70 hover:text-white">Find Another Ghost</Button>
            </Link>
        </div>

        <div className="mt-8">
            <AdPlaceholder width={300} height={250} className="md:flex" />
        </div>

      </div>
    </div>
  );
}
