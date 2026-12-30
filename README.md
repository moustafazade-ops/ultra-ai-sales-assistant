# ULTRA — Intelligent Sales Assistant

**[Try the live demo →](https://moustafazade-ops.github.io/ultra-ai-sales-assistant/)** · No installation, sign-in or API key required.

A Telegram sales assistant that looks up business information, remembers the current conversation and lets a customer request a manager. The included browser demo uses a fictional meal service called **Clover Kitchen**.

**Try it offline** · [Download the project](https://github.com/moustafazade-ops/ultra-ai-sales-assistant/archive/refs/heads/main.zip), extract it and open [demo/index.html](demo/index.html) in a browser. No installation, account or API key is required.

![ULTRA comparing two plans alongside the highlighted handbook passages](preview.png)

## The problem

A customer asks about dinner options, then asks “How much is it?” A generic price list forces them to repeat their choice. A chatbot that guesses a price can make a promise the business cannot keep.

ULTRA separates three jobs. The handbook supplies facts, conversation memory resolves follow-ups, and an explicit command starts a handoff. This keeps changing business details out of the system prompt and gives the customer control over escalation.

## Walk through the demo

| Try this in order | What to look for |
| --- | --- |
| What’s included in Duo? | The answer links to the Duo passage. Click the citation to inspect it. |
| When do you deliver? | The highlighted source changes to Delivery. |
| How much is it? | The selected plan is still Duo, priced at $95 per week in the fictional catalog. |
| Do you offer refunds? | The assistant flags missing information. |
| I want to order | The assistant offers a simulated handoff. Reply **yes**. |
| Select **New chat**, then ask “How much is it?” | Both plans appear because the previous selection has been cleared. |

The browser uses English keyword matching, topic rules and verbatim passages. State lives in the tab. It makes no model calls, sends no messages and places no orders. The n8n workflow is a separate implementation of the same scenario with model-based retrieval.

### Run from source

With Node.js 20 or later, run these commands from the repository root. There are no package dependencies.

```sh
node --test
node preview.js
```

Open [the local preview](http://127.0.0.1:4786). The server binds only to the loopback interface. Set `PORT` in the shell to change it. To edit the fictional business, change `handbook` in [assistant.js](demo/assistant.js), then run `node export-catalog.js` to regenerate [handbook.txt](workflow/handbook.txt).

## Architecture

```mermaid
flowchart TD
  subgraph Indexing
    A[Manual trigger] --> B[Google Drive text file]
    B --> C[Binary loader and recursive splitter]
    C --> D[OpenAI embeddings]
    D --> E[(Supabase pgvector)]
  end
  subgraph Conversation
    F[Telegram update] --> G{Private text?}
    G -->|No| H[Stop]
    G -->|Yes| I{Manager command?}
    I -->|No| J[n8n AI Agent]
    J <--> K[(Postgres chat memory)]
    J <--> L[OpenAI chat model]
    J -->|Search tool| M[Embed question]
    M -->|Cosine search| E
    E -->|Relevant passages| J
    J --> N[Telegram reply]
    I -->|Yes| O[Authenticated handoff endpoint]
    O --> P[Telegram receipt or failure]
  end
```

### How retrieval works

1. **Index the handbook.** The manual branch downloads one UTF-8 text file from Drive. The binary loader uses a recursive splitter with a 420-character target and 60-character overlap. Both embedding nodes use `text-embedding-3-small`.
2. **Resolve the question.** The agent uses a six-interaction context window keyed by private chat ID. Its instructions ask it to respond in the customer’s language, ask one gentle question when someone is browsing and search in English for business facts.
3. **Retrieve evidence.** The [Supabase vector store](https://docs.n8n.io/integrations/builtin/cluster-nodes/root-nodes/n8n-nodes-langchain.vectorstoresupabase/) calls `match_ultra_documents`. The [SQL function](workflow/schema.sql) filters metadata, excludes cosine similarities below 0.32 and orders the remaining passages by distance. The tool requests four passages. These are initial settings for evaluation.
4. **Respond.** The GPT-5 mini prompt asks for a concise answer with a section title or an explicit statement of uncertainty. Search is a model-selected tool. The prompt cannot guarantee that every generated answer is grounded.
5. **Request a person.** A standalone `/manager` command with an optional time bypasses the model. Ordinary conversations never flow to the handoff endpoint. Only a positive acknowledgement triggers a receipt.

## Configure the optional connected workflow

External services, including OpenAI, can incur charges. Use test accounts and fictional messages. Keep the workflow inactive during setup.

1. In a dedicated Supabase project, run [schema.sql](workflow/schema.sql) once using the SQL editor. It assumes the vector extension lives in the `extensions` schema. The table uses 1,536-dimensional vectors. The search function runs with caller privileges and grants execution to the service role.
2. Upload [handbook.txt](workflow/handbook.txt) as plain text to Google Drive. Grant the Drive credential read access to that file.
3. Import [ultra.json](workflow/ultra.json) into n8n with the AI nodes available. Check that the imported node versions are supported. Configure the following credentials in the n8n credential manager.

| Nodes | Connection |
| --- | --- |
| Telegram Trigger, Send a text message, Manager status | One test bot token shared across all three nodes |
| Download file | Google Drive OAuth2 |
| OpenAI Chat Model, Embed question, Embed passages | OpenAI account with access to the configured models |
| Index handbook, Search handbook | Supabase project URL and server-side service role key |
| Postgres Chat Memory | Dedicated PostgreSQL login with permission to create and use the history table |
| Request manager | Header Auth credential for your own HTTPS endpoint |

4. Set n8n Variables `ULTRA_DRIVE_FILE_ID` and `ULTRA_HANDOFF_URL`. If Variables are unavailable, configure the file ID and endpoint directly in your private copy. [.env.example](.env.example) lists the names for reference. n8n does not load that file automatically.
5. Run **Refresh from Drive** once. Check that `select count(*) from public.ultra_documents;` returns a positive count. The insert branch appends rows. For a replacement, pause the bot and clear only the dedicated demo document table after backing it up, then index the new file once.
6. Configure an HTTPS webhook address reachable by Telegram for your n8n instance. Test with a private bot chat. Check a known price, a follow-up and an unknown question against the handbook before activation.

### Manager endpoint contract

Provide your own endpoint before enabling handoffs. It receives an authenticated JSON POST with `source`, `chat_id`, `update_id` and `preferred_time` (up to 120 characters following the command). Deduplicate on `update_id`. Return HTTP 200 with `{"accepted": true}` only after accepting the request. The timeout is eight seconds. A receipt does not mean an appointment is booked.

### Data handling

The export contains no credential bindings, private endpoints or pinned executions. Workflow execution saving is disabled in the template. The connected path still sends information to external processors and stores chat history in Postgres. The context window limits model input, not database retention. Set a retention policy, restrict database access and review logs before handling personal data. Keep secrets out of the browser and repository.

## Verification and limits

- **Verified locally** with Node.js 24 and Chrome. The [tests](test) cover catalog consistency, retrieval, session isolation, unknown questions, handoff confirmation, the private-message filter, graph connections and configuration checks. Desktop and mobile-width browser checks exercised the composer, citations, reset and simulated handoff.
- **Unverified live** — the imported workflow, SQL execution, bot delivery, model responses and external handoff require configured services. The repository includes no hosted manager backend.
- **Known limits** — offline matching can miss paraphrases or select the wrong topic for compound questions. The connected workflow indexes a single file manually and has no automatic deduplication. There is no payment or order processing.
- **Next steps** — add versioned document replacement, evaluate retrieval on multilingual questions with expected sources and test webhook failures in a staging environment.
