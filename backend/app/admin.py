"""What only the admin may do with the accounts of other players.

Everybody else changes only their own account, in accounts.py. The admin is the account
named in ADMIN_USERNAME, and never sees a username or a password.
"""

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException

from app.accounts import (
    ChangeName,
    CurrentUser,
    delete_user,
    is_admin,
    same_site,
    save_new_name,
    valid_display_name,
)
from app.db import DbSession
from app.models import User
from app.players import find_player


def require_admin(user: CurrentUser) -> User:
    if not is_admin(user):
        raise HTTPException(403, "Only the admin can do this.")
    return user


# On the router, so that a new endpoint here can't forget it.
router = APIRouter(
    prefix="/api/admin", dependencies=[Depends(same_site), Depends(require_admin)]
)


def somebody_else(player_id: int, user: CurrentUser, session: DbSession) -> User:
    player = find_player(session, player_id)
    if player.id == user.id:
        # That asks for the password, so an open session isn't enough.
        raise HTTPException(409, "Change your own account on your account page.")
    return player


OtherPlayer = Annotated[User, Depends(somebody_else)]


@router.patch("/players/{player_id}", status_code=204)
def rename_player(data: ChangeName, player: OtherPlayer, session: DbSession) -> None:
    player.display_name = valid_display_name(data.display_name, player.username)
    save_new_name(session)
    session.commit()


@router.delete("/players/{player_id}", status_code=204)
def delete_player(player: OtherPlayer, session: DbSession) -> None:
    delete_user(session, player)
