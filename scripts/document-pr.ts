import { execSync } from 'child_process';
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const API_KEY = process.env.GEMINI_API_KEY || process.env.API_KEY;

async function documentPR() {
  if (!API_KEY) {
    console.error("Error: GEMINI_API_KEY or API_KEY not found in environment.");
    process.exit(1);
  }

  console.log("🔍 Analyzing changes...");

  try {
    // Get the diff of the current changes (staged and unstaged)
    const diff = execSync('git diff HEAD').toString();

    if (!diff) {
      console.log("✅ No changes detected.");
      return;
    }

    const genAI = new GoogleGenAI({ apiKey: API_KEY });

    const prompt = `
      You are an expert software engineer. Analyze the following git diff and generate a professional Pull Request description.

      The description should include:
      1. **Summary**: A high-level overview of the changes.
      2. **Changes**: A detailed list of modified files and what was changed in each.
      3. **Context7 Documentation Queries**: Based on the libraries modified or imported, suggest specific Context7 queries that would help a reviewer understand the implementation better (e.g., "resolve-library-id --libraryName react-leaflet").

      Git Diff:
      \`\`\`
      ${diff.substring(0, 20000)}
      \`\`\`
    `;

    console.log("🤖 Generating PR documentation...");

    const response = await genAI.models.generateContent({
      model: "gemini-2.0-flash",
      contents: prompt
    });

    const text = response.text;

    console.log("\n--- PR DOCUMENTATION ---\n");
    console.log(text);
    console.log("\n------------------------\n");

  } catch (error) {
    console.error("Error generating documentation:", error);
    process.exit(1);
  }
}

documentPR();
