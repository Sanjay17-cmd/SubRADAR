from pydantic import BaseModel
from typing import Optional, List
from datetime import date


class SettingsUpdate(BaseModel):
    ai_api_key: Optional[str] = None
    ai_provider: Optional[str] = "groq"


class SettingsResponse(BaseModel):
    ai_configured: bool = False
    ai_provider: str = "groq"


class SubscriptionItem(BaseModel):
    id: Optional[int] = None
    service_name: str
    amount: float
    currency: str = "₹"
    billing_cycle: str  # "monthly", "yearly", "weekly"
    next_payment: Optional[str] = None
    category: str = "other"
    detected_from_email: Optional[str] = None
    created_at: Optional[str] = None


class ScanRequest(BaseModel):
    access_token: str


class ScanResult(BaseModel):
    emails_scanned: int
    subscriptions_found: int
    new_subscriptions: int
    subscriptions: List[SubscriptionItem]


class NotificationItem(BaseModel):
    id: int
    service_name: str
    amount: float
    currency: str
    next_payment: str
    days_until: int
    urgency: str  # "critical", "warning", "normal"
    category: str


class InsightsResponse(BaseModel):
    total_monthly: float
    total_yearly: float
    currency: str
    category_breakdown: dict
    subscription_count: int
    suggestions: List[str]


class AuthCodeRequest(BaseModel):
    code: str
