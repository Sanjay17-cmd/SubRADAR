"""
AI Provider Engine — Supports Groq, Gemini, ChatGPT.
Copied from Intellina with proven patterns.
"""

import json
import re
import asyncio
from datetime import datetime, date


EXTRACTION_PROMPT = """You are a financial analysis AI. Analyze the following emails and extract subscription/billing information.

For each subscription or recurring payment found, extract:
- service_name: The name of the service or company
- amount: The payment amount (number only)
- currency: The currency symbol (default ₹ for Indian Rupee)
- billing_cycle: "monthly", "yearly", "weekly", or "quarterly"
- next_payment: The estimated next payment date in YYYY-MM-DD format (estimate based on billing cycle if not stated)
- category: One of "entertainment", "productivity", "utilities", "cloud_services", "health", "education", "finance", "other"

IMPORTANT RULES:
1. Only extract RECURRING subscriptions and bills, not one-time purchases
2. If the amount is unclear, make your best estimate
3. If the billing cycle is unclear, assume "monthly"
4. For next_payment, estimate based on the email date + billing cycle
5. Today's date is {today}

Return a JSON array of objects. If no subscriptions are found, return an empty array [].
Return ONLY valid JSON, no markdown formatting, no code blocks, just the raw JSON array.

EMAILS TO ANALYZE:
{emails}
"""


def _clean_json_response(text: str) -> list[dict]:
    """Parse AI response text into a clean list of subscription dicts."""
    text = text.strip()
    text = re.sub(r"^```json\s*", "", text)
    text = re.sub(r"^```\s*", "", text)
    text = re.sub(r"\s*```$", "", text)
    text = text.strip()

    subscriptions = json.loads(text)
    if not isinstance(subscriptions, list):
        subscriptions = [subscriptions]

    cleaned = []
    for sub in subscriptions:
        if isinstance(sub, dict) and "service_name" in sub:
            cleaned.append({
                "service_name": str(sub.get("service_name", "Unknown")),
                "amount": float(sub.get("amount", 0)),
                "currency": str(sub.get("currency", "₹")),
                "billing_cycle": str(sub.get("billing_cycle", "monthly")).lower(),
                "next_payment": str(sub.get("next_payment", "")),
                "category": str(sub.get("category", "other")).lower(),
                "detected_from_email": None,
            })
    return cleaned


# ─── GROQ (Free & Fast) ───
async def _call_groq(prompt: str, api_key: str) -> list[dict]:
    """Call Groq API (free, very fast)."""
    from groq import Groq

    client = Groq(api_key=api_key)
    print("[Groq] Calling llama-3.3-70b-versatile...")

    response = client.chat.completions.create(
        model="llama-3.3-70b-versatile",
        messages=[
            {"role": "system", "content": "You are a financial analysis assistant. Return only valid JSON."},
            {"role": "user", "content": prompt},
        ],
        temperature=0.2,
        max_tokens=4000,
    )

    text = response.choices[0].message.content
    return _clean_json_response(text)


async def _test_groq(api_key: str) -> str:
    """Test Groq connection."""
    from groq import Groq

    client = Groq(api_key=api_key)
    response = client.chat.completions.create(
        model="llama-3.3-70b-versatile",
        messages=[{"role": "user", "content": "Say 'Connection OK' in exactly 2 words."}],
        max_tokens=10,
    )
    reply = response.choices[0].message.content.strip()
    return f"✅ Groq (Llama 3.3 70B) working! Response: {reply[:50]}"


# ─── GEMINI ───
async def _call_gemini(prompt: str, api_key: str) -> list[dict]:
    """Call Google Gemini API."""
    from google import genai

    models = ["gemini-2.0-flash", "gemini-2.0-flash-lite"]
    client = genai.Client(api_key=api_key)
    last_error = None

    for model in models:
        for attempt in range(3):
            try:
                print(f"[Gemini] Trying {model} (attempt {attempt + 1})")
                response = client.models.generate_content(
                    model=model, contents=prompt
                )
                return _clean_json_response(response.text)
            except Exception as e:
                last_error = e
                if "429" in str(e) or "RESOURCE_EXHAUSTED" in str(e):
                    wait = min(15 * (attempt + 1), 60)
                    print(f"[Gemini] Rate limited, waiting {wait}s...")
                    await asyncio.sleep(wait)
                    continue
                if "404" in str(e) or "NOT_FOUND" in str(e):
                    break
                break

    raise Exception(f"All Gemini models rate-limited. Wait 24h or switch to Groq (free). Last error: {last_error}")


