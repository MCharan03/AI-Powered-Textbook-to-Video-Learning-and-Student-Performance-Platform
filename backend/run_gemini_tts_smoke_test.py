"""
Phase 2B-1: Live Google Gemini TTS Smoke Test

Performs genuine live API requests using gemini-3.8-flash-tts on the
Gemini Enterprise Agent Platform with Application Default Credentials (ADC).

STRICT RULES:
- No mocks, no synthetic tones, no Edge TTS, no renamed audio.
- If project configuration, ADC, API enablement or IAM access is missing, the
  script reports BLOCKED with an actionable command and exits non-zero.
- Credentials, tokens and key material are never printed.
"""

import io
import json
import os
import struct
import sys
import time
import wave
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent
PROJECT_ROOT = BACKEND_DIR.parent
sys.path.insert(0, str(BACKEND_DIR))

from app.core.config import settings
from app.services.video_rendering import (
    GoogleGeminiTTSProvider,
    TTSProviderUnavailableError,
)


def analyze_wav(audio_bytes: bytes) -> dict:
    """Objective, deterministic audio validation for an artifact (no listening)."""
    with wave.open(io.BytesIO(audio_bytes), "rb") as wf:
        channels = wf.getnchannels()
        sampwidth = wf.getsampwidth()
        rate = wf.getframerate()
        frames = wf.getnframes()
        raw = wf.readframes(frames)

    if sampwidth != 2:
        raise ValueError(f"Expected 16-bit PCM, got {sampwidth * 8}-bit")

    sample_count = len(raw) // 2
    samples = struct.unpack("<" + "h" * sample_count, raw) if sample_count else ()
    peak = max((abs(s) for s in samples), default=0)
    rms = (sum(s * s for s in samples) / sample_count) ** 0.5 if sample_count else 0.0
    silent = sum(1 for s in samples if abs(s) < 40)
    crossings = sum(
        1 for a, b in zip(samples, samples[1:]) if (a < 0) != (b < 0)
    )
    duration = round(frames / float(rate), 2) if rate else 0.0

    return {
        "duration_seconds": duration,
        "sample_rate": rate,
        "channels": channels,
        "bit_depth": sampwidth * 8,
        "frames": frames,
        "peak_amplitude": peak,
        "rms_amplitude": round(rms, 1),
        "silence_ratio": round(silent / sample_count, 3) if sample_count else 1.0,
        "zero_crossing_rate": round(crossings / sample_count, 5) if sample_count else 0.0,
        "clipping": peak >= 32760,
    }


def verify_cloud_environment(project: str, location: str) -> dict:
    """
    Verifies project accessibility, API enablement and authenticated identity
    using ADC. Never prints tokens or key material.
    """
    result = {
        "project": project,
        "location": location,
        "adc_present": False,
        "identity_type": None,
        "identity_hint": None,
        "project_accessible": None,
        "aiplatform_enabled": None,
        "details": {},
    }

    try:
        import google.auth
        from google.auth.transport.requests import AuthorizedSession
    except ImportError as exc:
        result["details"]["auth_sdk_error"] = str(exc)
        return result

    try:
        creds, detected_project = google.auth.default(
            scopes=["https://www.googleapis.com/auth/cloud-platform"]
        )
        result["adc_present"] = True
        result["identity_type"] = type(creds).__name__
        # Only non-sensitive identity hints are reported.
        result["identity_hint"] = (
            getattr(creds, "service_account_email", None)
            or getattr(creds, "quota_project_id", None)
            or getattr(creds, "client_id", None)
            or "application-default-credentials"
        )
        result["details"]["detected_project"] = detected_project
    except Exception as exc:
        result["details"]["adc_error"] = f"{type(exc).__name__}: {exc}"
        return result

    try:
        session = AuthorizedSession(creds)
        r = session.get(
            f"https://cloudresourcemanager.googleapis.com/v1/projects/{project}",
            timeout=20,
        )
        result["project_accessible"] = r.status_code == 200
        result["details"]["project_http_status"] = r.status_code
        if r.status_code != 200:
            result["details"]["project_error"] = r.text[:300]

        r2 = session.get(
            f"https://serviceusage.googleapis.com/v1/projects/{project}/services/aiplatform.googleapis.com",
            timeout=20,
        )
        result["details"]["api_http_status"] = r2.status_code
        if r2.status_code == 200:
            state = r2.json().get("state")
            result["aiplatform_enabled"] = state == "ENABLED"
            result["details"]["api_state"] = state
        else:
            result["details"]["api_error"] = r2.text[:300]
    except Exception as exc:
        result["details"]["rest_error"] = f"{type(exc).__name__}: {exc}"

    return result


