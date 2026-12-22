import { Pause, Play } from "lucide-react";
import { useEffect, useState } from "react";

type Message = { role: "outgoing" | "incoming"; text: string };

const firstQuestion: Message = {
  role: "outgoing",
  text: "I want to handle more customer enquiries through Instagram.",
};
const firstReply: Message = {
  role: "incoming",
  text: "We can shape a workflow around your services, the questions you need answered, and what should happen next.",
};
const secondQuestion: Message = {
  role: "outgoing",
  text: "Could it help people request an appointment too?",
};
const secondReply: Message = {
  role: "incoming",
  text: "Yes—an example flow can collect the details you choose and prepare a request for you to review.",
};
const fullConversation = [firstQuestion, firstReply, secondQuestion, secondReply];

export function ChatDemo() {
  const [paused, setPaused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [step, setStep] = useState(0);
  const [messages, setMessages] = useState<Message[]>([]);
  const [typing, setTyping] = useState(false);
  const [showCapabilities, setShowCapabilities] = useState(false);

  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updatePreference = () => setReducedMotion(preference.matches);
    updatePreference();
    preference.addEventListener("change", updatePreference);
    return () => preference.removeEventListener("change", updatePreference);
  }, []);

  useEffect(() => {
    setStep(0);
    setMessages(reducedMotion ? fullConversation : []);
    setTyping(false);
    setShowCapabilities(reducedMotion);
  }, [reducedMotion]);

  useEffect(() => {
    if (paused || reducedMotion) return;

    const delays = [350, 1000, 750, 1500, 1000, 750, 1200, 2600];
    const timeout = window.setTimeout(() => {
      switch (step) {
        case 0:
          setMessages([firstQuestion]);
          setStep(1);
          break;
        case 1:
          setTyping(true);
          setStep(2);
          break;
        case 2:
          setTyping(false);
          setMessages((current) => [...current, firstReply]);
          setStep(3);
          break;
        case 3:
          setMessages((current) => [...current, secondQuestion]);
          setStep(4);
          break;
        case 4:
          setTyping(true);
          setStep(5);
          break;
        case 5:
          setTyping(false);
          setMessages((current) => [...current, secondReply]);
          setStep(6);
          break;
        case 6:
          setShowCapabilities(true);
          setStep(7);
          break;
        default:
          setMessages([]);
          setTyping(false);
          setShowCapabilities(false);
          setStep(0);
      }
    }, delays[step] ?? 0);

    return () => window.clearTimeout(timeout);
  }, [paused, reducedMotion, step]);

  return (
    <section
      className={`chat-demo hero-follow${paused ? " is-paused" : ""}`}
      aria-label="Illustrative Instagram assistant conversation, shown as a demo replay"
    >
      <div className="chat-demo__masthead">
        <span>INSTAGRAM / WORKFLOW PREVIEW</span>
        <button
          type="button"
          className="chat-demo__toggle"
          aria-label={paused ? "Play conversation animation" : "Pause conversation animation"}
          aria-pressed={paused}
          onClick={() => setPaused((value) => !value)}
        >
          {paused ? (
            <Play className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <Pause className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          {paused ? "Play" : "Pause"}
        </button>
      </div>

      <div className="chat-demo__window">
        <header className="chat-demo__header">
          <div className="chat-demo__avatar" aria-hidden="true">
            HM
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">Haider Mohsin</p>
            <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
              Assistant · demo
            </p>
          </div>
          <span className="chat-demo__badge">SCRIPTED REPLAY</span>
        </header>

        <ol className="chat-demo__messages" aria-label="Example conversation">
          {messages.map((message, index) => (
            <li
              key={`${message.role}-${index}`}
              className={`chat-demo__message chat-demo__message--${message.role} chat-demo__message--enter`}
            >
              {message.text}
            </li>
          ))}
          {typing && (
            <li className="chat-demo__typing" aria-hidden="true">
              <span />
              <span />
              <span />
            </li>
          )}
          {showCapabilities && (
            <li className="chat-demo__capabilities chat-demo__message--enter">
              <span>AI workflows</span>
              <span>Web apps</span>
              <span>Authorized security reviews</span>
            </li>
          )}
        </ol>

        <div className="chat-demo__footer">
          <span aria-hidden="true">Example conversation · not a live chat</span>
          <span className="chat-demo__signal" aria-hidden="true" />
        </div>
      </div>
    </section>
  );
}
