# J.A.R.V.I.S Backend — Self-Hosted LLM Integration

This directory contains everything needed to run a local LLM server
that JARVIS connects to automatically. No API keys. No paid services.

## Option 1: Ollama (Recommended — Easiest)

```bash
# Install Ollama (macOS/Linux/Windows)
curl -fsSL https://ollama.com/install.sh | sh

# Pull a free model (choose based on your RAM)
ollama pull llama3          # 8GB RAM — best quality
ollama pull phi3            # 4GB RAM — fast and capable
ollama pull mistral         # 6GB RAM — great balance
ollama pull gemma2          # 5GB RAM — Google's open model
ollama pull tinyllama       # 2GB RAM — minimal hardware

# Start the server (runs on localhost:11434 — exactly what JARVIS expects)
ollama serve
```

JARVIS will automatically detect Ollama and switch to "OLLAMA LLM" mode
displayed in the status bar.

## Option 2: LM Studio (GUI — Windows/Mac/Linux)

1. Download LM Studio from https://lmstudio.ai (free)
2. Download any GGUF model from the built-in browser
3. Load the model and click "Start Server" (runs on localhost:1234)

JARVIS auto-detects LM Studio and switches to "LM STUDIO" mode.

## Option 3: Built-In AI (Always Works — Zero Setup)

If no local LLM is running, JARVIS falls back to its built-in rule-based
AI engine which handles all intents, personality, memory, and responses
without any external dependencies.

## Architecture

```
Browser (JARVIS frontend)
    │
    ├── Intent detected (built-in pattern matching)
    ├── Memory stored (localStorage, rolling 200 turns)
    ├── If open-ended query → try LLM
    │       ├── Ollama:    POST localhost:11434/api/generate
    │       ├── LM Studio: POST localhost:1234/v1/chat/completions
    │       └── Timeout 4s → fall back to built-in
    └── Response rendered + voiced

No data ever leaves your machine (when using local LLMs).
All memory is stored in your browser's localStorage.
```

## Model Recommendations

| Model     | RAM  | Speed  | Quality | Best For           |
|-----------|------|--------|---------|-------------------|
| llama3    | 8GB  | Medium | ★★★★★  | Best responses     |
| mistral   | 6GB  | Fast   | ★★★★   | Balanced           |
| phi3      | 4GB  | Fast   | ★★★★   | Low-spec hardware  |
| gemma2    | 5GB  | Medium | ★★★★   | Factual queries    |
| tinyllama | 2GB  | Fast   | ★★★    | Minimum hardware   |

## CORS Configuration

Ollama requires CORS enabled for browser requests:

```bash
OLLAMA_ORIGINS="*" ollama serve
```

Or set permanently:
```bash
# Linux/Mac
echo 'OLLAMA_ORIGINS="*"' >> ~/.bashrc
# Windows: set via System Environment Variables
```
