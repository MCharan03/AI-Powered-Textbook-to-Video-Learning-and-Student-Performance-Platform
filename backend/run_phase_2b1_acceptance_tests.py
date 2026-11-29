"""
Phase 2B-1 Live Acceptance Tests (VeyoraLabs) — genuine Gemini TTS only.

Runs the mandatory live acceptance checks:
    Test A — Google Cloud authentication / project / API / IAM
    Test B — Teacher-only narration WAV
    Test C — Teacher–student dialogue WAV (two distinct voices)
    Test D — Complete MP4 render through the existing Video Studio pipeline

Design rules:
- NO synthetic audio, test tones, mocks or placeholder responses.
- The existing app.db is never modified: the render test runs against a
  throw-away copy so production records and uploads stay intact.
- If credentials or the API are unavailable, the run reports BLOCKED and exits
  non-zero instead of fabricating a pass.
- Test E (human listening) is reported as a limitation: this script performs
  objective waveform validation only and never claims audio was listened to.
"""

import io
import json
import os
import shutil
import struct
import sys
import tempfile
import time
import uuid
import wave
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent
PROJECT_ROOT = BACKEND_DIR.parent

# Point the app at a disposable copy of the database BEFORE importing app code.
TEMP_DIR = Path(tempfile.mkdtemp(prefix="veyora_acceptance_"))
WORK_DB = TEMP_DIR / "acceptance.db"
try:
    shutil.copy2(PROJECT_ROOT / "app.db", WORK_DB)
except Exception as exc:  # pragma: no cover - only when app.db is absent
    print(f"FATAL: could not copy app.db for isolated acceptance run: {exc}")
    sys.exit(1)
os.environ["DATABASE_URL"] = f"sqlite:///{WORK_DB.as_posix()}"

sys.path.insert(0, str(BACKEND_DIR))

from app.core.config import settings
from app.core.database import SessionLocal
from app.models.models import (
    Subject, Chapter, Topic, Video, VideoRenderingJob
)
from app.services.video_rendering import (
    GoogleGeminiTTSProvider,
    TTSProviderUnavailableError,
    VideoGenerationService,
    LocalFFmpegVideoRenderer,
    utcnow,
)
from run_gemini_tts_smoke_test import analyze_wav, verify_cloud_environment

EVIDENCE_DIR = PROJECT_ROOT / "uploads" / "tests" / "gemini_tts"
RESULTS = {}


def write_bytes(path: Path, data: bytes) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with open(path, "wb") as f:
        f.write(data)


def save_evidence_json(name: str, payload: dict) -> None:
    write_bytes(EVIDENCE_DIR / name, json.dumps(payload, indent=2).encode("utf-8"))


# ---------------------------------------------------------------------------
# Test A — Google Cloud authentication / project / API / IAM
# ---------------------------------------------------------------------------
def test_a_authentication(project: str, location: str) -> dict:
    print("\n=== TEST A — Google Cloud authentication ===")
    if not project:
        print("BLOCKED [MISSING_PROJECT_CONFIGURATION]: set GOOGLE_CLOUD_PROJECT in backend/.env")
        return {"status": "BLOCKED", "code": "MISSING_PROJECT_CONFIGURATION"}

    cloud = verify_cloud_environment(project, location)
    print(f"  ADC present           : {cloud['adc_present']}")
    print(f"  Identity type         : {cloud['identity_type']}")
    print(f"  Identity hint         : {cloud['identity_hint']}")
    print(f"  Project accessible    : {cloud['project_accessible']}")
    print(f"  aiplatform enabled    : {cloud['aiplatform_enabled']}")
    for k, v in cloud.get("details", {}).items():
        print(f"    - {k}: {v}")

    if not cloud["adc_present"]:
        print("BLOCKED [MISSING_ADC_CREDENTIALS]: run 'gcloud auth application-default login'")
        print("  or set GOOGLE_APPLICATION_CREDENTIALS to a service-account JSON key file")
        return {"status": "BLOCKED", "code": "MISSING_ADC_CREDENTIALS", "cloud": cloud}
    if cloud["project_accessible"] is False:
        print("BLOCKED [PROJECT_NOT_ACCESSIBLE]")
        return {"status": "BLOCKED", "code": "PROJECT_NOT_ACCESSIBLE", "cloud": cloud}
    if cloud["aiplatform_enabled"] is False:
        print(f"BLOCKED [API_NOT_ENABLED]: gcloud services enable aiplatform.googleapis.com --project {project}")
        return {"status": "BLOCKED", "code": "API_NOT_ENABLED", "cloud": cloud}

    # IAM is verified authoritatively by the live TTS calls in Tests B/C.
    return {"status": "PASS", "cloud": cloud}


