from fastapi import APIRouter, HTTPException, Query
from models import SubscriptionItem, ScanRequest, ScanResult
from database import (
    get_all_subscriptions,
    add_subscription,
    delete_subscription,
    get_setting,
    log_scan,
    save_fetched_emails,
    clear_all_data,
)
from gmail_service import fetch_emails
from ai_engine import analyze_emails_with_ai
from datetime import date, timedelta
import traceback

router = APIRouter(prefix="/api/subscriptions", tags=["subscriptions"])

# Sample billing emails for demo/testing
SAMPLE_BILLING_EMAILS = [
    {
        "from": "Netflix <info@account.netflix.com>",
        "subject": "Your Netflix membership payment receipt",
        "date": date.today().isoformat(),
        "body": f"""Thanks for being a Netflix member! Your monthly payment of ₹649 has been processed.
Plan: Premium, Amount: ₹649.00, Billing Period: Monthly
Next billing date: {(date.today() + timedelta(days=30)).strftime("%B %d, %Y")}""",
    },
    {
        "from": "Spotify <no-reply@spotify.com>",
        "subject": "Your Spotify Premium receipt",
        "date": date.today().isoformat(),
        "body": f"""Your Spotify Premium subscription has been renewed.
Subscription: Spotify Premium Individual, Amount charged: ₹119.00 /month
Next payment date: {(date.today() + timedelta(days=30)).strftime("%B %d, %Y")}""",
    },
    {
        "from": "Amazon <payments@amazon.in>",
        "subject": "Amazon Prime Membership - Payment Confirmation",
        "date": date.today().isoformat(),
        "body": f"""Your Amazon Prime annual membership has been renewed.
Membership: Amazon Prime, Amount: ₹1,499.00, Billing cycle: Annual
Renewal date: {(date.today() + timedelta(days=365)).strftime("%B %d, %Y")}""",
    },
    {
        "from": "GitHub <noreply@github.com>",
        "subject": "Receipt for your GitHub subscription",
        "date": date.today().isoformat(),
        "body": f"""GitHub Pro Plan, Amount: ₹330.00/month
Next billing date: {(date.today() + timedelta(days=30)).strftime("%B %d, %Y")}""",
    },
    {
        "from": "Google <googleone-noreply@google.com>",
        "subject": "Your Google One membership receipt",
        "date": date.today().isoformat(),
        "body": f"""Plan: Google One 200GB, Monthly charge: ₹130.00
Next payment: {(date.today() + timedelta(days=30)).strftime("%B %d, %Y")}""",
    },
    {
        "from": "Adobe <mail@adobe.com>",
        "subject": "Payment receipt for Adobe Creative Cloud",
        "date": date.today().isoformat(),
        "body": f"""Subscription: Adobe Creative Cloud All Apps, Monthly Fee: ₹1,675.00
Next billing date: {(date.today() + timedelta(days=30)).strftime("%B %d, %Y")}""",
    },
]


@router.get("")
async def list_subscriptions(
    sort_by: str = Query("next_payment", description="Sort field"),
    category: str = Query(None, description="Filter by category"),
):
    """List all subscriptions with sorting and filtering."""
    subs = await get_all_subscriptions(sort_by=sort_by, category=category)
    return {"subscriptions": subs, "total": len(subs)}


@router.delete("/{sub_id}")
async def remove_subscription(sub_id: int):
    """Delete a subscription by ID."""
    await delete_subscription(sub_id)
    return {"status": "ok", "message": "Subscription deleted"}