def _write_bytes(path: Path, data: bytes) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with open(path, "wb") as f:
        f.write(audio_bytes)


def run_gemini_tts_smoke_test():
    print("=" * 80)
    print("VEYORALABS — PHASE 2B-1: GOOGLE GEMINI TTS LIVE SMOKE TEST")
    print("=" * 80)

    project = getattr(settings, "google_cloud_project", None) or os.environ.get("GOOGLE_CLOUD_PROJECT")
    location = (
        getattr(settings, "gemini_tts_location", None)
        or getattr(settings, "google_cloud_location", None)
        or os.environ.get("GOOGLE_CLOUD_LOCATION")
        or "global"
    )
    model = getattr(settings, "gemini_tts_model", "gemini-3.8-flash-tts")

    print("\n[1] Configuration:")
    print(f"  • Model: {model}")
    print(f"  • Location: {location}")
    print(f"  • Project: {project or '<UNCONFIGURED>'}")

    if not project:
        print("\n[2] Authentication: BLOCKED [MISSING_PROJECT_CONFIGURATION]")
        print("  Set GOOGLE_CLOUD_PROJECT in backend/.env to your Google Cloud project ID.")
        print("  Then authenticate with one of:")
        print("    a) gcloud auth application-default login")
        print("    b) GOOGLE_APPLICATION_CREDENTIALS=/abs/path/service-account.json")
        print("       (service-account key path works without installing gcloud)")
        print("\nSTATUS: BLOCKED — no Google Cloud project is configured.")
        return {"status": "BLOCKED", "diagnostic_code": "MISSING_PROJECT_CONFIGURATION"}

    cloud = verify_cloud_environment(project, location)
    print("\n[2] Google Cloud environment verification:")
    print(f"  • ADC detected: {cloud['adc_present']}")
    print(f"  • Identity type: {cloud['identity_type'] or 'n/a'}")
    print(f"  • Identity hint: {cloud['identity_hint'] or 'n/a'}")
    print(f"  • Project accessible: {cloud['project_accessible']}")
    print(f"  • aiplatform.googleapis.com enabled: {cloud['aiplatform_enabled']}")
    for key, value in cloud.get("details", {}).items():
        print(f"    - {key}: {value}")

    if not cloud["adc_present"]:
        print("\nSTATUS: BLOCKED — Application Default Credentials not found.")
        print("  Run one of:")
        print("    a) gcloud auth application-default login")
        print("    b) GOOGLE_APPLICATION_CREDENTIALS=/abs/path/service-account.json")
        return {"status": "BLOCKED", "diagnostic_code": "MISSING_ADC_CREDENTIALS", "cloud": cloud}
    if cloud["project_accessible"] is False:
        print("\nSTATUS: BLOCKED — the configured project is not accessible.")
        return {"status": "BLOCKED", "diagnostic_code": "PROJECT_NOT_ACCESSIBLE", "cloud": cloud}
    if cloud["aiplatform_enabled"] is False:
        print("\nSTATUS: BLOCKED — aiplatform.googleapis.com is not enabled.")
        print(f"  Run: gcloud services enable aiplatform.googleapis.com --project {project}")
        return {"status": "BLOCKED", "diagnostic_code": "API_NOT_ENABLED", "cloud": cloud}

    output_dir = PROJECT_ROOT / "uploads" / "tests" / "gemini_tts"
    provider = GoogleGeminiTTSProvider(model=model, location=location, project=project)

    # --- Test B: single-teacher narration -----------------------------------
    teacher_text = (
        "Welcome to today's physics lesson on Newton's Second Law of Motion. "
        "Force equals mass times acceleration, that is, F equals m a. "
        "If a body of mass 5 kg accelerates at 9.8 m/s^2, the net force is 49 N. "
        "Work equals force times displacement times cosine theta, where theta is 45 degrees."
    )
    print(f"\n[3] Single-teacher narration (voice: {provider.teacher_voice})...")
    t0 = time.time()
    try:
        teacher = provider.synthesize(teacher_text, {"speaker": "Teacher"})
    except TTSProviderUnavailableError as exc:
        print(f"  ✗ FAILED: {exc}")
        return {"status": "FAIL", "test": "teacher_narration", "error": str(exc), "cloud": cloud}

    teacher_path = output_dir / "live_teacher_narration.wav"
    _write_bytes(teacher_path, teacher.audio_bytes)
    teacher_stats = analyze_wav(teacher.audio_bytes)
    print(f"  ✓ Generated in {time.time() - t0:.2f}s → {teacher_path.name}")
    print(f"  ✓ {teacher_stats}")

    if not (teacher_stats["duration_seconds"] > 1.0 and teacher_stats["rms_amplitude"] > 30 and not teacher_stats["clipping"]):
        print("  ✗ Audio validation failed (duration/silence/clipping).")
        return {"status": "FAIL", "test": "teacher_narration", "stats": teacher_stats, "cloud": cloud}

    _write_bytes(
        output_dir / "live_teacher_narration.metadata.json",
        json.dumps(
            {
                **teacher.metadata,
                "source_text": teacher_text,
                "audio_file": teacher_path.name,
                "audio_analysis": teacher_stats,
            },
            indent=2,
        ).encode("utf-8"),
    )

    # --- Test C: two-speaker dialogue ---------------------------------------
    turns = [
        {"speaker": "Teacher", "text": "Good morning, Aarav. What does Newton's first law tell us?"},
        {"speaker": "Student", "text": "An object keeps moving at constant velocity unless a net external force acts on it."},
        {"speaker": "Teacher", "text": "Correct. In SI units, one newton equals one kilogram metre per second squared."},
        {"speaker": "Student", "text": "So for a mass of 5 kilograms and an acceleration of 2 m/s^2, the force is 10 N!"},
    ]
    print(f"\n[4] Teacher–student dialogue ({provider.teacher_voice} / {provider.student_voice})...")
    t0 = time.time()
    try:
        dialogue = provider.synthesize("", {"dialogue": turns})
    except TTSProviderUnavailableError as exc:
        print(f"  ✗ FAILED: {exc}")
        return {"status": "FAIL", "test": "dialogue_synthesis", "error": str(exc), "cloud": cloud}

    dialogue_path = output_dir / "live_two_speaker_dialogue.wav"
    _write_bytes(dialogue_path, dialogue.audio_bytes)
    dialogue_stats = analyze_wav(dialogue.audio_bytes)
    print(f"  ✓ Generated in {time.time() - t0:.2f}s → {dialogue_path.name}")
    print(f"  ✓ {dialogue_stats}")

    if not (dialogue_stats["duration_seconds"] > 3.0 and dialogue_stats["rms_amplitude"] > 30 and not dialogue_stats["clipping"]):
        print("  ✗ Dialogue audio validation failed.")
        return {"status": "FAIL", "test": "dialogue_synthesis", "stats": dialogue_stats, "cloud": cloud}

    _write_bytes(
        output_dir / "live_two_speaker_dialogue.metadata.json",
        json.dumps(
            {
                **dialogue.metadata,
                "turns": turns,
                "audio_file": dialogue_path.name,
                "audio_analysis": dialogue_stats,
            },
            indent=2,
        ).encode("utf-8"),
    )

    print("\n" + "=" * 80)
    print("STATUS: PASS — genuine Google Gemini TTS audio verified.")
    print(f"Teacher sample : {teacher_path}")
    print(f"Dialogue sample: {dialogue_path}")
    print("=" * 80)

    return {
        "status": "PASS",
        "model": model,
        "teacher_audio": teacher_stats,
        "dialogue_audio": dialogue_stats,
        "teacher_sample": str(teacher_path),
        "dialogue_sample": str(dialogue_path),
        "cloud": cloud,
    }


if __name__ == "__main__":
    result = run_gemini_tts_smoke_test()
    if result.get("status") == "BLOCKED":
        sys.exit(2)
    if result.get("status") == "FAIL":
        sys.exit(1)
    sys.exit(0)
