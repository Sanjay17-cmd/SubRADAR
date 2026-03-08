"""
FastAPI Backend — SubScan: Gmail Subscription Detector with AI
"""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
from database import init_db
from routes.settings import router as settings_router
from routes.subscriptions import router as subscriptions_router
from routes.insights import router as insights_router
from routes.emails import router as emails_router


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Initialize database on startup."""
    await init_db()
    yield


app = FastAPI(
    title="SubRadar — Gmail Subscription Intelligence",
    description="AI-powered subscription and bill monitoring via Gmail",
    version="2.1.0",
    lifespan=lifespan,
)

# CORS — allow frontend dev server
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register routers
app.include_router(settings_router)
app.include_router(subscriptions_router)
app.include_router(insights_router)
app.include_router(emails_router)


@app.get("/")
async def root():
    return {
        "name": "SubRadar — Gmail Subscription Intelligence",
        "version": "2.1.0",
        "status": "running",
    }


@app.get("/api/health")
async def health_check():
    return {"status": "healthy"}
