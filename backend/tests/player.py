from fastapi.testclient import TestClient

from app.main import app

DAILY = "/api/daily/classic"


class Player(TestClient):
    """A browser that knows how to play the daily."""

    def __init__(self):
        # https, because the cookie is only sent over an encrypted connection.
        super().__init__(app, base_url="https://testserver")

    def sign_up(self, name):
        data = {"invite": "come in", "username": name, "display_name": f"The {name}"}
        data["password"] = "plum tractor violin"
        assert self.post("/api/auth/signup", json=data).status_code == 201

    def answer(self, state, choice, **changes):
        number = state["question"]["number"]
        data = {"day": state["day"], "number": number, "choice": choice} | changes
        return self.post(f"{DAILY}/answers", json=data)

    def stop(self, state):
        return self.post(f"{DAILY}/stop", json={"day": state["day"]})

    def play(self, right_answers, wrong=0, pause=lambda: None):
        """Play to the end, with the first few answers wrong. Gives the final state."""
        state = self.post(f"{DAILY}/start").json()
        for number, right in enumerate(right_answers(state)):
            pause()
            options = state["question"]["options"]
            other = next(option for option in options if option != right)
            response = self.answer(state, other if number < wrong else right)
            assert response.status_code == 200
            assert response.json()["right"] == (number >= wrong)
            assert response.json()["answer"] == right
            state = response.json()["daily"]
        return state
