// This file shows the brick wall: one brick per question, and clicking a laid brick changes that answer.

import { Step } from "@/lib/types";

type Brick = { step: Step; label: string; laid: boolean };

export default function BrickWall({
  bricks,
  currentStep,
  disabled,
  onPick,
}: {
  bricks: Brick[];
  currentStep: Step | "result";
  disabled: boolean;
  onPick: (step: Step) => void;
}) {
  return (
    <div className="mt-10">
      <h3 className="mb-3 font-heading text-2xl font-bold">Your answers</h3>
      <div className="flex flex-wrap gap-1.5">
        {bricks.map((brick) =>
          brick.laid ? (
            <button
              key={brick.step}
              disabled={disabled}
              onClick={() => onPick(brick.step)}
              title="Change this answer"
              className={`h-12 min-w-28 max-w-56 grow animate-lay-brick cursor-pointer truncate rounded-xs px-3 text-sm font-semibold text-white ${
                brick.step === currentStep ? "bg-brick-dark" : "bg-brick hover:bg-brick-dark"
              }`}
            >
              {brick.label}
            </button>
          ) : (
            <span
              key={brick.step}
              className={`h-12 min-w-28 max-w-56 grow rounded-xs border-2 border-dashed ${
                brick.step === currentStep ? "border-brick" : "border-mortar-dark"
              }`}
            />
          )
        )}
      </div>
    </div>
  );
}