async def _test_gemini(api_key: str) -> str:
    """Test Gemini connection."""
    from google import genai

    models = ["gemini-2.0-flash", "gemini-2.0-flash-lite"]
    client = genai.Client(api_key=api_key)

    for model in models:
        try:
            response = client.models.generate_content(
                model=model,
                contents="Say 'Connection OK' in exactly 2 words.",
            )
            return f"✅ Gemini ({model}) working! Response: {response.text.strip()[:50]}"
        except Exception as e:
            err_str = str(e)
            if "429" in err_str or "RESOURCE_EXHAUSTED" in err_str:
                await asyncio.sleep(5)
                continue
            if "404" in err_str or "NOT_FOUND" in err_str:
                continue
            raise

    raise Exception("All Gemini models rate-limited. Your daily free quota is exhausted — wait 24h or switch to Groq (free).")


# ─── OPENAI (ChatGPT) ───
async def _call_openai(prompt: str, api_key: str) -> list[dict]:
    """Call OpenAI ChatGPT API."""
    from openai import OpenAI

    client = OpenAI(api_key=api_key)
    print("[ChatGPT] Calling gpt-3.5-turbo...")

    response = client.chat.completions.create(
        model="gpt-3.5-turbo",
        messages=[
            {"role": "system", "content": "You are a financial analysis assistant. Return only valid JSON."},
            {"role": "user", "content": prompt},
        ],
        temperature=0.2,
        max_tokens=2000,
    )

    text = response.choices[0].message.content
    return _clean_json_response(text)


async def _test_openai(api_key: str) -> str:
    """Test OpenAI connection."""
    from openai import OpenAI

    client = OpenAI(api_key=api_key)
    response = client.chat.completions.create(
        model="gpt-3.5-turbo",
        messages=[{"role": "user", "content": "Say 'Connection OK' in exactly 2 words."}],
        max_tokens=10,
    )
    reply = response.choices[0].message.content.strip()
    return f"✅ ChatGPT working! Response: {reply[:50]}"


# ─── Provider Router ───
PROVIDERS = {
    "groq": {"call": _call_groq, "test": _test_groq},
    "gemini": {"call": _call_gemini, "test": _test_gemini},
    "chatgpt": {"call": _call_openai, "test": _test_openai},
}


async def analyze_emails_with_ai(
    emails: list[dict], api_key: str, provider: str = "groq"
) -> list[dict]:
    """Send billing emails to the selected AI for structured extraction.
    Batches emails into groups of 15 to avoid context overflow."""
    if not emails:
        return []

    prov = PROVIDERS.get(provider)
    if not prov:
        raise Exception(f"Unknown AI provider: {provider}")

    BATCH_SIZE = 15
    all_results = []
    seen_services = set()

    for batch_start in range(0, len(emails), BATCH_SIZE):
        batch = emails[batch_start: batch_start + BATCH_SIZE]
        batch_num = batch_start // BATCH_SIZE + 1
        total_batches = (len(emails) + BATCH_SIZE - 1) // BATCH_SIZE
        print(f"[AI] Processing batch {batch_num}/{total_batches} ({len(batch)} emails)")

        email_texts = []
        for i, em in enumerate(batch, 1):
            email_texts.append(
                f"--- Email {i} ---\n"
                f"From: {em['from']}\n"
                f"Subject: {em['subject']}\n"
                f"Date: {em['date']}\n"
                f"Body: {em['body'][:500]}\n"
            )

        prompt = EXTRACTION_PROMPT.format(
            today=date.today().isoformat(),
            emails="\n".join(email_texts),
        )

        try:
            batch_results = await prov["call"](prompt, api_key)
            # Deduplicate by service name (case insensitive)
            for sub in batch_results:
                key = sub["service_name"].lower().strip()
                if key not in seen_services:
                    seen_services.add(key)
                    all_results.append(sub)
        except Exception as e:
            print(f"[AI] Batch {batch_num} failed: {e}")
            # Continue with other batches instead of failing entirely
            continue

    print(f"[AI] Total unique subscriptions extracted: {len(all_results)}")
    return all_results


async def test_ai_connection(api_key: str, provider: str = "groq") -> str:
    """Test AI API connection for the selected provider."""
    prov = PROVIDERS.get(provider)
    if not prov:
        raise Exception(f"Unknown AI provider: {provider}")

    return await prov["test"](api_key)


