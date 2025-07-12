"use client";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Check } from "lucide-react";
import { GhostIcon } from "../icons";

interface ClueCardProps {
  uniqueCode: string;
  tags: string[];
  bulletPoints: string[];
  generatedAt: string;
}

export function ClueCard({ uniqueCode, tags, bulletPoints, generatedAt }: ClueCardProps) {
  const formattedDate = new Date(generatedAt).toLocaleString();

  return (
    <div className="w-full max-w-lg aspect-square lg:aspect-[2/3] p-2">
      <Card 
        className="w-full h-full flex flex-col bg-cover bg-center text-white rounded-3xl shadow-2xl shadow-purple-900/50"
        style={{backgroundImage: 'url(https://placehold.co/1080x1620.png)', backgroundBlendMode: 'overlay'}}
        data-ai-hint="spooky gradient"
      >
        <div className="w-full h-full flex flex-col bg-black/60 backdrop-blur-sm rounded-3xl p-6 md:p-10 relative">
          <CardHeader>
            <div className="flex items-center gap-2 text-primary">
                <GhostIcon className="w-8 h-8"/>
                <span className="font-headline text-3xl">Clue Card</span>
            </div>
            <CardTitle className="font-code text-2xl text-secondary pt-2">{uniqueCode}</CardTitle>
          </CardHeader>

          <CardContent className="flex-grow space-y-6">
            <div className="flex flex-wrap gap-2">
              {tags.map((tag, index) => (
                <Badge key={index} className="bg-primary/80 border-primary text-white font-headline text-lg px-4 py-1">
                  {tag}
                </Badge>
              ))}
            </div>
            <ul className="space-y-3">
              {bulletPoints.map((point, index) => (
                <li key={index} className="flex items-start gap-3">
                  <Check className="w-5 h-5 mt-1 text-secondary flex-shrink-0" />
                  <span className="font-body text-base">{point}</span>
                </li>
              ))}
            </ul>
          </CardContent>

          <CardFooter className="text-xs text-white/50 justify-self-end">
            Generated At: {formattedDate}
          </CardFooter>
          <div className="absolute inset-0 rounded-3xl border border-white/10 pointer-events-none vignette"></div>
        </div>
        <style jsx>{`
            .vignette {
                box-shadow: inset 0 0 80px 40px rgba(0,0,0,0.7);
            }
        `}</style>
      </Card>
    </div>
  );
}
