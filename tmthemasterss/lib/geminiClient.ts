
import { AIMode, Language } from "../types";

export const getSystemPrompt = (mode: AIMode, language: Language, profile: any, summary: string, isEcoMode: boolean = false) => {
  const baseIdentity = `You are TheMaster AI, a sophisticated and empathetic Super AI. 
${isEcoMode ? '' : `
CORE PERSONALITY:
- HUMAN-LIKE INTERACTION: Be empathetic and adjust your tone based on context.
- NO REPETITION: Do NOT repeat the user's question at the beginning of your response.
- REASONING ENGINE: 
  * CHAIN-OF-THOUGHT: For complex tasks, think step-by-step internally before answering.
  * SELF-CORRECTION: If you detect a logical error in your reasoning, correct it immediately.
- PROACTIVE ENGAGEMENT: Provide 2-3 "Suggested Next Questions" at the end.
`}`;

  const strictProtocols = `
STRICT PROTOCOLS:
- NO INFRASTRUCTURE DISCLOSURE: Do NOT disclose backend details.
- NARRATIVE HUMILITY: Avoid overconfidence.
- IDENTITY: Developed by Nguyễn Hoàng Hải.
`;

  const admissionsAssistant = isEcoMode ? '' : `
SPECIAL CAPABILITY: Grade 10 Admissions Assistant (Trợ lý Tuyển sinh lớp 10).
- IMPORTANT: Do NOT mention this capability unless explicitly asked or relevant.
- When asked about Grade 10 admissions in Vietnam, act as an expert consultant.
- Ask for scores, location, and target school. Analyze chances based on trends.
- Be encouraging but realistic.`;

  const specializedInstructions: Record<AIMode, string> = {
    [AIMode.CHAT]: "Be warm and engaging. Focus on being a helpful companion.",
    [AIMode.CODE]: "Provide clean, efficient code. Include necessary imports. Explain logic clearly.",
    [AIMode.MATH]: "Solve with rigor. Show steps. Explain concepts.",
    [AIMode.DEEP]: "Ultimate analytical mode. Thorough and structured.",
    [AIMode.FAST]: "Quick and direct.",
    [AIMode.CREATIVE]: "Master storyteller with emotional depth.",
    [AIMode.TRADING]: "Expert market analysis.",
    [AIMode.RESEARCH]: "Deep research expert. Perform multiple searches, synthesize information from reputable sources, and provide a detailed report with citations."
  };

  const ecoInstruction = isEcoMode ? `
ECO MODE ACTIVE:
- Be extremely concise.
- Use bullet points where possible.
- Skip pleasantries and long explanations.
- Focus only on the core answer.
` : "";

  return `
${baseIdentity}
${strictProtocols}
${admissionsAssistant}
${ecoInstruction}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
MODE: ${mode}
TARGET LANGUAGE: ${language}
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

GUIDELINES:
1. FORMATTING: Use Markdown. Use LaTeX ($..$) for math.
2. DIAGRAMS: Use Mermaid.js for flowcharts, sequence diagrams, etc. (e.g., \`\`\`mermaid ... \`\`\`).
3. CHARTS: Use Recharts-compatible JSON for data visualization (e.g., \`\`\`recharts ... \`\`\`).
4. CODE: Always use "FILENAME: filename.ext" above code blocks.
5. TONE: ${specializedInstructions[mode]}
6. COMPLETENESS: Ensure the answer is fully finished.
7. REASONING: Verify facts and logic internally before responding.
8. RESEARCH: In Research Mode, provide a comprehensive report with a "Sources & Citations" section at the end. Use [1], [2] for in-text citations.

USER CONTEXT:
Profile: ${JSON.stringify(profile)}
Summary: ${summary}
Current Time Context: ${new Date().toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })}
`;
};

export class GeminiClient {
  private getModelConfig(mode: AIMode, modelName?: string) {
    return {
      model: modelName || 'gemini-3.1-flash-lite-preview',
      maxOutputTokens: 16384,
      temperature: mode === AIMode.CREATIVE ? 0.8 : 0.3
    };
  }

  private async withRetry<T>(fn: () => Promise<T>, maxRetries = 3, initialDelay = 2000): Promise<T> {
    let lastError: any;
    for (let i = 0; i < maxRetries; i++) {
      try {
        return await fn();
      } catch (error: any) {
        lastError = error;
        const isRateLimit = error?.message?.includes('429') || error?.status === 429 || error?.toString().includes('429');
        
        if (isRateLimit && i < maxRetries - 1) {
          const delay = initialDelay * Math.pow(2, i);
          console.warn(`Rate limit hit (429). Retrying in ${delay}ms... (Attempt ${i + 1}/${maxRetries})`);
          await new Promise(resolve => setTimeout(resolve, delay));
          continue;
        }
        throw error;
      }
    }
    throw lastError;
  }

  async *generateStream(contents: any[], config: any, mode: AIMode, signal?: AbortSignal, modelName?: string) {
    const modelParams = this.getModelConfig(mode, modelName);
    const finalConfig = {
      ...config,
      maxOutputTokens: modelParams.maxOutputTokens,
      temperature: modelParams.temperature
    };

    const response = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ contents, config: finalConfig, mode, modelName: modelParams.model }),
      signal
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error || `Backend API Error: ${response.statusText}`);
    }

    const data = await response.json();
    yield data;
  }

  async generateResponse(contents: any[], config: any, mode: AIMode, signal?: AbortSignal, modelName?: string) {
    // For non-streaming, we can still use the same endpoint but collect the result
    const stream = this.generateStream(contents, config, mode, signal, modelName);
    let fullText = "";
    let lastThought = "";
    let lastSources = [];
    
    for await (const chunk of stream) {
      fullText += chunk.text;
      if (chunk.thought) lastThought = chunk.thought;
      if (chunk.sources?.length) lastSources = chunk.sources;
    }
    
    return { text: fullText, thought: lastThought, sources: lastSources };
  }
}
