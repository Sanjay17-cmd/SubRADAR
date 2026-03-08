"""
Gmail Service — Fetches emails via Gmail API (OAuth2) and filters for billing/subscription emails.
Merges AIDS Gmail API fetching with Intellina's keyword billing filter.
"""

import httpx
import re

GMAIL_API_BASE = "https://gmail.googleapis.com/gmail/v1/users/me"

# Billing keywords from Intellina
BILLING_KEYWORDS = [
    "subscription", "billing", "invoice", "payment", "receipt",
    "renewal", "charged", "autopay", "auto-pay", "recurring",
    "monthly charge", "yearly charge", "plan renewal",
    "your bill", "payment confirmation", "order confirmation",
    "premium", "membership", "debit", "transaction",
    "unsubscribe", "newsletter",
]


def is_billing_email(subject: str, body: str) -> bool:
    """Check if an email is likely billing/subscription-related."""
    combined = (subject + " " + body).lower()
    return any(kw in combined for kw in BILLING_KEYWORDS)


async def fetch_emails(access_token: str, max_results: int = 200) -> tuple[list[dict], list[dict]]:
    """
    Fetch emails via Gmail API and filter for billing/subscription emails.
    Returns (all_emails, billing_emails) tuple.
    all_emails: ALL fetched emails for the Emails page.
    billing_emails: only billing-related ones for AI processing.
    """
    headers = {"Authorization": f"Bearer {access_token}"}

    async with httpx.AsyncClient(timeout=60.0) as client:
        # Step 1: List message IDs
        all_ids = []
        next_page = None

        while len(all_ids) < max_results:
            params = {"maxResults": min(50, max_results - len(all_ids))}
            if next_page:
                params["pageToken"] = next_page

            resp = await client.get(
                f"{GMAIL_API_BASE}/messages",
                headers=headers,
                params=params,
            )
            resp.raise_for_status()
            data = resp.json()

            messages = data.get("messages", [])
            all_ids.extend([m["id"] for m in messages])

            next_page = data.get("nextPageToken")
            if not next_page:
                break

        print(f"[Gmail] Fetched {len(all_ids)} message IDs")

        # Step 2: Fetch full messages in batches
        all_emails = []
        billing_emails = []
        batch_size = 20

        for i in range(0, len(all_ids), batch_size):
            batch_ids = all_ids[i: i + batch_size]
            tasks = [
                client.get(
                    f"{GMAIL_API_BASE}/messages/{mid}",
                    headers=headers,
                    params={"format": "full"},
                )
                for mid in batch_ids
            ]

            responses = []
            for task in tasks:
                try:
                    r = await task
                    r.raise_for_status()
                    responses.append(r.json())
                except Exception as e:
                    print(f"[Gmail] Error fetching message: {e}")
                    continue

            for msg_data in responses:
                try:
                    email_data = _parse_gmail_message(msg_data)
                    if email_data:
                        all_emails.append(email_data)
                        if is_billing_email(email_data["subject"], email_data["body"]):
                            billing_emails.append(email_data)
                except Exception as e:
                    print(f"[Gmail] Error parsing message: {e}")
                    continue

        print(f"[Gmail] Found {len(billing_emails)} billing/subscription emails out of {len(all_emails)}")
        return all_emails, billing_emails


def _parse_gmail_message(msg_data: dict) -> dict | None:
    """Parse a Gmail API message into {subject, from, date, body}."""
    headers = msg_data.get("payload", {}).get("headers", [])
    header_map = {h["name"].lower(): h["value"] for h in headers}

    subject = header_map.get("subject", "(No Subject)")
    sender = header_map.get("from", "Unknown")
    date_str = header_map.get("date", "")

    # Extract body
    body = _extract_body(msg_data.get("payload", {}))
    snippet = msg_data.get("snippet", "")

    # Use snippet if body extraction failed
    if not body:
        body = snippet

    return {
        "subject": subject,
        "from": sender,
        "date": date_str,
        "body": body[:3000],  # Limit body length
    }


def _extract_body(payload: dict) -> str:
    """Extract plain text body from Gmail API payload."""
    import base64

    body_text = ""

    # Check for direct body
    body_data = payload.get("body", {}).get("data", "")
    if body_data:
        try:
            decoded = base64.urlsafe_b64decode(body_data).decode("utf-8", errors="replace")
            if payload.get("mimeType", "").startswith("text/html"):
                decoded = re.sub(r"<[^>]+>", " ", decoded)
            body_text = decoded
        except Exception:
            pass

    # Check parts (multipart emails)
    parts = payload.get("parts", [])
    for part in parts:
        mime_type = part.get("mimeType", "")
        part_body = part.get("body", {}).get("data", "")

        if part_body and mime_type == "text/plain":
            try:
                decoded = base64.urlsafe_b64decode(part_body).decode("utf-8", errors="replace")
                body_text = decoded
                break  # Prefer plain text
            except Exception:
                pass
        elif part_body and mime_type == "text/html" and not body_text:
            try:
                decoded = base64.urlsafe_b64decode(part_body).decode("utf-8", errors="replace")
                body_text = re.sub(r"<[^>]+>", " ", decoded)
            except Exception:
                pass

        # Recurse into nested parts
        if part.get("parts"):
            nested = _extract_body(part)
            if nested and not body_text:
                body_text = nested

    # Clean up whitespace
    body_text = re.sub(r"\s+", " ", body_text).strip()
    return body_text
