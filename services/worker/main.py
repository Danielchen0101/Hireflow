import asyncio
import contextlib
import logging
from contextlib import asynccontextmanager
from datetime import datetime, timezone

from fastapi import FastAPI
from playwright.async_api import async_playwright

from config import settings
from db import get_supabase

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("jobpilot-worker")


async def emit_event(application_id: str, status: str, message: str, metadata: dict | None = None) -> None:
    supabase = get_supabase()
    supabase.table("application_events").insert(
        {
            "application_id": application_id,
            "status": status,
            "message": message,
            "metadata": metadata or {},
        }
    ).execute()


async def update_application(application_id: str, status: str, last_error: str | None = None) -> None:
    supabase = get_supabase()
    payload = {"status": status, "last_error": last_error}

    if status == "submitted":
        payload["applied_at"] = datetime.now(timezone.utc).isoformat()

    supabase.table("applications").update(payload).eq("id", application_id).execute()


async def update_task(task_id: str, status: str, last_error: str | None = None) -> None:
    supabase = get_supabase()
    payload = {"status": status, "last_error": last_error}

    if status == "completed":
        payload["completed_at"] = datetime.now(timezone.utc).isoformat()

    supabase.table("automation_tasks").update(payload).eq("id", task_id).execute()


async def run_placeholder_playwright(job_url: str) -> None:
    # This is intentionally lightweight for MVP v1. It proves out browser wiring
    # without implementing site-specific automation flows yet.
    async with async_playwright() as playwright:
        browser = await playwright.chromium.launch(headless=True)
        page = await browser.new_page()
        await page.goto(job_url, wait_until="domcontentloaded")
        await asyncio.sleep(1)
        await browser.close()


async def process_task(task: dict) -> None:
    task_id = task["id"]
    application_id = task["application_id"]
    payload = task.get("payload") or {}
    job_url = payload.get("job_url") or "https://example.com"

    try:
        await update_task(task_id, "running")
        await update_application(application_id, "running")
        await emit_event(application_id, "running", "Worker started apply task.")

        await run_placeholder_playwright(job_url)

        await update_application(application_id, "submitted")
        await emit_event(application_id, "submitted", "Placeholder Playwright flow completed.")
        await update_task(task_id, "completed")
    except Exception as exc:
        logger.exception("Task %s failed", task_id)
        await update_application(application_id, "failed", str(exc))
        await emit_event(application_id, "failed", "Worker failed to submit application.", {"error": str(exc)})
        await update_task(task_id, "failed", str(exc))


async def poll_once() -> None:
    supabase = get_supabase()
    response = (
        supabase.table("automation_tasks")
        .select("id, application_id, payload, attempts, max_attempts, status")
        .eq("status", "pending")
        .order("created_at")
        .limit(1)
        .execute()
    )

    tasks = response.data or []

    if not tasks:
        return

    task = tasks[0]

    supabase.table("automation_tasks").update(
        {
            "status": "running",
            "attempts": (task.get("attempts") or 0) + 1,
        }
    ).eq("id", task["id"]).execute()

    await process_task(task)


async def poll_forever() -> None:
    while True:
        await poll_once()
        await asyncio.sleep(settings.poll_interval_seconds)


@asynccontextmanager
async def lifespan(_: FastAPI):
    poller = asyncio.create_task(poll_forever())
    yield
    poller.cancel()
    with contextlib.suppress(asyncio.CancelledError):
        await poller


app = FastAPI(title="JobPilot Worker", lifespan=lifespan)


@app.get("/health")
async def health() -> dict:
    return {"status": "ok"}
