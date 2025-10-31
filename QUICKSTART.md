# Quick Start Guide

## Prerequisites

- Docker & Docker Compose
- Python 3.11+
- Node.js 20+
- OpenAI API key

## 5-Minute Setup

### 1. Clone and Navigate

```bash
cd tenant-lease-ai
```

### 2. Copy Environment Template

```bash
cp .env.example .env
```

Edit `.env` and add your OpenAI API key:

```bash
OPENAI_API_KEY=sk-proj-your-key-here
```

### 3. Run Setup Script

```bash
./scripts/setup.sh
```

This will:
- Start PostgreSQL, Redis, and MinIO
- Create Python virtual environment
- Install dependencies
- Run database migrations
- Load Indiana statute pack
- Initialize frontend

### 4. Start Services

Terminal 1 - Infrastructure:
```bash
docker compose up
```

Terminal 2 - Backend API:
```bash
cd backend
source venv/bin/activate  # or `venv\Scripts\activate` on Windows
uvicorn app.main:app --reload
```

Terminal 3 - Frontend:
```bash
cd frontend
npm run dev
```

### 5. Access Application

- **Frontend**: http://localhost:3000
- **API Docs**: http://localhost:8000/docs
- **MinIO Console**: http://localhost:9001 (credentials: `minioadmin` / `minioadmin123`)

## Test the API

### Upload a Lease

```bash
curl -X POST http://localhost:8000/api/v1/ingest/lease \
  -F "file=@sample_lease.pdf" \
  -F "jurisdiction_state=IN"
```

### Ask a Question

```bash
curl -X POST http://localhost:8000/api/v1/qa \
  -H "Content-Type: application/json" \
  -d '{
    "lease_id": "your-lease-id",
    "question": "Can my landlord enter without notice?",
    "jurisdiction_state": "IN"
  }'
```

## Next Steps

1. **Upload a Real Lease**: Use the frontend to upload and analyze a lease document
2. **Explore API**: Check out http://localhost:8000/docs for all endpoints
3. **Add More Statutes**: Create statute packs for other states (see `backend/statutes/indiana.json` as template)
4. **Customize Prompts**: Edit prompts in `backend/prompts/` to tune AI behavior
5. **Run Tests**: `cd backend && pytest`

## Troubleshooting

### Database Connection Error
Ensure PostgreSQL is running:
```bash
docker compose ps
```

### OpenAI API Error
Verify your API key in `.env`:
```bash
grep OPENAI_API_KEY .env
```

### Port Already in Use
Change ports in `docker-compose.yml` or kill conflicting processes:
```bash
lsof -ti:5432 | xargs kill  # Example for PostgreSQL port
```

### OCR Not Working
Ensure Tesseract is installed in the backend container:
```bash
docker compose exec backend tesseract --version
```

## Development Tips

**Hot Reload**: Both frontend (Next.js) and backend (Uvicorn with `--reload`) support hot reload

**Database Reset**:
```bash
docker compose down -v  # Deletes all data
docker compose up -d postgres
cd backend && alembic upgrade head
```

**View Logs**:
```bash
docker compose logs -f postgres  # PostgreSQL
docker compose logs -f redis     # Redis
docker compose logs -f backend   # API server
```

**Shell Access**:
```bash
docker compose exec postgres psql -U tenant_ai -d tenant_ai
docker compose exec redis redis-cli
```

## Sample Lease Documents

Create a `samples/` directory with test leases:
- Use anonymized leases (redact personal info)
- Test with both native PDFs and scanned images
- Include edge cases (unusual clauses, missing sections)

## Adding a New Statute Pack

1. Create JSON file: `backend/statutes/california.json`
2. Follow the Indiana template structure
3. Load it:
   ```bash
   cd backend
   source venv/bin/activate
   python ../scripts/load_statutes.py --state CA --file statutes/california.json
   ```

## Getting Help

- **Documentation**: See [README.md](./README.md) and [ARCHITECTURE.md](./ARCHITECTURE.md)
- **Issues**: Report bugs at [GitHub Issues](#)
- **Contributing**: See [CONTRIBUTING.md](./CONTRIBUTING.md)

Happy hacking! 🎉
