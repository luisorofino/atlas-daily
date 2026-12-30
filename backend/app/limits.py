"""Limits on how often something may happen."""

import time
from collections import deque
from threading import Lock

from fastapi import HTTPException, Request
from starlette.types import ASGIApp, Message, Receive, Scope, Send

# More keys than this means that someone is making them up. Old ones are then removed.
MANY_KEYS = 10_000


class Limiter:
    """Allows `most` events per key in any period of `seconds`.

    It counts in memory. That is enough while there is one server, and it doesn't wake
    up the database. The counts start again when the server restarts.
    """

    def __init__(self, most: int, seconds: float) -> None:
        self.most = most
        self.seconds = seconds
        self.events: dict[str, deque[float]] = {}
        self.lock = Lock()

    def use(self, key: str) -> int:
        """Count an event and return 0, or return how many seconds to wait first."""
        now = time.monotonic()
        # Requests run at the same time. The lock stops two of them from both taking
        # the last place.
        with self.lock:
            if key not in self.events and len(self.events) >= MANY_KEYS:
                self._remove_old(now)
            events = self.events.setdefault(key, deque())
            while events and events[0] <= now - self.seconds:
                events.popleft()
            if len(events) >= self.most:
                return int(events[0] + self.seconds - now) + 1
            events.append(now)
            return 0

    def forget(self, key: str) -> None:
        with self.lock:
            self.events.pop(key, None)

    def clear(self) -> None:
        self.events.clear()

    def _remove_old(self, now: float) -> None:
        for key, events in list(self.events.items()):
            if not events or events[-1] <= now - self.seconds:
                del self.events[key]
        if len(self.events) >= MANY_KEYS:
            # All of them are recent. Forgetting them is better than running out of memory.
            self.events.clear()


def visitor(request: Request) -> str:
    """The visitor's address, as the host passes it on.

    Someone who tries can fake it, so this only stops simple floods. Limits that matter
    for security must not depend on it.
    """
    forwarded = request.headers.get("X-Forwarded-For", "").split(",")[0].strip()
    return forwarded[:45] or (request.client.host if request.client else "")


# For one visitor, over all endpoints. Playing normally stays far below it.
requests = Limiter(most=120, seconds=60)


class SmallRequests:
    """Refuses requests with a lot of data. Nothing we accept is bigger than a form.

    It counts while the data arrives, because a request doesn't have to say its size.
    """

    def __init__(self, app: ASGIApp, most: int) -> None:
        self.app = app
        self.most = most

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        received = 0

        async def counted() -> Message:
            nonlocal received
            message = await receive()
            received += len(message.get("body", b""))
            if received > self.most:
                raise HTTPException(413, "Too much data.")
            return message

        await self.app(scope, counted, send)
