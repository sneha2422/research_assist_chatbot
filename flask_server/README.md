Flask server: Gemini and test instructions
=========================================

This folder contains the Flask backend used by the research assistant project.

Environment variables
- GEMINI_API_KEY: (optional) set this to your Google Gemini API key. If present and
  the `google.generativeai` client is available, the app will prefer Gemini.
- GEN_API_URL and GEN_API_KEY: (optional) a generic HTTP generation endpoint and key
  to use if you don't use the Gemini client.

Example `.env`:

```
GEMINI_API_KEY=ya29.your_real_gemini_key_here
# or, for HTTP gateway
GEN_API_URL=https://api.your-gen-host/v1/generate
GEN_API_KEY=your_http_key_here
GEN_API_KEY_HEADER=Authorization
FLASK_PORT=5001
FLASK_DEBUG=1
```

Using Gemini client
- Install: `pip install google-generativeai`
- Set `GEMINI_API_KEY` in `.env`.
- The app code calls `genai.configure(api_key=GEMINI_API_KEY)` and attempts to
  use `gemini-1.5-flash`. Adjust model name as needed.

Integration test
- Run the integration test to upload a small file and call `/chat`:

```
python test_integration.py
```

This test runs against the app module directly (no server process required) and
uses the Flask test client.
Flask proxy for generation + file extraction

This small Flask service provides two endpoints used as a backend for generation and file extraction.

Environment variables (create a .env file):
- GEN_API_URL - URL of the external generation API you want to call (open-source model gateway).
- GEN_API_KEY - API key for the generation API.
- GEN_API_KEY_HEADER - Header name to send the API key (default: Authorization)
- FLASK_PORT - port to run (default: 5001)

Endpoints:
- POST /upload - multipart/form-data `file` fields and optional `sessionId`. Returns extracted text and metadata.
- POST /chat - JSON { content: string, files?: [{id,name,content}] } - calls external generation API with prompt + file snippets and returns assistantMessage.

Run locally:

Create a venv and install dependencies:

```bash
python -m venv .venv
.\.venv\Scripts\activate
pip install flask python-dotenv requests pdfminer.six python-docx
```

Run:

```bash
set FLASK_DEBUG=1
set GEN_API_URL=<your-generation-api-url>
set GEN_API_KEY=<your-api-key>
python app.py
```

If you want to use Google Gemini via the official Python client (`google-generative-ai`), install it and set `GEMINI_API_KEY` instead of `GEN_API_*` (the app will prefer Gemini when present):

```bash
# inside the activated venv
pip install google-generative-ai

set GEMINI_API_KEY=<your_gemini_api_key>
set FLASK_DEBUG=1
python app.py
```
