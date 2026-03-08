from fastapi import APIRouter
from datetime import date, datetime
from models import InsightsResponse, NotificationItem
from database import get_all_subscriptions, get_setting
from ai_engine import generate_insights_with_ai

router = APIRouter(prefix="/api", tags=["insights"])


@router.get("/insights", response_model=InsightsResponse)
async def get_insights():
    """Generate financial insights from subscription data."""
    subs = await get_all_subscriptions()
    ai_key = await get_setting("ai_api_key")
    ai_provider = await get_setting("ai_provider") or "groq"

    # Calculate totals
    monthly_total = 0
    yearly_total = 0
    category_breakdown = {}

    for sub in subs:
        amount = sub["amount"]
        cycle = sub["billing_cycle"]

        if cycle == "monthly":
            monthly_total += amount
            yearly_total += amount * 12
        elif cycle == "yearly":
            monthly_total += amount / 12
            yearly_total += amount
        elif cycle == "weekly":
            monthly_total += amount * 4.33
            yearly_total += amount * 52
        elif cycle == "quarterly":
            monthly_total += amount / 3
            yearly_total += amount * 4

        cat = sub.get("category", "other")
        if cat not in category_breakdown:
            category_breakdown[cat] = 0
        category_breakdown[cat] += amount if cycle == "monthly" else (
            amount / 12 if cycle == "yearly" else
            amount * 4.33 if cycle == "weekly" else
            amount / 3
        )

    monthly_total = round(monthly_total, 2)
    yearly_total = round(yearly_total, 2)
    category_breakdown = {k: round(v, 2) for k, v in category_breakdown.items()}

    # Get AI suggestions
    suggestions = await generate_insights_with_ai(subs, ai_key, ai_provider)

    return InsightsResponse(
        total_monthly=monthly_total,
        total_yearly=yearly_total,
        currency="₹",
        category_breakdown=category_breakdown,
        subscription_count=len(subs),
        suggestions=suggestions,
    )


@router.get("/notifications")
async def get_notifications():
    """Get upcoming payment notifications with urgency levels."""
    subs = await get_all_subscriptions(sort_by="next_payment")
    today = date.today()
    notifications = []

    for sub in subs:
        next_pay = sub.get("next_payment")
        if not next_pay:
            continue

        try:
            pay_date = date.fromisoformat(next_pay)
        except (ValueError, TypeError):
            continue

        days_until = (pay_date - today).days

        if days_until < 0:
            urgency = "overdue"
        elif days_until <= 1:
            urgency = "critical"
        elif days_until <= 3:
            urgency = "warning"
        elif days_until <= 7:
            urgency = "soon"
        else:
            urgency = "normal"

        notifications.append(NotificationItem(
            id=sub["id"],
            service_name=sub["service_name"],
            amount=sub["amount"],
            currency=sub.get("currency", "₹"),
            next_payment=next_pay,
            days_until=days_until,
            urgency=urgency,
            category=sub.get("category", "other"),
        ))

    return {"notifications": notifications}
