const pokeButton = document.querySelector("#poke-button");
const teddyStage = document.querySelector(".teddy-stage");
const teddyLine = document.querySelector("#teddy-line");
const teddyReplies = [
  "Sorry I annoyed you! ♡",
  "Okay, but was I a little cute?",
  "Eep! Sorry again. 🧸",
  "One tiny hug to make up for it?",
];
let teddyReply = 0;

pokeButton.addEventListener("click", () => {
  teddyReply = (teddyReply + 1) % teddyReplies.length;
  teddyLine.textContent = teddyReplies[teddyReply];
  teddyStage.classList.remove("play");
  requestAnimationFrame(() => {
    requestAnimationFrame(() => teddyStage.classList.add("play"));
  });
});

const form = document.querySelector("#check-in-form");
const questionView = document.querySelector("#question-view");
const reviewView = document.querySelector("#review-view");
const question = document.querySelector("#question");
const reviewHeading = document.querySelector("#review-heading");
const progressLabel = document.querySelector("#progress-label");
const progress = document.querySelector("#progress");
const choices = [...form.querySelectorAll("[data-choice]")];
const back = document.querySelector("#back");
const send = document.querySelector("#send-reply");
const status = document.querySelector("#form-status");
const note = document.querySelector("#note");
const endpoint = form.dataset.endpoint.trim();

const questions = globalThis.teddyQuestions;
const scene = document.querySelector("#reaction-scene");
const canvas = document.querySelector("#reaction-canvas");
const skip = document.querySelector("#skip-reaction");
const teddyReaction = document.querySelector("#teddy-reaction");
const reactionEffect = document.querySelector("#reaction-effect");
const reactionMessage = document.querySelector("#reaction-message");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const answers = [];
let step = 0;
let transitioning = false;
let pendingReply = null;

function showStatus(message = "") {
  status.textContent = message;
  status.hidden = !message;
}

async function playReaction(answer) {
  const yes = answer === "Yes";
  const motion = !reducedMotion.matches;
  const duration = motion ? (yes ? 2160 : 2860) : 1050;
  let frame;
  let captionTimer;
  let endTimer;
  let fastForward;
  const skipped = new Promise((resolve) => { fastForward = resolve; });
  const cancel = (event) => {
    event.preventDefault();
    fastForward();
  };

  reactionMessage.textContent = "";
  scene.showModal();
  scene.addEventListener("cancel", cancel);
  skip.addEventListener("click", fastForward);

  try {
    let canRender = false;
    try {
      canRender = window.renderTeddyScene(canvas, 0, yes, !motion);
    } catch (error) {
      console.warn("Teddy scene could not start in 3D.", error);
    }
    canvas.hidden = !canRender;
    teddyReaction.hidden = canRender;
    if (canRender && motion) {
      const start = performance.now();
      const draw = (now) => {
        window.renderTeddyScene(canvas, (now - start) / 1000, yes, false);
        frame = requestAnimationFrame(draw);
      };
      frame = requestAnimationFrame(draw);
    } else if (!canRender) {
      reactionEffect.textContent = yes ? "♥" : "✴";
      teddyReaction.dataset.answer = answer.toLowerCase();
    }

    const caption = () => {
      reactionMessage.textContent = yes ? "One big teddy hug! ♡" : "Oof… okay, I deserved that.";
    };
    if (motion) captionTimer = setTimeout(caption, yes ? 1340 : 1860);
    else caption();

    await Promise.race([skipped, new Promise((resolve) => {
      endTimer = setTimeout(resolve, duration);
    })]);
  } finally {
    cancelAnimationFrame(frame);
    clearTimeout(captionTimer);
    clearTimeout(endTimer);
    skip.removeEventListener("click", fastForward);
    scene.removeEventListener("cancel", cancel);
    scene.close();
  }
}

function renderStep() {
  const reviewing = step === questions.length;
  questionView.hidden = reviewing;
  reviewView.hidden = !reviewing;
  back.hidden = step === 0;
  send.hidden = !reviewing;
  send.disabled = !endpoint;
  teddyReaction.dataset.answer = "";
  reactionMessage.textContent = "";
  showStatus();

  if (reviewing) {
    const rows = questions.map((prompt, index) => {
      const row = document.createElement("div");
      const label = document.createElement("dt");
      const value = document.createElement("dd");
      label.textContent = prompt;
      value.textContent = answers[index];
      row.append(label, value);
      return row;
    });
    document.querySelector("#answers").replaceChildren(...rows);
    if (!endpoint) showStatus("Preview mode. Reply delivery hasn’t been set up yet.");
    reviewHeading.focus();
    return;
  }

  question.textContent = questions[step];
  progressLabel.textContent = `Question ${step + 1} of ${questions.length}`;
  progress.value = step + 1;
  choices.forEach((choice) => {
    choice.setAttribute("aria-pressed", String(choice.dataset.choice === answers[step]));
  });
  question.focus();
}

async function animateView(view, keyframes, duration) {
  if (reducedMotion.matches) return;
  await view.animate(keyframes, { duration, easing: "ease-out" }).finished;
}

async function changeStep(direction, answer) {
  if (transitioning) return;
  transitioning = true;
  back.disabled = true;
  choices.forEach((choice) => { choice.disabled = true; });
  try {
    if (answer) {
      answers[step] = answer;
      choices.forEach((choice) => {
        choice.setAttribute("aria-pressed", String(choice.dataset.choice === answer));
      });
      await playReaction(answer);
    }

    if (!answer) {
      const outgoing = step === questions.length ? reviewView : questionView;
      await animateView(outgoing, [
        { opacity: 1, transform: "translateX(0)" },
        { opacity: 0, transform: `translateX(${-direction * 16}px)` },
      ], 150);
    }
    step += direction;
    renderStep();
    const incoming = step === questions.length ? reviewView : questionView;
    await animateView(incoming, [
      { opacity: 0, transform: `translateX(${direction * 18}px)` },
      { opacity: 1, transform: "translateX(0)" },
    ], 260);
  } finally {
    transitioning = false;
    back.disabled = false;
    choices.forEach((choice) => { choice.disabled = false; });
  }
}

choices.forEach((choice) => {
  choice.addEventListener("click", () => {
    if (step < questions.length) void changeStep(1, choice.dataset.choice);
  });
});

back.addEventListener("click", () => {
  if (step > 0) void changeStep(-1);
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (step !== questions.length || transitioning || send.disabled || !endpoint) return;

  const payload = { answers, note: note.value.trim() };
  const content = JSON.stringify(payload);
  if (pendingReply?.content !== content) {
    pendingReply = { content, id: crypto.randomUUID() };
  }
  const reply = JSON.stringify({ id: pendingReply.id, ...payload });

  send.disabled = true;
  back.disabled = true;
  note.disabled = true;
  showStatus("Sending your reply…");

  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/json" },
      body: reply,
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok || (await response.json()).ok !== true) throw new Error("Submission rejected");

    form.hidden = true;
    document.querySelector("#thank-you").hidden = false;
    document.querySelector("#thanks-heading").focus();
  } catch {
    showStatus("We couldn’t confirm delivery. Your answers are still here if you’d like to try again.");
  } finally {
    send.disabled = false;
    back.disabled = false;
    note.disabled = false;
  }
});
