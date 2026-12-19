// This file runs the whole flow: it keeps the answers, calls the API, and decides which question to show.

"use client";

import { useEffect, useRef, useState } from "react";
import BrickWall from "@/components/BrickWall";
import { mainButton } from "@/components/buttons";
import Permit from "@/components/Permit";
import { ChoiceQuestion, CostQuestion, DateQuestion, DescribeQuestion } from "@/components/Questions";
import Result from "@/components/Result";
import { formatDate, toDate, todayText } from "@/lib/dates";
import { categoryQuestions, cities, cityName, cleanLabel, descriptionLabel, money } from "@/lib/labels";
import { Answers, Days, Guess, Screen, Step } from "@/lib/types";

// Where the Python API runs. On our own computer it's port 8000.
const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

// A blank form, used at the start and by "start over".
const noAnswers: Answers = {
  city: "",
  permitType: "",
  category: "",
  cost: "",
  description: "",
  applyDate: "",
  deadline: "",
};

// Asks the API for something and gives back the data. Throws an error if the request fails.
async function getJson(path: string) {
  const response = await fetch(API_URL + path);
  if (!response.ok) throw new Error("Request failed");
  return response.json();
}

// Sends data to the API (like the typed job description) and gives back its answer.
async function postJson(path: string, data: object) {
  const response = await fetch(API_URL + path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!response.ok) throw new Error("Request failed");
  return response.json();
}

// The questions to ask. Two of them are sometimes left out.
function getSteps(answers: Answers, categories: string[], descriptions: string[]) {
  const steps: Step[] = ["city", "permitType"];
  // only ask when there is more than one category to pick from
  if (answers.permitType === "" || categories.length > 1) steps.push("category");
  steps.push("cost");
  // only Miami has a list of descriptions, and some kinds of work there don't have one
  if (descriptions.length > 0) steps.push("description");
  steps.push("applyDate", "deadline");
  return steps;
}

