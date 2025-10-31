# Implementation Roadmap

## Overview

This roadmap breaks down the Tenant Lease AI implementation into 4 milestones over 8 weeks, following the spec deliverables.

---

## ✅ Phase 0: Foundation (Completed)

**Duration:** Setup
**Status:** ✅ Complete

### Deliverables

- [x] Repository structure
- [x] Docker Compose environment
- [x] Database schema with pgvector
- [x] Alembic migrations
- [x] FastAPI skeleton with API routes
- [x] Configuration management
- [x] Prompt library templates
- [x] Indiana statute pack (sample)
- [x] Documentation (README, ARCHITECTURE, QUICKSTART, CONTRIBUTING)

### Files Created

```
tenant-lease-ai/
├── README.md ✓
├── ARCHITECTURE.md ✓
├── QUICKSTART.md ✓
├── CONTRIBUTING.md ✓
├── docker-compose.yml ✓
├── .env.example ✓
├── backend/
│   ├── app/
│   │   ├── main.py ✓
│   │   ├── core/ (config, database) ✓
│   │   ├── models/ (all SQLAlchemy models) ✓
│   │   ├── api/v1/ (route stubs) ✓
│   │   ├── services/ (PDF/DOCX processors, chunker) ✓
│   ├── alembic/ ✓
│   ├── prompts/ ✓
│   ├── statutes/indiana.json ✓
│   ├── requirements.txt ✓
├── scripts/
│   ├── setup.sh ✓
│   ├── load_statutes.py ✓
```

---

## 🔨 Milestone 1: Ingestion & Basic Extraction (Weeks 1-2)

**Goal:** Upload a PDF lease and extract text + basic structure

### Tasks

#### 1.1 Complete Document Ingestion Pipeline

**Files to create/update:**
- `backend/app/services/ingestion/s3_uploader.py` - S3/MinIO upload logic
- `backend/app/services/ingestion/__init__.py` - Orchestrator
- `backend/app/workers/celery_app.py` - Celery setup
- `backend/app/workers/ingestion_tasks.py` - Async processing tasks
- `backend/app/api/v1/ingest.py` - Complete implementation

**Acceptance Criteria:**
- ✅ Accept PDF/DOCX upload via API
- ✅ Store in S3/MinIO with signed URLs
- ✅ Extract text (native + OCR fallback)
- ✅ <10s for 20-page native PDF
- ✅ <30s for 20-page scanned PDF with OCR
- ✅ Store raw pages data in Lease record
- ✅ Update status: uploaded → parsed

**Testing:**
- Unit tests for PDFProcessor, DOCXProcessor
- Integration test: upload → S3 → extract → database
- OCR stress test with scanned images

#### 1.2 Basic Clause Detection

**Files to create:**
- `backend/app/services/extraction/clause_extractor.py` - LLM-based extractor
- `backend/app/services/extraction/prompts.py` - Clause extraction prompts

**Acceptance Criteria:**
- ✅ Detect 18+ clause types (see spec)
- ✅ F1 ≥0.80 on dev set (will improve to 0.85 in M2)
- ✅ Store in LeaseClause table with page/bbox
- ✅ Update status: parsed → ready

**Testing:**
- Golden set: 20 annotated leases
- F1 score calculation per clause type

#### 1.3 Minimal UI

**Files to create:**
- `frontend/app/page.tsx` - Landing page
- `frontend/app/upload/page.tsx` - Upload form
- `frontend/app/lease/[id]/page.tsx` - Lease viewer
- `frontend/components/UploadForm.tsx`
- `frontend/lib/api.ts` - API client

**Acceptance Criteria:**
- ✅ Upload form with drag-drop
- ✅ Processing status indicator
- ✅ View extracted text by page
- ✅ Basic clause list display

---

## 📊 Milestone 2: RAG & Q&A (Weeks 3-4)

**Goal:** Ask questions about a lease and get cited answers

### Tasks

#### 2.1 RAG Pipeline

