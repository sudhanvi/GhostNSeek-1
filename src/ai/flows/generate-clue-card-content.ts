
'use server';
/**
 * @fileOverview Generates the content for two personalized clue cards based on a chat transcript.
 *
 * - generateClueCardContent - A function that generates the clue card content for both participants.
 * - GenerateClueCardContentInput - The input type.
 * - GenerateClueCardContentOutput - The return type.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

export type GenerateClueCardContentInput = z.infer<typeof GenerateClueCardContentInputSchema>;
const GenerateClueCardContentInputSchema = z.object({
  transcript: z.array(z.string()).describe('The chat transcript, with each line prefixed by "User 1: " or "User 2: ".'),
});

const ClueSetSchema = z.object({
    uniqueCode: z.string().describe('A unique code for the clue card, e.g., #GH-12345. It must be different for each participant.'),
    tags: z.array(z.string()).describe('3-5 relevant tags summarizing the other user\'s personality or key topics they discussed.'),
    bulletPoints: z.array(z.string()).describe('3-5 concise bullet points about the other user\'s interests, memorable quotes, or unique details they shared. These are clues to find them.'),
});

export type GenerateClueCardContentOutput = z.infer<typeof GenerateClueCardContentOutputSchema>;
const GenerateClueCardContentOutputSchema = z.object({
  participant1Clues: ClueSetSchema.describe('The set of clues for Participant 1 to find Participant 2.'),
  participant2Clues: ClueSetSchema.describe('The set of clues for Participant 2 to find Participant 1.'),
});

export async function generateClueCardContent(input: GenerateClueCardContentInput): Promise<GenerateClueCardContentOutput> {
  return generateClueCardContentFlow(input);
}

const prompt = ai.definePrompt({
  name: 'generatePersonalizedClueCardsPrompt',
  input: {schema: GenerateClueCardContentInputSchema},
  output: {schema: GenerateClueCardContentOutputSchema},
  prompt: `You are an expert clue-writer for a game called "Ghost N Seek" where two anonymous strangers chat and then get clues to find each other.
Your task is to analyze a chat transcript between "User 1" and "User 2". Based on the transcript, you will create TWO separate sets of clues.

- The first set is for User 1. It must contain clues ONLY about User 2.
- The second set is for User 2. It must contain clues ONLY about User 1.

For each set of clues, you MUST:
1.  Generate a completely unique code starting with #GH- followed by 5 random digits. The codes for each user must be different.
2.  Extract 3-5 tags about the OTHER person. Focus on personality, strong interests, or the vibe they gave off.
3.  Write 3-5 bullet points that are specific, memorable clues about the OTHER person. Use entity recognition to pull out their specific hobbies, favorites (books, movies, music), or unique opinions they shared. The goal is to create clues that are like inside jokes or memorable facts that only the other person would recognize.

**Example:** If User 2 mentioned they love "dystopian sci-fi novels" and "learning to bake sourdough," those are perfect clues for User 1's card.

Do NOT mix information. User 1's card is a profile of User 2, and User 2's card is a profile of User 1.

Transcript:
{{#each transcript}}
{{this}}
{{/each}}

Produce the output in the required JSON format.
  `,
  config: {
    safetySettings: [
      { category: 'HARM_CATEGORY_HATE_SPEECH', threshold: 'BLOCK_ONLY_HIGH' },
      { category: 'HARM_CATEGORY_DANGEROUS_CONTENT', threshold: 'BLOCK_MEDIUM_AND_ABOVE' },
      { category: 'HARM_CATEGORY_HARASSMENT', threshold: 'BLOCK_MEDIUM_AND_ABOVE' },
      { category: 'HARM_CATEGORY_SEXUALLY_EXPLICIT', threshold: 'BLOCK_MEDIUM_AND_ABOVE' },
    ]
  }
});

const generateClueCardContentFlow = ai.defineFlow(
  {
    name: 'generateClueCardContentFlow',
    inputSchema: GenerateClueCardContentInputSchema,
    outputSchema: GenerateClueCardContentOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    if (!output) {
      throw new Error("Failed to generate clue card content.");
    }
    // Ensure unique codes are different, regenerate if they happen to be the same
    if (output.participant1Clues.uniqueCode === output.participant2Clues.uniqueCode) {
        output.participant2Clues.uniqueCode = `#GH-${String(Math.floor(10000 + Math.random() * 90000))}`;
    }
    return output;
  }
);