async def generate_insights_with_ai(
    subscriptions: list[dict], api_key: str, provider: str = "groq"
) -> list[str]:
    """Generate AI-powered financial suggestions — fresh every call."""
    import random

    if not subscriptions or not api_key:
        return _default_suggestions(subscriptions)

    subs_text = "\n".join(
        f"- {s['service_name']}: {s.get('currency', '₹')}{s['amount']} ({s['billing_cycle']}), category: {s.get('category', 'other')}"
        for s in subscriptions
    )

    # Random focus angle so AI gives DIFFERENT suggestions each visit
    focus_angles = [
        "Focus on: potential cost savings and cheaper alternatives for existing services.",
        "Focus on: identifying possibly unused or underutilized subscriptions worth cancelling.",
        "Focus on: spending trends, budget optimization, and monthly vs yearly plan savings.",
        "Focus on: bundling opportunities and family/group plan options to reduce costs.",
        "Focus on: free alternatives that could replace some of the paid subscriptions.",
        "Focus on: subscription fatigue, hidden costs, and overlooked recurring charges.",
        "Focus on: comparing similar services and recommending the best value option.",
        "Focus on: seasonal deals, promotional offers, and optimal renewal timing.",
    ]
    angle = random.choice(focus_angles)
    seed = random.randint(1000, 9999)

    prompt = f"""Analyze these subscriptions and provide 3-4 brief, actionable financial suggestions.
{angle}
Each suggestion should be unique, specific, and different from generic advice.
Keep each suggestion to 1-2 sentences. Return as a JSON array of strings.
Return ONLY valid JSON array, no markdown.
[Variation seed: {seed}]

Subscriptions:
{subs_text}

Today's date: {date.today().isoformat()}
"""

    try:
        prov = PROVIDERS.get(provider)
        if not prov:
            return _default_suggestions(subscriptions)

        if provider == "groq":
            from groq import Groq
            client = Groq(api_key=api_key)
            response = client.chat.completions.create(
                model="llama-3.3-70b-versatile",
                messages=[
                    {"role": "system", "content": "You are a creative financial advisor. Give fresh, varied advice each time. Return only valid JSON array of strings."},
                    {"role": "user", "content": prompt},
                ],
                temperature=0.9, max_tokens=600,
            )
            text = response.choices[0].message.content.strip()
        elif provider == "gemini":
            from google import genai
            client = genai.Client(api_key=api_key)
            for model in ["gemini-2.0-flash", "gemini-2.0-flash-lite"]:
                try:
                    response = client.models.generate_content(model=model, contents=prompt)
                    text = response.text.strip()
                    break
                except Exception:
                    continue
            else:
                return _default_suggestions(subscriptions)
        elif provider == "chatgpt":
            from openai import OpenAI
            client = OpenAI(api_key=api_key)
            response = client.chat.completions.create(
                model="gpt-3.5-turbo",
                messages=[
                    {"role": "system", "content": "You are a creative financial advisor. Give fresh, varied advice each time. Return only valid JSON array of strings."},
                    {"role": "user", "content": prompt},
                ],
                temperature=0.9, max_tokens=600,
            )
            text = response.choices[0].message.content.strip()
        else:
            return _default_suggestions(subscriptions)

        text = re.sub(r"^```json\s*", "", text)
        text = re.sub(r"^```\s*", "", text)
        text = re.sub(r"\s*```$", "", text)
        result = json.loads(text.strip())
        if isinstance(result, list):
            return [str(s) for s in result[:5]]
    except Exception as e:
        print(f"Insight generation error: {e}")

    return _default_suggestions(subscriptions)


def _default_suggestions(subscriptions: list[dict]) -> list[str]:
    """Fallback suggestions when AI is unavailable."""
    suggestions = []
    if subscriptions:
        total = sum(s.get("amount", 0) for s in subscriptions if s.get("billing_cycle") == "monthly")
        suggestions.append(
            f"You have {len(subscriptions)} active subscriptions. Review each one to ensure you're using them all."
        )
        if total > 2000:
            suggestions.append(
                f"Your monthly subscription spend is ₹{total:.0f}. Consider consolidating similar services."
            )
        suggestions.append("Check for family or student plans that might offer the same features at a lower cost.")
        suggestions.append("Set calendar reminders before free trial periods end to avoid unwanted charges.")
    return suggestions
