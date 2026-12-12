import secrets
import string
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import settings
from app.database import get_db
from app.deps import get_current_user
from app.livekit_service import create_livekit_token
from app.models import Meeting, User
from app.schemas import JoinOut, MeetingCreate, MeetingOut

router = APIRouter(prefix="/meetings", tags=["Meetings"])

ALPHABET = string.ascii_lowercase


def _random_part(n: int) -> str:
    return "".join(secrets.choice(ALPHABET) for _ in range(n))


def generate_room_code(db: Session) -> str:
    # format: abc-defg-hij
    for _ in range(10):
        code = f"{_random_part(3)}-{_random_part(4)}-{_random_part(3)}"
        if not db.scalar(select(Meeting).where(Meeting.room_code == code)):
            return code
    raise HTTPException(status_code=500, detail="Could not generate room code")


def get_meeting_or_404(db: Session, room_code: str) -> Meeting:
    meeting = db.scalar(select(Meeting).where(Meeting.room_code == room_code.lower()))
    if meeting is None:
        raise HTTPException(status_code=404, detail="Meeting not found")
    return meeting


@router.post("", response_model=MeetingOut, status_code=status.HTTP_201_CREATED)
def create_meeting(
    data: MeetingCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    meeting = Meeting(
        room_code=generate_room_code(db),
        title=data.title,
        host_id=current_user.id,
    )
    db.add(meeting)
    db.commit()
    db.refresh(meeting)
    return meeting


@router.get("", response_model=list[MeetingOut])
def my_meetings(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = select(Meeting).where(Meeting.host_id == current_user.id).order_by(Meeting.created_at.desc())
    return db.scalars(query).all()


@router.get("/{room_code}", response_model=MeetingOut)
def meeting_details(
    room_code: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return get_meeting_or_404(db, room_code)


@router.post("/{room_code}/join", response_model=JoinOut)
def join_meeting(
    room_code: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    meeting = get_meeting_or_404(db, room_code)
    if meeting.status == "ended":
        raise HTTPException(status_code=400, detail="Meeting has already ended")

    token = create_livekit_token(
        room_code=meeting.room_code,
        user_id=current_user.id,
        user_name=current_user.name,
        is_host=(meeting.host_id == current_user.id),
    )

    if meeting.status == "scheduled":
        meeting.status = "live"
        db.commit()

    return JoinOut(room_code=meeting.room_code, livekit_url=settings.livekit_url, token=token)


@router.post("/{room_code}/end", response_model=MeetingOut)
def end_meeting(
    room_code: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    meeting = get_meeting_or_404(db, room_code)
    if meeting.host_id != current_user.id:
        raise HTTPException(status_code=403, detail="Only the host can end the meeting")
    if meeting.status != "ended":
        meeting.status = "ended"
        meeting.ended_at = datetime.now(timezone.utc)
        db.commit()
        db.refresh(meeting)
    return meeting