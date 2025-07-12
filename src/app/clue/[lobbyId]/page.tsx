
import { getClueCardData } from "@/actions/chat-actions";
import { AdPlaceholder } from "@/components/ad-placeholder";
import { ClueCard } from "@/components/clue/clue-card";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PaymentButton } from "@/components/payment-button";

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

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4">
      <div className="absolute top-4 w-full flex justify-center">
         <AdPlaceholder width={728} height={90} className="hidden md:flex" />
         <AdPlaceholder width={320} height={50} className="md:hidden" />
      </div>

      <ClueCard {...clueData} />
      
      <div className="mt-8 flex flex-col items-center gap-4 w-full max-w-lg">
        <div className="flex flex-col sm:flex-row gap-4 w-full">
            <Button className="bg-gradient-to-r from-primary to-secondary text-white rounded-full shadow-lg flex-1">Share Clue Card</Button>
            <Link href={`/nft/${lobbyId}`} className="flex-1">
              <PaymentButton context="nft" />
            </Link>
        </div>
        
        <div className="text-center mt-4 p-4 rounded-lg bg-black/20 w-full">
            <p className="text-sm text-white/70 mb-2">Enjoying Ghost N Seek?</p>
            <PaymentButton context="support" />
        </div>

        <div className="mt-4">
            <Link href="/">
                <Button variant="ghost" className="text-white/70 hover:text-white">Find Another Ghost</Button>
            </Link>
        </div>

        <div className="mt-8">
            <AdPlaceholder width={300} height={250} />
        </div>

      </div>
    </div>
  );
}
