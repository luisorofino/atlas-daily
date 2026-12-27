"""Copy our quizzes into the database: python -m app.load_quizzes

Safe to run on every start. Those of the players are left alone.
"""

from sqlalchemy import delete, select, update
from sqlalchemy.orm import Session

from app.db import SessionLocal
from app.models import Quiz, QuizScore
from app.our_quizzes import OUR_QUIZZES, OurQuiz


def load_quizzes(session: Session, quizzes: list[OurQuiz]) -> None:
    query = select(Quiz).where(Quiz.owner_id.is_(None))
    known = {quiz.slug: quiz for quiz in session.scalars(query)}
    for ours in quizzes:
        recipe = ours.recipe.model_dump()
        quiz = known.pop(ours.slug, None)
        if quiz is None:
            quiz = Quiz(slug=ours.slug)
            session.add(quiz)
        elif (quiz.recipe, quiz.seconds) != (recipe, ours.seconds):
            # It is another quiz now, so the old results can't be compared.
            session.execute(delete(QuizScore).where(QuizScore.quiz_id == quiz.id))
        quiz.titles, quiz.recipe = ours.title, recipe
        quiz.seconds, quiz.is_public = ours.seconds, True
    # Those we took off the list are hidden, not deleted, in case they come back.
    gone = [quiz.id for quiz in known.values()]
    session.execute(update(Quiz).where(Quiz.id.in_(gone)).values(is_public=False))


def main() -> None:
    with SessionLocal.begin() as session:
        load_quizzes(session, OUR_QUIZZES)
    print(f"Quizzes: {len(OUR_QUIZZES)} of ours")


if __name__ == "__main__":
    main()
