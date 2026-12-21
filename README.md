# DocuMind | AI-powered document Q&A

## Online course demo

On Render, create a Blueprint from this repository using render.yaml. Confirm Free is selected. Set GEMINI_API_KEY in Render only, using an unbilled Google AI Studio project. Never commit a key. The Docker build includes only application files. No local data or Ollama models are uploaded.

The online version uses Gemini embeddings and Flash-Lite generation with FAISS. Use fictional documents only. Render handles uploads and Google receives extracted text and questions. Free API inputs may be used for product improvement. Visitors have separate temporary folders. Sessions expire after 30 minutes of inactivity. Restarts clear uploads. Browser chat uses session storage. The demo accepts four files per session, 15 pages and 32 chunks per file. Free quotas and cold starts apply.

Test with the employee guide button. Ask how many days of annual leave are available. Check for 18 days and expand the source. Use the direct HTTPS service URL for the demo.

## Local edition

A single-user Node.js MVC application for asking questions about local text PDFs and TXT files. No API keys, paid subscriptions or cloud storage. Initial downloads require internet and disk space.

## Windows quick start

1. Extract the ZIP. Use Node.js 22+ and 64-bit Python 3.10–3.12 with the python command available.
2. Double-click setup.cmd. This creates a Python environment, installs faiss-cpu and pypdf, installs Ollama via winget if missing, and downloads all-minilm and qwen2.5:1.5b. If winget is unavailable, install Ollama manually from https://ollama.com/download/windows and rerun setup.
3. Wait for the PDF verification result. The script starts the app after a successful check. Keep the console open and visit http://127.0.0.1:3100. On later runs start Ollama and use start.cmd.
4. Confirm “Local AI available” before uploading example.pdf. Look for “AI” beside the file name. Files added in Search only mode must be uploaded again after setup.

If verification fails, check the console output. Run ollama list and confirm both models are present. Use node verify.js to retry. For a quick interface preview without downloads, run node server.js and try the employee guide. Keyword mode only finds matching sentences and does not meet the AI assignment by itself.

## Presentation demo

- Upload example.pdf. Ask “How many days of paid annual leave are provided?” Expect 18 days. Expand the passage and show page 2.
- Ask “How often can staff work remotely?” Check twice a week on page 1.
- Ask “What is the cafeteria menu?” Check for an unavailable answer.
- Switch documents, reload to show recent chat, then delete your sample.

## Design

The Node HTTP server routes requests to controllers/document.js for validation and response handling. models/document.js owns persistence, extraction, indexing, retrieval and generation. models/worker.py is a small Python adapter inside the model layer for PDF and FAISS bindings. views contains the browser interface. No npm dependencies are required.

Each page is divided into 105-word passages with a 20-word overlap. Ollama encodes passages and the question with the same MiniLM model. FAISS IndexFlatIP ranks normalized vectors by cosine similarity. Up to three passages scoring at least 0.28 are passed to Qwen. The cutoff is a starting heuristic. Expandable references show retrieved evidence, not verified attribution for each sentence. Model answers can be wrong.

## API and testing

Run node --test for chunking and HTTP lifecycle tests. Run node verify.js for a real two-page PDF and AI check. The latter requires setup and checks for an answer containing 18 and a retrieved passage on page 2.

| Method | Path | Input |
| --- | --- | --- |
| GET | /documents | None |
| POST | /documents?name=guide.pdf | Raw file bytes |
| POST | /questions?id=UUID | Plain text question |
| DELETE | /documents?id=UUID | None |

Include X-Documind set to 1 on writes. Local use only. Uploaded text and indexes are stored unencrypted under data and excluded from Git. The browser retains the latest 30 exchanges per file until cleared. Each question is independent. Use trusted files only. No scanned or encrypted PDFs, public hosting or user accounts. Maximum 5 MB, 100 PDF pages and 400 passages per upload.

## Repository

The intended remote is https://github.com/RubanKumar234/AIchatbot.git. The ZIP excludes Git history. To publish from the original local checkout with network access, run git push -u origin main. Never force-push over existing work.