# ---------------------------------------------------------------------------
# Test B — Teacher narration
# ---------------------------------------------------------------------------
TEACHER_SCRIPT = (
    "Good morning, students. Today we study Newton's Second Law of Motion. "
    "Net force equals mass times acceleration, that is, F equals m a. "
    "Consider a body of mass 5 kilograms accelerating at 9.8 m/s^2. "
    "The net force is 5 times 9.8, which is 49 N. "
    "For an engine producing 5 kilowatts of power, the energy delivered in 10 seconds is 50 kilojoules."
)


def test_b_teacher_narration(provider: GoogleGeminiTTSProvider) -> dict:
    print("\n=== TEST B — Teacher-only narration ===")
    print(f"  Voice: {provider.teacher_voice} | Model: {provider.model}")
    t0 = time.time()
    try:
        result = provider.synthesize(TEACHER_SCRIPT, {"speaker": "Teacher"})
    except TTSProviderUnavailableError as exc:
        print(f"  FAILED: {exc}")
        return {"status": "FAIL", "error": str(exc)}

    stats = analyze_wav(result.audio_bytes)
    path = EVIDENCE_DIR / "phase2b1_teacher_narration.wav"
    write_bytes(path, result.audio_bytes)
    print(f"  Generated in {time.time() - t0:.2f}s -> {path}")
    print(f"  {stats}")

    ok = (
        stats["duration_seconds"] > 5.0
        and 44100 == stats["sample_rate"]
        and stats["channels"] == 1
        and stats["rms_amplitude"] > 30
        and not stats["clipping"]
    )
    save_evidence_json(
        "phase2b1_teacher_narration.metadata.json",
        {
            **result.metadata,
            "source_script": TEACHER_SCRIPT,
            "audio_file": path.name,
            "audio_analysis": stats,
            "validation_status": "PASS" if ok else "FAIL",
        },
    )
    return {"status": "PASS" if ok else "FAIL", "path": str(path), "stats": stats, "metadata": result.metadata}


# ---------------------------------------------------------------------------
# Test C — Teacher–student dialogue (production dialogue path)
# ---------------------------------------------------------------------------
DIALOGUE_TURNS = [
    {"speaker": "Teacher", "text": "Aarav, what happens to acceleration when the net force doubles but the mass stays the same?"},
    {"speaker": "Student", "text": "Acceleration doubles too, because acceleration is directly proportional to net force."},
    {"speaker": "Teacher", "text": "Exactly. And if the mass doubles while the force is constant?"},
    {"speaker": "Student", "text": "Then acceleration is halved, since mass and acceleration are inversely proportional."},
    {"speaker": "Teacher", "text": "Well done. Remember that one newton equals one kilogram metre per second squared."},
]


def test_c_dialogue(provider: GoogleGeminiTTSProvider) -> dict:
    print("\n=== TEST C — Teacher–student dialogue ===")
    print(f"  Teacher voice: {provider.teacher_voice} | Student voice: {provider.student_voice}")
    t0 = time.time()
    try:
        result = provider.synthesize("", {"dialogue": DIALOGUE_TURNS})
    except TTSProviderUnavailableError as exc:
        print(f"  FAILED: {exc}")
        return {"status": "FAIL", "error": str(exc)}

    stats = analyze_wav(result.audio_bytes)
    path = EVIDENCE_DIR / "phase2b1_teacher_student_dialogue.wav"
    write_bytes(path, result.audio_bytes)
    print(f"  Generated in {time.time() - t0:.2f}s -> {path}")
    print(f"  {stats}")

    turns_meta = result.metadata.get("speaker_config", {}).get("turns", [])
    voices = [t.get("voice") for t in turns_meta]
    order_ok = [t.get("speaker") for t in turns_meta] == [t["speaker"] for t in DIALOGUE_TURNS]
    distinct_ok = voices[:2] == [provider.teacher_voice, provider.student_voice] and voices[0] != voices[1]
    ok = (
        stats["duration_seconds"] > 5.0
        and stats["rms_amplitude"] > 30
        and not stats["clipping"]
        and order_ok
        and distinct_ok
    )

    save_evidence_json(
        "phase2b1_teacher_student_dialogue.metadata.json",
        {
            **result.metadata,
            "dialogue_turns": DIALOGUE_TURNS,
            "audio_file": path.name,
            "audio_analysis": stats,
            "speaker_order_preserved": order_ok,
            "voices_distinct": distinct_ok,
            "validation_status": "PASS" if ok else "FAIL",
        },
    )
    return {
        "status": "PASS" if ok else "FAIL",
        "path": str(path),
        "stats": stats,
        "voices": voices,
        "speaker_order_preserved": order_ok,
        "voices_distinct": distinct_ok,
    }


