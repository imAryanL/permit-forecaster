import anthropic
from dotenv import load_dotenv
from pydantic import BaseModel
import joblib
from evals.rag import notes_text

choices = joblib.load("models/choices.joblib")
load_dotenv()
# give up after 10 seconds and try once more, then the site falls back to the normal questions
client = anthropic.Anthropic(timeout=10, max_retries=1)


# the shape of every answer
class PermitGuess(BaseModel):
    permit_type: str
    work_category: str | None  # None means "not sure"
    cost: float | None  # None when the user didn't say a cost


def choices_text(city):
    lines = []
    for permit_type, categories in choices[city].items():
        names = [category or "(no category)" for category in categories]
        lines.append(f"- {permit_type}: {', '.join(names)}")
    return "\n".join(lines)


def guess(city, description, use_notes=True):
    notes = "(none)"
    if use_notes:
        notes = notes_text(city, description)

    instructions = f"""You help a homeowner find the right building permit in {city}.
Pick ONE permit type and at most ONE of its work categories from this list, copied exactly:

{choices_text(city)}

Here are similar past permits from {city}. Use them as hints, they can be wrong:

{notes}

Rules:
- If the description doesn't make the work category clear, set work_category to null.
- If the permit type shows (no category), set work_category to null.
- Set cost to the dollar amount if one is given, otherwise null.
- If the text isn't about building work at all (like a greeting or an unrelated question), set permit_type to an empty string. 
- If it is about building work but vague, still pick the closest permit type."""

    response = client.messages.parse(
        model="claude-haiku-5-5",
        max_tokens=2000,
        output_config={"effort": "low"},
        output_format=PermitGuess,
        system=instructions,
        messages=[{"role": "user", "content": description}],
    )
    return check(city, response.parsed_output)


# how often the check had to step in (printed after an exam)
off_list = {"type": 0, "category": 0}


def check(city, answer):
    # blank means the text wasn't about building work, which is allowed, not a mistake
    if answer.permit_type == "":
        return answer
    # "on the list" doesn't mean "right", but anything off the list is surely wrong
    if answer.permit_type not in choices[city]:
        off_list["type"] += 1
        # the site would show the normal questions instead
        return PermitGuess(permit_type="", work_category=None, cost=answer.cost)

    categories = choices[city][answer.permit_type]
    if answer.work_category in ("", "(no category)"):
        answer.work_category = None
    if answer.work_category is not None and answer.work_category not in categories:
        off_list["category"] += 1
        answer.work_category = None  # keep the type, the site asks the category

    return answer


if __name__ == "__main__":
    print(guess("austin", "replacing my old AC, about $8k"))
