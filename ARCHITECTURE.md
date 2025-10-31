# Tenant Lease AI - Architecture

## System Overview




Tenant Lease AI is a privacy-first platform that helps tenants understand their leases using AI-powered analysis, local law integration, and citation-driven answers.

## Core Components

### 1. Document Ingestion Pipeline

**Flow:** Upload → S3 → Parse → Extract → Chunk → Embed → Store

**Components:**
- `PDFProcessor`: Extracts text with pdfplumber; falls back to Tesseract OCR
- `DOCXProcessor`: Extracts text from Word documents
- Celery workers handle async processing
- Stores raw files in S3, structured data in PostgreSQL

**Acceptance:**
- <10s for 20-page native PDF
- <30s for 20-page scanned PDF with OCR
- Text accuracy ≥98% native, ≥92% OCR

### 2. Clause Extraction & Labeling

**Approach:** LLM-based extraction with structured output

**Clause Types (18):**
- Parties, Premises, Term, Rent, Deposits, Utilities
- Use, Maintenance/Repairs, Right of Entry, Fees
- Default/Remedies, Subletting, Pets, Parking
- Renewal/Notice, Early Termination, Governing Law
- Dispute Resolution, Addenda

**Output:** LeaseClause records with:
- Label, text, page, bbox coordinates
- Linked to parent Lease

**Acceptance:** F1 ≥0.85 on eval set

### 3. Key Data Extraction

**Extracted Facts:**
- Dates: start, end, renewal, notice deadlines
- Amounts: rent, deposit, late fees, grace period
- Parties: landlord/tenant names, contact info
- Required disclosures

**Storage:** LeaseFact table with confidence scores

**Acceptance:**
- Date extraction ≥95% accuracy
- Monetary amounts ≥95% accuracy

### 4. RAG Pipeline

**Architecture:**

```
Query → Embed → Hybrid Search → Rerank → Context → LLM → Answer + Citations
                   ↓
         [Lease Chunks + Statute Chunks]
```

**Search Strategy:**
- Vector search (pgvector): Top-8 chunks
- BM25 keyword: Top-5 chunks
- Optional cross-encoder rerank → Top-6
- Dual corpus: lease + jurisdiction-filtered statutes

**Chunking:**
- Structure-aware: splits on headings, numbered clauses
- Size: 700-1200 tokens
- Overlap: 100 tokens
- Preserves page/bbox metadata for citations

**Embedding:** OpenAI text-embedding-3-large (3072-dim)

### 5. Citation Resolver

**Challenge:** Map chunk → specific page location for highlighting

**Solution:**
- LeaseChunk stores `page` and optional `bbox`
- Word-level bboxes from pdfplumber/Tesseract
- Frontend highlights cited regions in PDF viewer

**Format:**
- Lease: "(Lease §12, page 8)"
- Statute: "(IC 32-31-5-6, Indiana)"

### 6. Red-Flag Detection

**Approach:** Hybrid rules + LLM

**Heuristics:**
- Late fees >10% of rent
- "Non-refundable deposit" (often illegal)
- Entry without notice (except emergencies)
- Waiver of habitability rights
- Missing required disclosures

**LLM Check:**
- Compares extracted clauses vs. statute pack
- Generates severity level + explanation

**Severity Levels:**
- `info`: Worth noting
- `review`: Unusual/potentially problematic
- `potentially_unlawful`: Clear statutory conflict

**Acceptance:**
- Precision ≥90% for "potentially_unlawful"
- Recall ≥70%

### 7. Statute Integration

**Storage:**
- StatuteSection: Full text, citation, URL
- StatuteChunk: Vectorized chunks for retrieval

**Filtering:**
- By jurisdiction (state required, city optional)
- Retrieved in RAG alongside lease chunks

**Format:**
- JSON files in `backend/statutes/`
- Loaded via `scripts/load_statutes.py`

**MVP States:** IN, CA, NY, TX, FL (planned)

### 8. Outputs & Templates

**"Lease at a Glance" Summary:**
- Key dates, rent, deposit, fees
- Responsibilities (maintenance, utilities)
- Entry/privacy rules
- Red flags with severity

**Email Drafts:**
- Maintenance request
- Entry notice challenge
- Deposit return request
- Renewal negotiation

**Export Formats:**
- PDF (with footnote citations)
- Markdown
- ICS calendar files

### 9. Reminders & Calendar

**Features:**
- Extract key dates (renewal, move-out notice)
- User creates custom reminders
- Generate ICS files
- (Future: Google/Apple Calendar OAuth)

**Notifications:**
- Email alerts (configurable: 30/60/90 days before)

### 10. Privacy & Security

**Data Handling:**
- Encryption at rest (AES-256)
- TLS 1.3 in transit
- KMS-managed keys
- PII redaction in logs
- No training on user data by default

**User Controls:**
- Delete document
- Export all data
- Wipe session
- 12-month retention (configurable)

**Compliance:**
- Educational-only disclaimers
- Privacy policy with GDPR-inspired controls

## Data Flow Diagrams

### Upload → Analysis