# ---------------------------------------------------------------------------
# Test D — Complete video render with genuine audio (isolated DB copy)
# ---------------------------------------------------------------------------
RENDER_SCRIPT_SECTIONS = [
    {
        "scene_number": 1,
        "type": "INTRO",
        "title": "Introduction to Newton's Second Law",
        "narration": "Welcome to today's physics lesson. We will understand why objects accelerate when a net force acts on them.",
        "speaker": "Teacher",
        "visual_type": "TITLE_CARD",
        "on_screen_text": "Newton's Second Law of Motion",
        "formula": "F = m * a",
        "source_pages": [1],
    },
    {
        "scene_number": 2,
        "type": "CONCEPT",
        "title": "Force, Mass and Acceleration",
        "narration": "Acceleration is directly proportional to the net force and inversely proportional to the mass of the object.",
        "speaker": "Teacher",
        "visual_type": "DIAGRAM",
        "on_screen_text": "a = F / m",
        "formula": "a = F / m",
        "source_pages": [1],
    },
    {
        "scene_number": 3,
        "type": "CONVERSATION",
        "title": "Student Question",
        "narration": "Teacher, if the mass of a cart is doubled but the push stays the same, does the acceleration change?",
        "speaker": "Student",
        "visual_type": "DIAGRAM",
        "on_screen_text": "Same force, double mass",
        "source_pages": [1],
    },
    {
        "scene_number": 4,
        "type": "WORKED_EXAMPLE",
        "title": "Worked Example",
        "narration": "Yes, it becomes half. For a mass of 10 kilograms and a force of 20 newtons, the acceleration is 2 meters per second squared.",
        "speaker": "Teacher",
        "visual_type": "FORMULA_CARD",
        "on_screen_text": "a = 20 N / 10 kg = 2 m/s^2",
        "formula": "a = F / m",
        "source_pages": [1],
    },
]

SCRIPT_MARKER = "[PHASE2B1 ACCEPTANCE]"


def test_d_full_render(provider: GoogleGeminiTTSProvider) -> dict:
    print("\n=== TEST D — Complete video render (genuine audio, isolated DB) ===")
    db = SessionLocal()
    try:
        subject = Subject(name=f"Phase 2B-1 Acceptance {uuid.uuid4().hex[:6]}", created_by=1)
        db.add(subject)
        db.commit()
        chapter = Chapter(subject_id=subject.id, title="Dynamics", status="APPROVED")
        db.add(chapter)
        db.commit()
        topic = Topic(chapter_id=chapter.id, title="Newton's Second Law", status="APPROVED")
        db.add(topic)
        db.commit()

        video = Video(
            topic_id=topic.id,
            title=f"{SCRIPT_MARKER} Newton's Second Law",
            description="Phase 2B-1 acceptance render",
            status="REVIEW",
            script_status="SCRIPT_APPROVED",
            script_data={"title": "Newton's Second Law", "narration_style": "conversation", "sections": RENDER_SCRIPT_SECTIONS},
            duration_seconds=330,
            estimated_duration_seconds=330,
            source_start_page=1,
        )
        db.add(video)
        db.commit()
        db.refresh(video)

        job = VideoRenderingJob(
            job_id=f"job_phase2b1_{uuid.uuid4().hex[:8]}",
            video_id=video.id,
            stage_number=1,
            stage_name="Preparing script and scenes",
            status="PENDING",
            progress=0.0,
            total_scenes=len(RENDER_SCRIPT_SECTIONS),
            started_at=utcnow(),
        )
        db.add(job)
        db.commit()

        service = VideoGenerationService(tts_engine=provider)
        t0 = time.time()
        rendered = service.run_rendering_pipeline(job.job_id, db, force=True)
        elapsed = round(time.time() - t0, 1)

        db.refresh(job)
        print(f"  Pipeline finished in {elapsed}s | render_status={rendered.render_status}")
        if rendered.render_status != "RENDERED" or not rendered.video_storage_key:
            return {
                "status": "FAIL",
                "error": rendered.render_error or job.error_message,
                "render_status": rendered.render_status,
            }

        local_mp4 = os.path.join(service.storage.base_dir, rendered.video_storage_key)
        probe = LocalFFmpegVideoRenderer().probe_media(local_mp4)
        print(f"  MP4: {local_mp4}")
        print(f"  Probe: {probe}")

        evidence_mp4 = EVIDENCE_DIR / "phase2b1_complete_render.mp4"
        shutil.copy2(local_mp4, evidence_mp4)

        # Confirm the master audio actually came from Gemini TTS, not a fallback.
        audio_ok = (rendered.tts_engine or "").lower().startswith("gemini")
        audio_path = os.path.join(service.storage.base_dir, rendered.audio_storage_key or "")
        audio_stats = None
        if rendered.audio_storage_key and os.path.exists(audio_path):
            with open(audio_path, "rb") as af:
                audio_stats = analyze_wav(af.read())

        ok = bool(probe.get("has_video") and probe.get("has_audio") and probe.get("duration", 0) > 0 and audio_ok)

        save_evidence_json(
            "phase2b1_complete_render.metadata.json",
            {
                "video_id": video.id,
                "job_id": job.job_id,
                "render_status": rendered.render_status,
                "tts_engine": rendered.tts_engine,
                "voice": provider.teacher_voice,
                "duration_seconds": rendered.actual_duration_seconds,
                "probe": probe,
                "master_audio_analysis": audio_stats,
                "mp4_evidence": str(evidence_mp4),
                "pipeline_elapsed_seconds": elapsed,
                "validation_status": "PASS" if ok else "FAIL",
            },
        )
        return {
            "status": "PASS" if ok else "FAIL",
            "video_id": video.id,
            "mp4_path": str(evidence_mp4),
            "probe": probe,
            "tts_engine": rendered.tts_engine,
            "duration_seconds": rendered.actual_duration_seconds,
            "master_audio": audio_stats,
        }
    finally:
        db.close()


