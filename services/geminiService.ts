
import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

export async function generateVictoryMessage(score: number, total: number, timeEarned: number, errors: any[]) {
  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `L'enfant a terminé son exercice de multiplication. 
      Score: ${score}/${total}. 
      Temps de console gagné: ${Math.floor(timeEarned / 60)} minutes et ${timeEarned % 60} secondes.
      Erreurs commises: ${errors.length > 0 ? errors.map(e => `${e.a}x${e.b}`).join(', ') : 'Aucune !'}.
      Écris un message super encourageant, rigolo et motivant pour un enfant (environ 8-10 ans) qui vient de finir. Utilise un ton de coach de super-héros. Sois bref (3-4 phrases).`,
    });
    return response.text || "Bravo champion ! Tu as été incroyable aujourd'hui !";
  } catch (error) {
    console.error("Gemini Error:", error);
    return "Félicitations ! Tu as gagné du temps de console !";
  }
}