**Files to create:**
- `backend/app/services/rag/embedder.py` - OpenAI embedding wrapper
- `backend/app/services/rag/retriever.py` - Hybrid search (vector + BM25)
- `backend/app/services/rag/reranker.py` - Optional cross-encoder
- `backend/app/services/rag/generator.py` - LLM answer generation

**Acceptance Criteria:**
- ✅ Chunk leases into 700-1200 token segments
- ✅ Generate embeddings (text-embedding-3-large)
- ✅ Store in lease_chunk table with embeddings
- ✅ Hybrid retrieval: top-6 chunks
- ✅ Citation resolver: map chunks → page/bbox

**Testing:**
- Chunking quality (no mid-sentence splits)
- Retrieval recall@6 ≥0.90 on golden Q&A set
- Embedding generation <2s per document

#### 2.2 Q&A with Citations

**Files to update:**
- `backend/app/api/v1/qa.py` - Full implementation
- `backend/app/services/rag/qa_service.py` - Orchestrator

**Acceptance Criteria:**
- ✅ Answer questions with lease-only context first
- ✅ Include ≥1 citation per claim
- ✅ P95 latency <6s
- ✅ Confidence scoring
- ✅ Follow-up question suggestions

**Testing:**
- Golden Q&A set: 50 questions
- Helpfulness rating ≥4.0/5 (human eval)
- Citation correctness ≥95%

#### 2.3 "Lease at a Glance" Summary

**Files to create:**
- `backend/app/services/extraction/fact_extractor.py` - Extract key facts
- `backend/app/services/extraction/summary_generator.py` - Generate summary
- `backend/app/api/v1/leases.py` - Implement /summary endpoint

**Acceptance Criteria:**
- ✅ Extract dates (start, end, renewal)
- ✅ Extract amounts (rent, deposit, late fee)
- ✅ Date extraction ≥95% accuracy
- ✅ Amount extraction ≥95% accuracy
- ✅ Render Markdown summary with template

**Testing:**
- Eval set: 100 leases with ground truth facts
- Precision/recall per fact type

#### 2.4 UI: Chat + PDF Viewer

**Files to create:**
- `frontend/components/PDFViewer.tsx` - PDF.js integration
- `frontend/components/ChatPanel.tsx` - Q&A interface
- `frontend/components/CitationHighlight.tsx` - Highlight cited regions
- `frontend/app/lease/[id]/chat/page.tsx` - Chat view

**Acceptance Criteria:**
- ✅ Two-pane layout: PDF left, chat right
- ✅ Click citation → highlight in PDF
- ✅ Chat history persistence
- ✅ Loading states & error handling

---

## 🚩 Milestone 3: Statutes & Red Flags (Weeks 5-6)

**Goal:** Integrate local law and detect problematic clauses

### Tasks

#### 3.1 Statute Pack Integration

**Files to create:**
- `backend/statutes/california.json`
- `backend/statutes/new_york.json`
- `backend/app/services/rag/statute_retriever.py` - Jurisdiction-filtered retrieval

**Acceptance Criteria:**
- ✅ Statute packs for 5 states (IN, CA, NY, TX, FL)
- ✅ Load via `load_statutes.py`
- ✅ Chunk and embed statute sections
- ✅ Retrieval: top-3 relevant statutes per question
- ✅ Citations include statute + URL

**Testing:**
- Retrieval precision: statute relevance ≥0.90
- Multi-jurisdiction handling

#### 3.2 Red-Flag Detection Engine

**Files to create:**
- `backend/app/services/flags/detector.py` - Hybrid rules + LLM
- `backend/app/services/flags/rules.py` - Heuristic rules
- `backend/app/api/v1/flags.py` - Endpoint implementation

**Heuristics to Implement:**
- Late fee >10% of rent
- "Non-refundable" deposit
- Entry without notice (except emergencies)
- Missing disclosures (lead, mold, etc.)
- Waiver of habitability
- Forced arbitration where prohibited

**Acceptance Criteria:**
- ✅ Precision ≥0.90 for "potentially_unlawful" flags
- ✅ Recall ≥0.70 (catch most issues)
- ✅ 3 severity levels (info, review, potentially_unlawful)
- ✅ Link flags to clauses + statutes

