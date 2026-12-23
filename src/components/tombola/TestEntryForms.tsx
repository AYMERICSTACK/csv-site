"use client";

import { useActionState } from "react";
import type { TestEntryState } from "@/app/espace-festivite/tombola/test/actions";

export type TestEntryAction = (previous: TestEntryState, form: FormData) => Promise<TestEntryState>;
const initialState: TestEntryState = { status: "idle", message: "" };

function Feedback({ state }: { state: TestEntryState }) {
  if (state.status === "idle") return null;
  return (
    <p
      className={state.status === "error" ? "christmas-error" : "christmas-notice"}
      role={state.status === "error" ? "alert" : "status"}
      style={{ marginTop: 0, padding: "10px 12px", fontSize: "14px" }}
    >
      {state.message}
    </p>
  );
}

export default function TestEntryForms({ addParticipantAction, addExamplesAction }: {
  addParticipantAction: TestEntryAction;
  addExamplesAction: TestEntryAction;
}) {
  const [participantState, participantAction, participantPending] = useActionState(addParticipantAction, initialState);
  const [examplesState, examplesAction, examplesPending] = useActionState(addExamplesAction, initialState);
  const busy = participantPending || examplesPending;

  return (
    <>
      <form action={participantAction}>
        <input required maxLength={80} name="firstName" placeholder="Prénom" aria-label="Prénom" />
        <input required maxLength={80} name="lastName" placeholder="Nom" aria-label="Nom" />
        <button type="submit" disabled={busy}>
          {participantPending ? "Ajout en cours…" : "Ajouter un participant"}
        </button>
        <Feedback state={participantState} />
      </form>
      <form action={examplesAction}>
        <button type="submit" disabled={busy}>
          {examplesPending ? "Ajout en cours…" : "Ajouter 8 personnes fictives"}
        </button>
        <Feedback state={examplesState} />
      </form>
    </>
  );
}
