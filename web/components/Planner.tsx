// This file runs the whole flow: it keeps the answers, calls the API, and decides which question to show.

"use client";

import { useEffect, useRef, useState } from "react";
import BrickWall from "@/components/BrickWall";
import Permit from "@/components/Permit";
import { ChoiceQuestion, CostQuestion, DateQuestion, DescriptionQuestion } from "@/components/Questions";
import Result from "@/components/Result";
import { formatDate, toDate, todayText } from "@/lib/dates";
import { categoryQuestions, cities, cityName, cleanLabel, descriptionLabel, money } from "@/lib/labels";
import { Answers, Days, Step } from "@/lib/types";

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

// The questions to ask. Two of them are sometimes left out.
function getSteps(answers: Answers, categories: string[], descriptions: string[]) {
  const steps: Step[] = ["city", "permitType"];
  // only ask when there is more than one category to pick from
  if (answers.permitType === "" || categories.length > 1) steps.push("category");
  steps.push("cost");
  // Orlando has no descriptions, and Miami picks from a list that some kinds of work don't have
  const miamiHasNone = answers.city === "miami" && answers.permitType !== "" && descriptions.length === 0;
  if (answers.city !== "orlando" && !miamiHasNone) steps.push("description");
  steps.push("applyDate", "deadline");
  return steps;
}

export default function Planner() {
  // what the user picked or typed
  const [answers, setAnswers] = useState(noAnswers);
  // the finished questions. A skipped question is done too, even though its answer is empty
  const [done, setDone] = useState<Step[]>([]);
  // the question on screen right now, or the result
  const [step, setStep] = useState<Step | "result">("city");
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
        // the category has to be asked again
        newDone = newDone.filter((s) => s !== "category");
        // in Miami the description comes from a list, so it has to be asked again too
        if (answers.city === "miami") {
          newAnswers.description = "";
          newDone = newDone.filter((s) => s !== "description");
        }
      }

      setCategories(newCategories);
      setDescriptions(newDescriptions);
      await moveOn(newAnswers, newDone, newCategories, newDescriptions);
    } catch {
      // the API failed, so stay on this question and show a message
      setError("brickpermit couldn't reach its server. Check your connection and try that again.");
    }

    setLoading(false);
  }

  // Goes to an earlier question. Used by the Back button and the bricks.
  function goBack(name: Step) {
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
    permitType: `What are you doing in ${cityName(answers.city)}?`,
    category: categoryQuestions[answers.city],
    cost: "About how much will it cost?",
    description: descriptions.length > 0 ? "Which one fits best?" : "Describe the job in your own words",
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
    description: descriptionLabel(answers.description, answers.city) || "No description",
    applyDate: answers.applyDate ? `Apply ${formatDate(toDate(answers.applyDate))}` : "Apply today",
    deadline: answers.deadline ? `Need by ${formatDate(toDate(answers.deadline))}` : "No deadline",
  };

  // the question before this one, or undefined on the first question
  const steps = getSteps(answers, categories, descriptions);
  const previousStep = step === "result" ? steps[steps.length - 1] : steps[steps.indexOf(step) - 1];

  // one brick per question, and whether it's laid yet
  const bricks = steps.map((s) => ({
    step: s,
    label: brickLabels[s],
    laid: done.includes(s),
  }));

  return (
    <div className="mt-8 grid items-start gap-12 lg:grid-cols-[1.35fr_1fr] lg:gap-16">
      <section className="min-w-0">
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

          {step === "permitType" && (
            <ChoiceQuestion
              choices={permitTypes.map((type) => ({ value: type, label: cleanLabel(type) }))}
              saved={answers.permitType}
              disabled={loading}
              onAnswer={(value) => saveAnswer("permitType", value)}
            />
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

          {step === "description" && descriptions.length > 0 && (
            <ChoiceQuestion
              choices={descriptions.map((text) => ({ value: text, label: descriptionLabel(text, answers.city) }))}
              saved={answers.description}
              disabled={loading}
              onAnswer={(value) => saveAnswer("description", value)}
              skipText="Mine isn't listed"
            />
          )}

          {step === "description" && descriptions.length === 0 && (
            <DescriptionQuestion
              saved={answers.description}
              disabled={loading}
              onAnswer={(value) => saveAnswer("description", value)}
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

      <aside className="lg:sticky lg:top-8">
        <Permit answers={answers} days={days} hasDescription={steps.includes("description")} />
      </aside>
    </div>
  );
}