export default function Planner() {
  // what the user picked or typed
  const [answers, setAnswers] = useState(noAnswers);
  // the finished questions. A skipped question is done too, even though its answer is empty
  const [done, setDone] = useState<Step[]>([]);
  // the question on screen right now, or the result
  const [step, setStep] = useState<Screen>("city");
  // the kinds of work for the chosen city, from the API
  const [permitTypes, setPermitTypes] = useState<string[]>([]);
  // the categories for the chosen kind of work, from the API
  const [categories, setCategories] = useState<string[]>([]);
  // Miami's descriptions for the chosen kind of work, from the API. Empty in other cities
  const [descriptions, setDescriptions] = useState<string[]>([]);
  // the forecast, or null when there isn't one yet
  const [days, setDays] = useState<Days | null>(null);
  // true while we save an answer and wait for the API, so the buttons can't be clicked twice
  const [loading, setLoading] = useState(false);
  // the error message to show, or empty for none
  const [error, setError] = useState("");
  // a short note above the kind-of-work question when the AI couldn't help, or empty for none
  const [notice, setNotice] = useState("");
  // true while the free server is still waking up, so the page can say why it's slow
  const [waking, setWaking] = useState(false);

  // The free host puts the server to sleep after 15 quiet minutes, and waking it takes about a minute.
  // So wake it as soon as the page opens, and only show a message if it's slow to answer.
  useEffect(() => {
    let stopped = false;
    const slow = setTimeout(() => setWaking(true), 3000);

    async function wakeUp() {
      // try for about 2 minutes, every 5 seconds, until the server answers with its JSON hello
      for (let tries = 0; tries < 24 && !stopped; tries++) {
        try {
          await getJson("/");
          break;
        } catch {
          await new Promise((resolve) => setTimeout(resolve, 5000));
        }
      }
      clearTimeout(slow);
      if (!stopped) setWaking(false);
    }

    wakeUp();
    // the page closed before the server woke up, so stop trying
    return () => {
      stopped = true;
      clearTimeout(slow);
    };
  }, []);

  // Move the keyboard focus to each new question, but not when the page first loads.
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (step !== "city") heading.current?.focus();
  }, [step]);

  // Save the answers, then go to the first question that isn't done yet.
  // The new values are passed in because state doesn't update until the next render.
  async function moveOn(newAnswers: Answers, newDone: Step[], newCategories: string[], newDescriptions: string[]) {
    const steps = getSteps(newAnswers, newCategories, newDescriptions);
    // undefined if every question is done
    const nextStep = steps.find((s) => !newDone.includes(s));

    // no questions left, so get the forecast
    if (!nextStep) {
      // builds the end of the URL, like city=miami&permit_type=...
      const params = new URLSearchParams({
        city: newAnswers.city,
        permit_type: newAnswers.permitType,
      });
      // only send the optional answers that were filled in
      if (newAnswers.category) params.set("work_category", newAnswers.category);
      if (newAnswers.cost) params.set("cost", newAnswers.cost);
      if (newAnswers.description) params.set("description", newAnswers.description);
      setDays(await getJson(`/forecast?${params}`));
    }

    // show the next question, or the result if there are none left
    setAnswers(newAnswers);
    setDone(newDone);
    setStep(nextStep ?? "result");
  }

  // Runs every time a question is answered or skipped.
  // Example: saveAnswer("city", "miami")
  async function saveAnswer(name: Step, value: string) {
    setLoading(true);
    setError("");
    setNotice("");

    try {
      // copy the old answers and put the new one in
      const newAnswers = { ...answers, [name]: value };
      // mark this question as done
      let newDone = [...done, name];
      let newCategories = categories;
      let newDescriptions = descriptions;

      // a new city has different kinds of work, so load them and clear the old picks
      if (name === "city" && value !== answers.city) {
        setPermitTypes(await getJson(`/permit-types?city=${value}`));
        newAnswers.permitType = "";
        newAnswers.category = "";
        newAnswers.description = "";
        newCategories = [];
        newDescriptions = [];
        // these have to be asked again
        newDone = newDone.filter((s) => s !== "permitType" && s !== "category" && s !== "description");
      }

      // a new kind of work has different categories and descriptions, so load them and clear the old picks
      if (name === "permitType" && value !== answers.permitType) {
        const params = new URLSearchParams({ city: answers.city, permit_type: value });
        newCategories = await getJson(`/work-categories?${params}`);
        newDescriptions = await getJson(`/descriptions?${params}`);
        // if there's only one category, pick it for the user
        newAnswers.category = newCategories.length === 1 ? newCategories[0] : "";
        newAnswers.description = "";
        // the category and description have to be asked again
        newDone = newDone.filter((s) => s !== "category" && s !== "description");
      }

      setCategories(newCategories);
      setDescriptions(newDescriptions);
      await moveOn(newAnswers, newDone, newCategories, newDescriptions);
      // a new city, or the same city with no kind of work picked yet:
      // offer the "describe your job" shortcut before the questions
      if (name === "city" && (value !== answers.city || !newAnswers.permitType)) setStep("describe");
    } catch {
      // the API failed, so stay on this question and show a message
      setError("brickpermit couldn't reach its server. Check your connection and try that again.");
    }

    setLoading(false);
  }

  // the answers the AI can fill in
  const guessable: Step[] = ["permitType", "category", "cost", "description"];

  // Clears any earlier AI guess and goes to the normal questions.
  // Used by "Skip and pick from a list", and when the AI can't tell or has trouble.
  function askQuestions() {
    setAnswers({ ...answers, permitType: "", category: "", cost: "", description: "" });
    setDone(done.filter((s) => !guessable.includes(s)));
    setCategories([]);
    setDescriptions([]);
    setNotice("");
    setStep("permitType");
  }

  // Runs when the user types their job. The AI fills in what it can tell, and the rest gets asked later.
  // Example: describeJob("replacing my old AC, about $8k")
  async function describeJob(text: string) {
    setLoading(true);
    setError("");

    try {
      const guess: Guess = await postJson("/describe", { city: answers.city, text });

      if (!guess.permit_type) {
        // the AI couldn't tell the kind of work, so ask the normal questions
        askQuestions();
        setNotice("The AI couldn't tell the kind of work from that, so pick it below.");
      } else {
        // load the choices for that kind of work, same as picking it by hand
        const params = new URLSearchParams({ city: answers.city, permit_type: guess.permit_type });
        const newCategories: string[] = await getJson(`/work-categories?${params}`);
        const newDescriptions: string[] = await getJson(`/descriptions?${params}`);
        // the AI's category, or the only one there is
        const category = guess.work_category ?? (newCategories.length === 1 ? newCategories[0] : "");

        const newAnswers = {
          ...answers,
          permitType: guess.permit_type,
          category,
          cost: guess.cost ? String(guess.cost) : "",
          description: "",
        };

        // lay a brick for each answer the AI filled in. The empty ones get asked after "Looks right"
        const newDone = done.filter((s) => !guessable.includes(s));
        newDone.push("permitType");
        if (newAnswers.category) newDone.push("category");
        if (newAnswers.cost) newDone.push("cost");

        setCategories(newCategories);
        setDescriptions(newDescriptions);
        setAnswers(newAnswers);
        setDone(newDone);
        setStep("confirm");
      }
    } catch {
      // the AI or server had trouble. Typing is only a shortcut, so just ask the questions
      askQuestions();
      setNotice("The AI isn't available right now, so pick it below.");
    }

    setLoading(false);
  }

  // Runs when the user clicks "Looks right" after the AI's picks.
  // If every question is already answered, this gets the forecast, so it can fail like any API call.
  async function confirmGuess() {
    setLoading(true);
    setError("");
    try {
      await moveOn(answers, done, categories, descriptions);
    } catch {
      setError("brickpermit couldn't reach its server. Check your connection and try that again.");
    }
    setLoading(false);
  }

  // Goes to an earlier question. Used by the Back button and the bricks.
  function goBack(name: Screen) {
    setDays(null);
    setError("");
    setStep(name);
  }

  // Clears everything and goes back to the first question.
  function restart() {
    setAnswers(noAnswers);
    setDone([]);
    setDays(null);
    setStep("city");
    // back to the top, since the result is a long page
    window.scrollTo(0, 0);
  }

  // the heading of each question
  const titles = {
    city: "Where is the job?",
    describe: "Describe the job",
    confirm: "Here's what the AI picked",
    permitType: `What are you doing in ${cityName(answers.city)}?`,
    category: categoryQuestions[answers.city],
    cost: "About how much will it cost?",
    description: "Which one fits best?",
    applyDate: "When will you apply?",
    deadline: "When do you need it approved?",
    result: "Here's when to expect it",
  };

  // what each brick says once it's laid
  const brickLabels = {
    city: cityName(answers.city),
    permitType: cleanLabel(answers.permitType),
    category: cleanLabel(answers.category),
    cost: money(answers.cost) || "Cost unknown",
    description: descriptionLabel(answers.description) || "No description",
    applyDate: answers.applyDate ? `Apply ${formatDate(toDate(answers.applyDate))}` : "Apply today",
    deadline: answers.deadline ? `Need by ${formatDate(toDate(answers.deadline))}` : "No deadline",
  };

  // the question before this one, or undefined on the first question
  const steps = getSteps(answers, categories, descriptions);
  let previousStep: Screen | undefined;
  if (step === "result") previousStep = steps[steps.length - 1];
  else if (step === "describe") previousStep = "city";
  else if (step === "confirm") previousStep = "describe";
  else previousStep = steps[steps.indexOf(step) - 1];

  // one brick per question, and whether it's laid yet
  const bricks = steps.map((s) => ({
    step: s,
    label: brickLabels[s],
    laid: done.includes(s),
  }));

  return (
    <div className="mt-8 grid items-start gap-12 lg:grid-cols-[1.35fr_1fr] lg:gap-16">
      <section className="min-w-0">
        {waking && (
          <p role="status" className="mb-5 rounded-xs bg-white px-5 py-4 text-muted">
            Starting up the server. The first visit in a while can take up to a minute.
          </p>
        )}

        {/* a new key restarts the slide animation */}
        <div key={step} className="animate-slide-in">
          {previousStep && (
            <button
              disabled={loading}
              onClick={() => goBack(previousStep)}
              className="mb-4 cursor-pointer rounded-xs border-b-4 border-mortar-dark bg-white px-4 py-2 font-semibold transition hover:border-brick active:translate-y-1 active:border-b-0 disabled:opacity-60"
            >
              Back
            </button>
          )}

          <h2 ref={heading} tabIndex={-1} className="mb-7 font-heading text-5xl font-bold text-balance outline-none sm:text-6xl">
            {titles[step]}
          </h2>

          {step === "city" && (
            <ChoiceQuestion
              choices={cities.map((c) => ({ value: c.id, label: c.name }))}
              saved={answers.city}
              disabled={loading}
              onAnswer={(value) => saveAnswer("city", value)}
            />
          )}

          {step === "describe" && (
            <DescribeQuestion
              disabled={loading}
              onAnswer={describeJob}
              onSkip={askQuestions}
            />
          )}

          {step === "confirm" && (
            <>
              <ul className="space-y-2 text-xl">
                <li>
                  Permit: <strong>{brickLabels.permitType}</strong>
                </li>
                {answers.category && (
                  <li>
                    Details: <strong>{brickLabels.category}</strong>
                  </li>
                )}
                {answers.cost && (
                  <li>
                    Cost: <strong>{brickLabels.cost}</strong>
                  </li>
                )}
              </ul>
              <p className="mt-4 text-muted">Click any brick below to change it. Anything the AI couldn&apos;t tell comes next.</p>
              <button
                disabled={loading}
                onClick={confirmGuess}
                className={`${mainButton} mt-6`}
              >
                Looks right
              </button>
            </>
          )}

          {step === "permitType" && (
            <>
              {notice && <p className="mb-5 text-muted">{notice}</p>}
              <ChoiceQuestion
                choices={permitTypes.map((type) => ({ value: type, label: cleanLabel(type) }))}
                saved={answers.permitType}
                disabled={loading}
                onAnswer={(value) => saveAnswer("permitType", value)}
              />
            </>
          )}

          {step === "category" && (
            <ChoiceQuestion
              choices={categories.map((category) => ({ value: category, label: cleanLabel(category) }))}
              saved={answers.category}
              disabled={loading}
              onAnswer={(value) => saveAnswer("category", value)}
            />
          )}

          {step === "cost" && (
            <CostQuestion saved={answers.cost} disabled={loading} onAnswer={(value) => saveAnswer("cost", value)} />
          )}

          {step === "description" && (
            <ChoiceQuestion
              choices={descriptions.map((text) => ({ value: text, label: descriptionLabel(text) }))}
              saved={answers.description}
              disabled={loading}
              onAnswer={(value) => saveAnswer("description", value)}
              skipText="Mine isn't listed"
            />
          )}

          {step === "applyDate" && (
            <DateQuestion
              saved={answers.applyDate}
              disabled={loading}
              onAnswer={(value) => saveAnswer("applyDate", value)}
              label="Date you will apply"
              skipText="Use today"
              min={todayText()}
            />
          )}

          {step === "deadline" && (
            <DateQuestion
              saved={answers.deadline}
              disabled={loading}
              onAnswer={(value) => saveAnswer("deadline", value)}
              label="Date you need it approved"
              skipText="No deadline"
              min={answers.applyDate || todayText()}
            />
          )}

          {step === "result" && days && <Result answers={answers} days={days} onRestart={restart} />}
        </div>

        {error && (
          <p role="alert" className="mt-5 rounded-xs bg-amber-100 px-5 py-4 text-amber-950">
            {error}
          </p>
        )}

        <BrickWall bricks={bricks} currentStep={step} disabled={loading} onPick={goBack} />
      </section>

      <aside className="min-w-0 lg:sticky lg:top-8">
        <Permit
          answers={answers}
          days={days}
          applyDone={done.includes("applyDate")}
          // the category can be filled in without asking, when there is only one
          hasDetails={steps.includes("category") || answers.category !== ""}
          hasDescription={steps.includes("description")}
        />
      </aside>
    </div>
  );
}
