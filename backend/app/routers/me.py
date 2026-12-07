"""GET /api/me: the signed-in user (D14)."""

from fastapi import APIRouter

from backend.app.auth import CurrentUser
from backend.app.schemas import Me

router = APIRouter(prefix="/api", tags=["me"])


@router.get("/me")
def get_me(user: CurrentUser) -> Me:
    return Me(id=user.id, name=user.name, email=user.email)
