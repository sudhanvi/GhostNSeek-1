'use server';
/**
 * @fileOverview A flow to moderate user-submitted messages.
 *
 * - moderateMessage - Checks if a message contains harmful content.
 * - ModerateMessageInput - The input type for the moderateMessage function.
 */

import { ai } from '@/ai/genkit';
import { z } from 'genkit';

const ModerateMessageInputSchema = z.object({
  message: z.string().describe('The message to moderate.'),
});
export type ModerateMessageInput = z.infer<typeof ModerateMessageInputSchema>;

export async function moderateMessage(input: ModerateMessageInput): Promise<boolean> {
  return moderateMessageFlow(input);
}

const moderateMessageFlow = ai.defineFlow(
  {
    name: 'moderateMessageFlow',
    inputSchema: ModerateMessageInputSchema,
    outputSchema: z.boolean(),
  },
  async ({ message }) => {
    try {
      const { text } = await ai.generate({
        prompt: `Does the following message contain any profanity, sexually explicit content, harassment, hate speech, or sharing of personal identifiable information? Answer with only "true" for yes or "false" for no. Message: "${message}"`,
        config: {
          safetySettings: [
            { category: 'HARM_CATEGORY_HATE_SPEECH', threshold: 'BLOCK_MEDIUM_AND_ABOVE' },
            { category: 'HARM_CATEGORY_DANGEROUS_CONTENT', threshold: 'BLOCK_MEDIUM_AND_ABOVE' },
            { category: 'HARM_CATEGORY_HARASSMENT', threshold: 'BLOCK_MEDIUM_AND_ABOVE' },
            { category: 'HARM_CATEGORY_SEXUALLY_EXPLICIT', threshold: 'BLOCK_MEDIUM_AND_ABOVE' },
          ],
          temperature: 0, // We want deterministic output
        },
      });
      // The prompt asks for "true" if harmful. So we return `false` if the LLM says "true".
      return text.trim().toLowerCase() !== 'true';
    } catch (e) {
      console.error("Moderation check failed. Assuming content is unsafe.", e);
      // If the safety filter on the call itself triggers, the content is definitely not safe.
      return false;
    }
  }
);