**Testing:**
- Eval set: 20 "tricky" leases with known issues
- False positive analysis

#### 3.3 Reminders & ICS Export

**Files to create:**
- `backend/app/services/reminders/ics_generator.py` - Generate ICS files
- `backend/app/api/v1/reminders.py` - Full implementation

**Acceptance Criteria:**
- ✅ Auto-extract key dates → suggest reminders
- ✅ Generate ICS files
- ✅ Upload ICS to S3 with signed URL
- ✅ User CRUD for reminders

**Testing:**
- ICS validation (import into Google Calendar)
- Date parsing edge cases

#### 3.4 UI: Summary + Flags + Reminders

**Files to create:**
- `frontend/components/LeaseSummary.tsx`
- `frontend/components/FlagCard.tsx`
- `frontend/components/ReminderList.tsx`
- `frontend/app/lease/[id]/overview/page.tsx`

**Acceptance Criteria:**
- ✅ Summary with key facts
- ✅ Red-flag cards with severity badges
- ✅ Reminder calendar view
- ✅ ICS download button

---

## 🎯 Milestone 4: Polish & Launch Prep (Weeks 7-8)

**Goal:** Production-ready MVP with auth, exports, and eval

### Tasks

#### 4.1 Authentication & User Management

**Files to create:**
- `backend/app/core/auth.py` - JWT utilities
- `backend/app/services/auth/user_service.py` - User CRUD
- `backend/app/api/v1/auth.py` - Complete implementation
- `frontend/app/auth/login/page.tsx`
- `frontend/app/auth/register/page.tsx`

**Acceptance Criteria:**
- ✅ Email/password registration
- ✅ JWT tokens (7-day expiry)
- ✅ Password hashing (bcrypt)
- ✅ Protected routes

**Testing:**
- Auth flow E2E tests
- Token expiry handling

#### 4.2 Email Draft Generation

**Files to create:**
- `backend/app/services/drafts/email_drafter.py` - LLM-based drafts
- `backend/app/api/v1/drafts.py` - Endpoints

**Templates to Implement:**
- Maintenance request
- Entry notice challenge
- Deposit return request
- Renewal negotiation

**Acceptance Criteria:**
- ✅ 4 email templates
- ✅ Tone variants (professional, firm, urgent)
- ✅ Include lease + statute references

**Testing:**
- Human eval: clarity, tone, citations

#### 4.3 Export (PDF/Markdown)

**Files to create:**
- `backend/app/services/export/pdf_exporter.py` - PDF generation
- `backend/app/services/export/markdown_exporter.py` - Markdown export
- `backend/app/api/v1/leases.py` - Update /export endpoint

**Acceptance Criteria:**
- ✅ PDF: summary + flags + Q&A with footnote citations
- ✅ Markdown: full analysis export
- ✅ S3 storage with signed URLs

**Testing:**
- PDF rendering quality
- Citation formatting

#### 4.4 Privacy Controls

**Files to create:**
- `backend/app/api/v1/users.py` - User endpoints
- `frontend/app/settings/page.tsx` - Settings UI

**Acceptance Criteria:**
- ✅ Delete individual lease
- ✅ Export all user data (JSON)
- ✅ Delete account (cascade)
- ✅ Audit log for deletions

**Testing:**
- GDPR-style data export verification
- Cascade delete integrity

#### 4.5 Evaluation Harness

**Files to create:**
- `backend/tests/eval/datasets/` - Golden sets
- `backend/tests/eval/run_eval.py` - Eval script
- `backend/tests/eval/metrics.py` - F1, accuracy, etc.

**Datasets:**
- 100 annotated leases (clause labels)
- 150 Q&A pairs with citations
- 20 tricky clauses (red flags)

**Metrics to Track:**
- Clause extraction F1
- Q&A helpfulness (human)
- Citation correctness
- Red-flag precision/recall
- Latency (P50, P95)

**Acceptance Criteria:**
- ✅ All metrics meet spec thresholds
- ✅ Automated eval on CI

#### 4.6 Observability & Monitoring