```
User uploads PDF
    ↓
FastAPI receives file
    ↓
Upload to S3
    ↓
Create Lease record (status: uploaded)
    ↓
Trigger Celery task
    ↓
[Worker] Extract text (PDF/OCR)
    ↓
[Worker] Extract clauses (LLM)
    ↓
[Worker] Extract key facts (LLM)
    ↓
[Worker] Chunk text
    ↓
[Worker] Generate embeddings
    ↓
[Worker] Store chunks in pgvector
    ↓
[Worker] Run red-flag detection
    ↓
Update Lease (status: ready)
    ↓
User sees summary + can ask questions
```

### Question → Answer

```
User asks: "Can my landlord enter without notice?"
    ↓
Embed question (text-embedding-3-large)
    ↓
Hybrid search:
  - Vector search lease chunks (top-8)
  - Vector search statutes for IN (top-5)
  - BM25 keyword search
    ↓
Optional rerank (top-6 final)
    ↓
Construct prompt:
  - System: tenant-first, citations required
  - Context: chunks + statutes
  - Question
    ↓
LLM generates answer + citations
    ↓
Parse citations → resolve to page/bbox
    ↓
Return:
  {
    "answer": "...",
    "citations": [{type: "lease", page: 8}, ...]
  }
    ↓
Frontend highlights cited regions in PDF
```

## Technology Choices

| Component | Technology | Rationale |
|-----------|-----------|-----------|
| Backend | FastAPI | Fast, modern, great async support, OpenAPI auto-gen |
| Database | PostgreSQL + pgvector | Mature, vector extension for embeddings, ACID |
| Object Storage | S3 (MinIO local) | Standard, scalable, cost-effective |
| Queue | Celery + Redis | Proven async task system, observable |
| Embeddings | text-embedding-3-large | High quality, 3072-dim, OpenAI |
| LLM | GPT-4 Turbo | Strong reasoning, citation capability |
| OCR | Tesseract (AWS Textract optional) | Free, good accuracy for clean scans |
| Frontend | Next.js + Tailwind | Modern React, SSR, great DX |
| PDF Viewer | PDF.js | Standard, customizable, highlight support |

## Scalability

**MVP Targets:**
- 100 concurrent uploads
- 1,000 concurrent chat sessions
- P95 latency <6s for Q&A

**Future Scaling:**
- Horizontal: multiple Celery workers
- Database: read replicas, connection pooling
- Caching: Redis for frequent queries
- CDN for static assets

## Cost Estimates (MVP)

**Per Document:**
- Ingestion (OCR + embeddings): ~$0.10
- Storage (1 year): ~$0.01
- Q&A session (10 turns): ~$0.25

**Optimizations:**
- Caching embeddings
- Smaller models for non-critical tasks
- Batch processing

## Observability

**Metrics:**
- Ingestion time, success/failure rate
- Q&A latency, citation accuracy
- Red-flag detection precision/recall
- User retention, document count

**Logging:**
- Structured logs (JSON)
- PII redaction
- Prompt/context hashing for debugging

**Tracing:**
- OpenTelemetry for distributed tracing
- Track: upload → parse → embed → query → answer

## Testing Strategy

**Unit Tests:**
- Models, schemas, utilities
- Pytest with >80% coverage

**Integration Tests:**
- API endpoints (TestClient)
- Database interactions

**Eval Harness:**
- Golden Q&A set (150 questions)
- Clause extraction F1 scores
- Red-flag precision/recall
- Citation correctness

**Load Tests:**
- Locust or k6 for concurrent uploads/queries

## Future Enhancements

1. **Multi-document comparison** (compare two leases side-by-side)
2. **Negotiation assistant** (suggest edits before signing)
3. **Rent increase calculator** (check against local rent control)
4. **Tenant community** (shared insights, reviews)
5. **Mobile app** (React Native)
6. **Local/on-prem deployment** (for privacy-conscious users)
7. **Multi-language support** (Spanish, etc.)

## Security Considerations

**Threats:**
- Unauthorized access to user leases
- Prompt injection attacks
- PII leakage in logs/responses
- DDoS on upload/chat endpoints

**Mitigations:**
- JWT auth with short expiry
- Rate limiting (60 req/min per user)
- Input validation (file size, type)
- Prompt instruction hierarchy
- Log sanitization
- WAF for public endpoints

## Deployment

**Development:** Docker Compose (all services local)

**Production:**
- **Compute:** AWS ECS / GKE / Docker Swarm
- **Database:** RDS PostgreSQL with pgvector
- **Storage:** S3
- **Cache/Queue:** ElastiCache Redis
- **Secrets:** AWS Secrets Manager / Vault
- **Monitoring:** CloudWatch / Datadog / Grafana

**CI/CD:**
- GitHub Actions
- Tests on PR
- Deploy to staging → manual promote to prod

## License & Legal

**Disclaimer:** Educational tool, not legal advice. Users should consult attorneys for specific legal questions.

**Data Policy:** No training on user data without explicit opt-in.

**Open Source:** [License TBD - likely MIT or Apache 2.0]

---

Questions? See [CONTRIBUTING.md](./CONTRIBUTING.md) or open an issue.
