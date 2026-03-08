from fastapi import APIRouter, HTTPException
from database import get_setting, set_setting
from models import SettingsUpdate, SettingsResponse, AuthCodeRequest
import httpx
import os
from dotenv import load_dotenv

load_dotenv()

GOOGLE_CLIENT_ID = os.getenv("GOOGLE_CLIENT_ID")
GOOGLE_CLIENT_SECRET = os.getenv("GOOGLE_CLIENT_SECRET")
GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token"
GOOGLE_USERINFO_URL = "https://www.googleapis.com/oauth2/v3/userinfo"

router = APIRouter(prefix="/api", tags=["settings"])


# ─── Google OAuth ─────────────────────────────────────

@router.post("/auth/google")
async def google_auth(req: AuthCodeRequest):
    """Exchange Google authorization code for access token."""
    async with httpx.AsyncClient() as client:
        token_resp = await client.post(
            GOOGLE_TOKEN_URL,
            data={
                "code": req.code,
                "client_id": GOOGLE_CLIENT_ID,
                "client_secret": GOOGLE_CLIENT_SECRET,
                "redirect_uri": "http://localhost:5173",
                "grant_type": "authorization_code",
            },
        )

        if token_resp.status_code != 200:
            raise HTTPException(status_code=400, detail=f"Token exchange failed: {token_resp.text}")

        tokens = token_resp.json()
        access_token = tokens.get("access_token")

        if not access_token:
            raise HTTPException(status_code=400, detail="No access token received")

        # Fetch user info
        user_resp = await client.get(
            GOOGLE_USERINFO_URL,
            headers={"Authorization": f"Bearer {access_token}"},
        )

        user_info = {}
        if user_resp.status_code == 200:
            ui = user_resp.json()
            user_info = {
                "email": ui.get("email", ""),
                "name": ui.get("name", ""),
                "picture": ui.get("picture", ""),
            }

    return {
        "access_token": access_token,
        "user": user_info,
    }


# ─── AI Settings ────────────────────────────────────

@router.get("/settings", response_model=SettingsResponse)
async def get_settings():
    """Retrieve current AI configuration."""
    ai_key = await get_setting("ai_api_key")
    ai_provider = await get_setting("ai_provider") or "groq"

    return SettingsResponse(
        ai_configured=bool(ai_key),
        ai_provider=ai_provider,
    )


@router.post("/settings")
async def update_settings(settings: SettingsUpdate):
    """Update AI configuration."""
    if settings.ai_api_key is not None:
        await set_setting("ai_api_key", settings.ai_api_key)
    if settings.ai_provider is not None:
        await set_setting("ai_provider", settings.ai_provider)

    return {"status": "ok", "message": "Settings updated successfully"}


@router.post("/settings/test-ai")
async def test_ai_conn():
    """Test AI API connection with stored key."""
    ai_key = await get_setting("ai_api_key")
    provider = await get_setting("ai_provider") or "groq"

    if not ai_key:
        raise HTTPException(status_code=400, detail="AI API key not configured. Enter your key and click Save first.")

    try:
        from ai_engine import test_ai_connection
        message = await test_ai_connection(api_key=ai_key, provider=provider)
        return {"status": "ok", "message": message}
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"AI connection failed: {str(e)}")