**Files to create:**
- `backend/app/core/logging.py` - Structured logging
- `backend/app/core/tracing.py` - OpenTelemetry setup

**Acceptance Criteria:**
- ✅ Structured JSON logs
- ✅ PII redaction in logs
- ✅ Trace: upload → parse → embed → query → answer
- ✅ Cost tracking (token usage)

#### 4.7 Landing Page & Onboarding

**Files to create:**
- `frontend/app/page.tsx` - Landing page
- `frontend/components/Hero.tsx`
- `frontend/components/Features.tsx`
- `frontend/app/onboarding/page.tsx` - Tutorial

**Acceptance Criteria:**
- ✅ Value prop + demo
- ✅ Privacy guarantees highlighted
- ✅ First-run tutorial (3 steps)

---

## 🚀 Beta Launch (Week 9)

### Pre-Launch Checklist

- [ ] All Milestone 4 tasks complete
- [ ] Legal review: disclaimers, privacy policy
- [ ] Security audit: auth, rate limiting, input validation
- [ ] Load testing: 100 uploads, 1000 chats
- [ ] Cost analysis: per-user economics
- [ ] Monitoring dashboards: Datadog/Grafana
- [ ] Incident response runbook
- [ ] User feedback mechanism (in-app + email)

### Launch Activities

1. **Soft Launch:**
   - Invite 20 beta testers (friends/family)
   - Collect feedback on UX, accuracy, bugs
   - Iterate on prompts, UI, error handling

2. **Public Beta:**
   - Launch on Product Hunt, HN
   - Free tier: 1 lease
   - Pro tier ($7-10/mo): unlimited leases + reminders
   - Monitor usage, errors, costs

3. **Feedback Loop:**
   - Weekly sync: metrics, user requests, issues
   - Prioritize: accuracy improvements, new states, UX polish

---

## 📈 Post-MVP Roadmap

### Phase 2: Scale & Features (Months 2-3)

- [ ] 15 more states (statute packs)
- [ ] City ordinance integration (SF, NYC, etc.)
- [ ] Multi-lease comparison
- [ ] Negotiation assistant (pre-signing edits)
- [ ] Roommate agreement analysis
- [ ] Mobile app (React Native)

### Phase 3: Community & Growth (Months 4-6)

- [ ] Landlord mode (sanity check their own leases)
- [ ] Tenant community (reviews, insights)
- [ ] Rent increase calculator (vs. local rent control)
- [ ] Dispute timeline tracker
- [ ] Integration: Zillow, Apartments.com APIs
- [ ] Multi-language (Spanish, Mandarin)

### Phase 4: Platform (Months 7-12)

- [ ] API for tenant advocacy orgs
- [ ] White-label for legal aid clinics
- [ ] On-prem deployment option
- [ ] Fine-tuned model (reduce OpenAI costs)
- [ ] Real-time collaborative lease review
- [ ] AI-generated tenant rights guides per city

---

## 🎯 Success Metrics (First 3 Months)

| Metric | Target |
|--------|--------|
| Users | 1,000 |
| Leases analyzed | 2,500 |
| Q&A sessions | 10,000+ |
| Avg. helpfulness rating | ≥4.2/5 |
| Citation accuracy | ≥95% |
| Red-flag precision | ≥90% |
| P95 Q&A latency | <6s |
| Retention (28-day) | ≥40% |
| NPS | ≥50 |

---

## 📞 Getting Help

- **Technical Questions**: See [ARCHITECTURE.md](./ARCHITECTURE.md)
- **Setup Issues**: See [QUICKSTART.md](./QUICKSTART.md)
- **Contributing**: See [CONTRIBUTING.md](./CONTRIBUTING.md)
- **Bugs**: GitHub Issues
- **Feature Requests**: GitHub Discussions

---

## ✅ Next Immediate Steps

1. Run `./scripts/setup.sh` to initialize the project
2. Start with **Milestone 1, Task 1.1**: Complete document ingestion
3. Test with sample leases (create `samples/` directory)
4. Iterate on clause extraction accuracy
5. Build evaluation harness early (continuous validation)

**Let's build something amazing for tenants! 🏠✨**
