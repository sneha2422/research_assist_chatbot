// app/api/generate/route.ts

import { NextRequest, NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";

export async function POST(req: NextRequest) {
  try {
    // Get the user's prompt from the request body
    const { prompt } = await req.json();

    if (!prompt || typeof prompt !== "string") {
      return NextResponse.json(
        { error: "A string 'prompt' is required in the request body." },
        { status: 400 }
      );
    }

    // Ensure the API key is available
    if (!process.env.GEMINI_API_KEY) {
      throw new Error("GEMINI_API_KEY environment variable is not set.");
    }

    // Initialize the GoogleGenerativeAI client with the API key
    const genAI = new GoogleGenAI({});


    // Call the model to generate content
    let response = await genAI.models.generateContent({
    model: "gemini-2.5-flash",
    contents: prompt,
    })
        let text = response.text;
        console.log("Response from Gemini API:", text);
        return NextResponse.json({data:text});
    


  } catch (error) {
    // Log the error for debugging on the server
    console.error("API route error:", error);

    // Return a generic error response to the client
    return NextResponse.json(
      { error: "An internal server error occurred." },
      { status: 500 }
    );
  }
}