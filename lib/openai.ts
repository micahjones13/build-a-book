import OpenAI from 'openai';
import { Character, CharacterVisualDetails } from '@/types/character';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

export class OpenAIService {
  /**
   * Analyze character image to extract visual details
   */
  static async analyzeCharacterImage(imageUrl: string): Promise<CharacterVisualDetails> {
    try {
      const response = await openai.chat.completions.create({
        model: "gpt-4-vision-preview",
        messages: [
          {
            role: "user",
            content: [
              {
                type: "text",
                text: "Analyze this character image and extract visual details. Return a JSON object with: hair_color, eye_color, clothing_style, skin_tone, age_range, and distinctive_features (array of strings). Be specific about colors and styles."
              },
              {
                type: "image_url",
                image_url: { url: imageUrl }
              }
            ]
          }
        ],
        max_tokens: 300
      });

      const content = response.choices[0]?.message?.content;
      if (!content) throw new Error('No response from OpenAI');

      return JSON.parse(content);
    } catch (error) {
      console.error('Error analyzing character image:', error);
      return {};
    }
  }

  /**
   * Generate story based on plot and characters
   */
  static async generateStory(
    plotDescription: string,
    characters: Character[],
    ageRange: string,
    themes: string[]
  ): Promise<string> {
    const characterDescriptions = characters.map(char => 
      `${char.name}: ${char.description}${char.visual_details ? ` (${Object.entries(char.visual_details).map(([k,v]) => `${k}: ${v}`).join(', ')})` : ''}`
    ).join('\n');

    const prompt = `Create a children's story for ages ${ageRange} with these themes: ${themes.join(', ')}.

Plot: ${plotDescription}

Characters:
${characterDescriptions}

Requirements:
- Write an engaging, age-appropriate story (12-16 pages when split)
- Include all characters naturally in the story
- Use simple, clear language for children
- Include dialogue and action
- End with a positive message 
- Each paragraph should be 1-2 sentences for easy page breaks
- Make it educational and entertaining

Write the complete story:`;

    const response = await openai.chat.completions.create({
      model: "gpt-4",
      messages: [{ role: "user", content: prompt }],
      max_tokens: 2000,
      temperature: 0.8
    });

    return response.choices[0]?.message?.content || '';
  }

  /**
   * Split story into pages
   */
  static async splitStoryIntoPages(story: string, targetPages: number = 14): Promise<string[]> {
    const paragraphs = story.split('\n\n').filter(p => p.trim());
    const pages: string[] = [];
    
    // Distribute paragraphs across pages
    const paragraphsPerPage = Math.ceil(paragraphs.length / targetPages);
    
    for (let i = 0; i < paragraphs.length; i += paragraphsPerPage) {
      const pageParagraphs = paragraphs.slice(i, i + paragraphsPerPage);
      pages.push(pageParagraphs.join('\n\n'));
    }

    return pages.slice(0, targetPages);
  }

  /**
   * Generate DALL-E prompt for a page
   */
  static async generateImagePrompt(
    pageText: string,
    characters: Character[],
    pageNumber: number,
    totalPages: number
  ): Promise<string> {
    const characterDetails = characters.map(char => {
      const details = char.visual_details ? Object.entries(char.visual_details)
        .filter(([v]) => v)
        .map(([k, v]) => `${k}: ${v}`)
        .join(', ') : '';
      return `${char.name} (${details})`;
    }).join(', ');

    const prompt = `Create a children's book illustration for page ${pageNumber} of ${totalPages}.

Story text: "${pageText}"

Characters to include: ${characterDetails}

Style requirements:
- Children's book illustration style
- Bright, colorful, and playful
- Clean, simple composition
- Age-appropriate (no scary or complex imagery)
- High quality, detailed artwork
- Consistent character appearance across pages
- Professional children's book illustration quality

Create an illustration that matches the story text and includes the specified characters with their visual details.`;

    return prompt;
  }

  /**
   * Generate image using DALL-E 3
   */
  static async generateImage(prompt: string): Promise<string> {
    try {
      const response = await openai.images.generate({
        model: "dall-e-3",
        prompt,
        n: 1,
        size: "1024x1024",
        quality: "hd",
        style: "natural"
      });

      return response.data![0]?.url || '';
    } catch (error) {
      console.error('Error generating image:', error);
      throw new Error('Failed to generate image');
    }
  }

  /**
   * Regenerate specific page text
   */
  static async regeneratePageText(
    originalText: string,
    pageNumber: number,
    characters: Character[],
    context: string
  ): Promise<string> {
    const characterNames = characters.map(c => c.name).join(', ');
    
    const prompt = `Rewrite this page of a children's story to be better. Keep the same characters and general plot but improve the writing.

Original page text: "${originalText}"

Characters: ${characterNames}
Context: ${context}
Page number: ${pageNumber}

Make it more engaging, age-appropriate, and better written while keeping the same story flow:`;

    const response = await openai.chat.completions.create({
      model: "gpt-4",
      messages: [{ role: "user", content: prompt }],
      max_tokens: 500,
      temperature: 0.7
    });

    return response.choices[0]?.message?.content || originalText;
  }
}