@router.post("/scan", response_model=ScanResult)
async def scan_inbox(request: ScanRequest):
    """Scan Gmail inbox for billing emails and extract subscriptions via AI."""
    ai_key = await get_setting("ai_api_key")
    ai_provider = await get_setting("ai_provider") or "groq"

    if not ai_key:
        raise HTTPException(
            status_code=400,
            detail="AI API key not configured. Go to Settings → Enter your API key → Click Save."
        )

    try:
        # Step 1: Fetch ALL emails + billing emails via Gmail API
        all_emails, billing_emails = await fetch_emails(
            access_token=request.access_token,
            max_results=200,
        )

        # Save ALL emails for the Emails page
        if all_emails:
            await save_fetched_emails(all_emails, billing_emails)

        if not billing_emails:
            await log_scan(len(all_emails), 0)
            return ScanResult(
                emails_scanned=len(all_emails),
                subscriptions_found=0,
                new_subscriptions=0,
                subscriptions=[],
            )

        # Step 2: AI extraction (billing emails only)
        extracted = await analyze_emails_with_ai(
            emails=billing_emails,
            api_key=ai_key,
            provider=ai_provider,
        )

        # Step 3: Save to database
        new_count = 0
        saved_subs = []
        for sub_data in extracted:
            sub_id = await add_subscription(sub_data)
            sub_data["id"] = sub_id
            saved_subs.append(SubscriptionItem(**sub_data))
            new_count += 1

        await log_scan(len(all_emails), len(extracted))

        return ScanResult(
            emails_scanned=len(all_emails),
            subscriptions_found=len(extracted),
            new_subscriptions=new_count,
            subscriptions=saved_subs,
        )

    except HTTPException:
        raise
    except Exception as e:
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"Scan failed: {str(e)}")


@router.post("/demo-scan", response_model=ScanResult)
async def demo_scan():
    """Demo scan with sample billing emails through the AI pipeline."""
    ai_key = await get_setting("ai_api_key")
    ai_provider = await get_setting("ai_provider") or "groq"

    try:
        if ai_key:
            extracted = await analyze_emails_with_ai(
                emails=SAMPLE_BILLING_EMAILS,
                api_key=ai_key,
                provider=ai_provider,
            )
        else:
            extracted = _fallback_extract()

        saved_subs = []
        for sub_data in extracted:
            sub_id = await add_subscription(sub_data)
            sub_data["id"] = sub_id
            saved_subs.append(SubscriptionItem(**sub_data))

        await log_scan(len(SAMPLE_BILLING_EMAILS), len(extracted))

        return ScanResult(
            emails_scanned=len(SAMPLE_BILLING_EMAILS),
            subscriptions_found=len(extracted),
            new_subscriptions=len(extracted),
            subscriptions=saved_subs,
        )

    except Exception as e:
        print(f"AI failed during demo scan, using fallback: {e}")
        extracted = _fallback_extract()
        saved_subs = []
        for sub_data in extracted:
            sub_id = await add_subscription(sub_data)
            sub_data["id"] = sub_id
            saved_subs.append(SubscriptionItem(**sub_data))

        await log_scan(len(SAMPLE_BILLING_EMAILS), len(extracted))

        return ScanResult(
            emails_scanned=len(SAMPLE_BILLING_EMAILS),
            subscriptions_found=len(extracted),
            new_subscriptions=len(extracted),
            subscriptions=saved_subs,
        )


def _fallback_extract() -> list[dict]:
    """Pre-parsed subscription data as fallback when AI is unavailable."""
    return [
        {"service_name": "Netflix", "amount": 649, "currency": "₹", "billing_cycle": "monthly",
         "next_payment": (date.today() + timedelta(days=30)).isoformat(), "category": "entertainment"},
        {"service_name": "Spotify Premium", "amount": 119, "currency": "₹", "billing_cycle": "monthly",
         "next_payment": (date.today() + timedelta(days=30)).isoformat(), "category": "entertainment"},
        {"service_name": "Amazon Prime", "amount": 1499, "currency": "₹", "billing_cycle": "yearly",
         "next_payment": (date.today() + timedelta(days=365)).isoformat(), "category": "entertainment"},
        {"service_name": "GitHub Pro", "amount": 330, "currency": "₹", "billing_cycle": "monthly",
         "next_payment": (date.today() + timedelta(days=30)).isoformat(), "category": "productivity"},
        {"service_name": "Google One (200GB)", "amount": 130, "currency": "₹", "billing_cycle": "monthly",
         "next_payment": (date.today() + timedelta(days=30)).isoformat(), "category": "cloud_services"},
        {"service_name": "Adobe Creative Cloud", "amount": 1675, "currency": "₹", "billing_cycle": "monthly",
         "next_payment": (date.today() + timedelta(days=30)).isoformat(), "category": "productivity"},
    ]