def main() -> int:
    print("=" * 80)
    print("VEYORALABS — PHASE 2B-1 LIVE ACCEPTANCE TESTS")
    print("=" * 80)

    project = getattr(settings, "google_cloud_project", None) or os.environ.get("GOOGLE_CLOUD_PROJECT")
    location = (
        getattr(settings, "gemini_tts_location", None)
        or getattr(settings, "google_cloud_location", None)
        or "global"
    )
    model = getattr(settings, "gemini_tts_model", "gemini-3.8-flash-tts")
    print(f"Model: {model} | Location: {location} | Project: {project or '<UNCONFIGURED>'}")
    print(f"Isolated DB: {WORK_DB}")

    RESULTS["test_a"] = test_a_authentication(project, location)
    if RESULTS["test_a"]["status"] != "PASS":
        print("\nAcceptance cannot continue without Google Cloud authentication.")
        save_evidence_json("phase2b1_acceptance_results.json", RESULTS)
        return 2

    provider = GoogleGeminiTTSProvider(model=model, location=location, project=project)

    RESULTS["test_b"] = test_b_teacher_narration(provider)
    if RESULTS["test_b"]["status"] != "PASS":
        save_evidence_json("phase2b1_acceptance_results.json", RESULTS)
        return 1

    RESULTS["test_c"] = test_c_dialogue(provider)
    if RESULTS["test_c"]["status"] != "PASS":
        save_evidence_json("phase2b1_acceptance_results.json", RESULTS)
        return 1

    RESULTS["test_d"] = test_d_full_render(provider)
    if RESULTS["test_d"]["status"] != "PASS":
        save_evidence_json("phase2b1_acceptance_results.json", RESULTS)
        return 1

    RESULTS["test_e"] = {
        "status": "NOT_PERFORMED_BY_SCRIPT",
        "note": (
            "Subjective listening was not performed by this automated script. "
            "Objective validation only: duration, sample rate, channels, RMS, peak, "
            "silence ratio, clipping and speaker/voice metadata. Listen to the WAV "
            "artifacts manually for a subjective quality judgement."
        ),
    }
    save_evidence_json("phase2b1_acceptance_results.json", RESULTS)

    print("\n" + "=" * 80)
    print("STATUS: PASS — genuine Gemini TTS narration, dialogue and MP4 verified.")
    print(f"Teacher WAV : {RESULTS['test_b']['path']}")
    print(f"Dialogue WAV: {RESULTS['test_c']['path']}")
    print(f"MP4         : {RESULTS['test_d']['mp4_path']}")
    print("=" * 80)
    return 0


if __name__ == "__main__":
    sys.exit(main())
