from fastapi import APIRouter
from database import get_fetched_emails, clear_all_data

router = APIRouter(prefix="/api", tags=["emails"])


@router.get("/emails")
async def list_emails():
    """Return all fetched emails from the last scan."""
    emails = await get_fetched_emails()
    total = len(emails)
    billing = sum(1 for e in emails if e.get("is_billing"))
    return {
        "emails": emails,
        "total": total,
        "billing_count": billing,
    }


@router.post("/clear-data")
async def clear_data():
    """Clear all subscriptions, scan logs, and fetched emails. Keep settings."""
    await clear_all_data()
    return {"status": "ok", "message": "All data cleared successfully"}
